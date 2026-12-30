/**
 * <ph-viewer> custom element.
 * - Lazy: 3Dmol.js (a separate chunk) is imported only on click, or once the user has
 *   scrolled/interacted and the viewer is near the viewport. With data-manual, only on click.
 * - Resilient: no WebGL → static 2D fallback; HTTP errors or malformed files → visible message.
 * - Clean: disposes the viewer and releases the WebGL context on disconnect / pagehide.
 * All text is written with textContent; no HTML strings.
 */
import { RESIDUES } from '../../lib/chem/residues';
import { CLASS_INFO, residueClass } from '../../lib/ui/residue-class';
import rendererUrl from '3dmol/build/3Dmol.es6-min.js?url';
import { setupModel, type InteractiveViewer } from './model-controls';

type Viewer = InteractiveViewer & {
  addModel: (data: string, format: string) => { selectedAtoms: (s: object) => unknown[] };
  setViewChangeCallback: (callback: ((view: number[]) => void) | null) => void;
  destroy: () => void;
  getCanvas?: () => HTMLCanvasElement;
};

const MAX_BYTES = 5_000_000;
const ARM_EVENTS = ['scroll', 'wheel', 'pointerdown', 'keydown', 'touchstart'] as const;

const classColors = new Map(Object.values(RESIDUES).map(r => [
  r.three.toUpperCase(), CLASS_INFO[residueClass(r.code)].fill,
]));
const colorFor = (atom: { resn?: string }) =>
  classColors.get((atom.resn ?? '').toUpperCase()) ?? CLASS_INFO.nonstandard.fill;

export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

/** Minimal sanity check that the payload looks like a PDB file with coordinates. */
export function looksLikePdb(text: string): boolean {
  return /^(ATOM {2}|HETATM)/m.test(text) && !/^\s*</.test(text);
}

class PhViewer extends HTMLElement {
  private viewer: Viewer | null = null;
  private io: IntersectionObserver | null = null;
  private started = false;
  private request?: AbortController;
  private cleanup?: () => void;
  private syncing = false;

  // Copy only the rotation quaternion. Each PDB chain has its own origin and scale.
  private linkRotation(viewer: Viewer) {
    const group = this.closest('#models');
    if (!group) return;
    viewer.setViewChangeCallback(view => {
      if (this.syncing || !document.querySelector('#rotation input:checked')) return;
      for (const peer of group.querySelectorAll<PhViewer>('ph-viewer')) {
        if (peer === this || !peer.viewer) continue;
        peer.syncing = true;
        try {
          peer.viewer.setView([...peer.viewer.getView().slice(0, 4), ...view.slice(4)], true);
        } finally {
          peer.syncing = false;
        }
      }
    });
  }
  private onPageHide = () => this.dispose();
  /** Restored from the back/forward cache after pagehide disposed the viewer: reset to the idle state. */
  private onPageShow = (e: PageTransitionEvent) => {
    if (!e.persisted || this.viewer) return;
    this.started = false;
    this.setMessage('3D model released while you were away. Press the button to load it again.', { showButton: true });
    this.observe();
  };

  private observe() {
    if (this.dataset.manual !== undefined || !('IntersectionObserver' in window)) return;
    this.io?.disconnect();
    this.io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) this.start();
    }, { rootMargin: '200px' });
    this.io.observe(this);
  }

  /** Arm lazy loading on the user's first scroll or interaction, so 3Dmol never competes with first paint. */
  private arm = () => {
    for (const ev of ARM_EVENTS) window.removeEventListener(ev, this.arm);
    this.observe();
  };

  connectedCallback() {
    // Compare holds a template per model. Build buttons only for viewers in the document.
    const strip = this.querySelector<HTMLElement>('.model-sequence');
    if (strip?.dataset.codes && !strip.childElementCount) {
      const codes: string[] = JSON.parse(strip.dataset.codes);
      const start = Number(strip.dataset.start);
      strip.replaceChildren(...codes.map((code, i) => {
        const button = document.createElement('button');
        const number = document.createElement('small');
        number.textContent = String(start + i);
        button.type = 'button';
        button.dataset.position = String(start + i);
        button.setAttribute('aria-pressed', 'false');
        button.title = code + (start + i);
        button.append(code, number);
        return button;
      }));
    }
    const btn = this.querySelector<HTMLButtonElement>('[data-role="load"]');
    btn?.addEventListener('click', () => this.start());
    for (const ev of ARM_EVENTS) window.addEventListener(ev, this.arm, { once: true, passive: true });
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('pageshow', this.onPageShow);
  }

  disconnectedCallback() {
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('pageshow', this.onPageShow);
    for (const ev of ARM_EVENTS) window.removeEventListener(ev, this.arm);
    this.dispose();
  }

  private setMessage(text: string, opts: { showButton?: boolean; error?: boolean } = {}) {
    const msg = this.querySelector<HTMLElement>('[data-role="message"]');
    const btn = this.querySelector<HTMLElement>('[data-role="load"]');
    const status = this.querySelector<HTMLElement>('[data-role="status"]');
    if (msg) {
      msg.textContent = text;
      msg.classList.toggle('text-signal', !!opts.error);
    }
    if (btn) btn.hidden = !opts.showButton;
    if (status) status.hidden = false;
  }

  private showFallback(reason: string) {
    const stage = this.querySelector<HTMLElement>('[data-role="stage"]');
    const tpl = this.querySelector<HTMLTemplateElement>('template[data-role="fallback"]');
    if (!stage) return;
    const note = document.createElement('p');
    note.className = 'text-sm text-muted mb-2';
    note.textContent = reason;
    const box = document.createElement('div');
    box.className = 'rounded border border-rule bg-surface p-3';
    box.append(note);
    if (tpl) box.append(tpl.content.cloneNode(true));
    stage.replaceWith(box);
    this.closest('[data-residue-explorer]')?.dispatchEvent(new Event('residue-fallback'));
    this.querySelector('[data-role="hint"]')?.remove();
  }

  async start() {
    if (this.started) return;
    this.started = true;
    this.io?.disconnect();

    if (!hasWebGL()) {
      this.showFallback('3D view unavailable: this browser has WebGL turned off or unsupported. See the static reference below.');
      return;
    }
    const src = this.dataset.src ?? '';
    this.setMessage('Loading structure…');

    const request = this.request = new AbortController();
    let text: string;
    try {
      const res = await fetch(src, { credentials: 'same-origin', signal: request.signal });
      if (!res.ok) throw new Error(`the structure file returned HTTP ${res.status}`);
      text = await res.text();
      if (text.length > MAX_BYTES) throw new Error('the structure file is too large');
      if (!looksLikePdb(text)) throw new Error('the structure file is not a valid PDB file');
    } catch (e) {
      if (request.signal.aborted) return;
      this.started = false;
      this.setMessage(`Could not load the 3D model: ${(e as Error).message}.`, { showButton: true, error: true });
      return;
    }

    let host: HTMLDivElement | null = null;
    try {
      // Load the upstream browser distribution on demand as a same-origin module.
      const renderer: { setSyncSurface: (sync: boolean) => void; createViewer: (el: HTMLElement, cfg: object) => Viewer } = await import(/* @vite-ignore */ rendererUrl);
      if (request.signal.aborted || !this.isConnected) return;
      // Avoid blob workers under the site's same-origin content security policy.
      renderer.setSyncSurface(true);
      const stage = this.querySelector<HTMLElement>('[data-role="stage"]')!;
      const status = this.querySelector<HTMLElement>('[data-role="status"]');
      host = document.createElement('div');
      host.className = 'viewer-host absolute inset-0';
      stage.prepend(host);
      const v = renderer.createViewer(host, { backgroundColor: 'white', antialias: true });
      this.viewer = v;
      const model = v.addModel(text, 'pdb');
      if (!model || model.selectedAtoms({}).length === 0) throw new Error('the file contained no atoms');
      this.cleanup = setupModel(this, v, colorFor);
      v.zoomTo();
      v.render();
      this.linkRotation(v);
      if (status) status.hidden = true;
      // Fade the canvas in over the poster (CSS: 150 ms, none under reduced motion).
      const shown = host;
      requestAnimationFrame(() => {
        shown.classList.add('is-shown');
        setTimeout(() => this.querySelector<HTMLElement>('[data-role="poster"]')?.remove(), 160);
      });
    } catch (e) {
      this.started = false;
      this.dispose();
      host?.remove();
      this.setMessage(`Could not display the 3D model: ${(e as Error).message}.`, { showButton: true, error: true });
    }
  }

  dispose() {
    this.request?.abort();
    this.request = undefined;
    this.started = false;
    this.io?.disconnect();
    const v = this.viewer;
    this.cleanup?.();
    this.cleanup = undefined;
    this.viewer = null;
    if (!v) return;
    try {
      const canvas = v.getCanvas?.() ?? this.querySelector('canvas');
      v.setViewChangeCallback(null);
      v.destroy();
      const gl = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      this.querySelector('.viewer-host')?.remove();
    } catch {
      /* best effort */
    }
  }
}

if (!customElements.get('ph-viewer')) customElements.define('ph-viewer', PhViewer);
