/**
 * Plate interactions for one compound page: residue keyboard, pinned note,
 * and an on-demand 3D viewer. Copy and numbers stay in the server-rendered
 * markup (from src/lib/plate/model.ts); this script only reads data attributes.
 */
import rendererUrl from '3dmol/build/3Dmol.es6-min.js?url';

const MAX_BYTES = 5_000_000;

function bindStrip(list: HTMLOListElement) {
  const note = list.parentElement?.querySelector<HTMLElement>('[data-role="pinned"]')
    ?? list.closest('.strip-block')?.querySelector<HTMLElement>('[data-role="pinned"]');
  if (!note) return;
  const buttons = () => [...list.querySelectorAll<HTMLButtonElement>('button')];

  const focusOnly = (button: HTMLButtonElement) => {
    for (const other of buttons()) other.tabIndex = other === button ? 0 : -1;
  };

  const pin = (button: HTMLButtonElement) => {
    focusOnly(button);
    for (const other of buttons()) other.setAttribute('aria-pressed', String(other === button));
    note.textContent = button.dataset.pin ?? '';
    button.dispatchEvent(new CustomEvent('inspect-residue', { bubbles: true, detail: Number(button.dataset.position) }));
  };

  list.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest('button');
    if (button instanceof HTMLButtonElement) pin(button);
  });

  list.addEventListener('keydown', (event) => {
    const items = buttons();
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      pin(items[index]);
      return;
    }
    const next = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? Math.min(items.length - 1, index + 1)
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? Math.max(0, index - 1)
        : event.key === 'Home' ? 0
          : event.key === 'End' ? items.length - 1
            : -1;
    if (next < 0) return;
    event.preventDefault();
    focusOnly(items[next]);
    items[next].focus();
  });
}

type Atom = { resi: number; resn: string };
type Viewer = {
  addModel: (data: string, format: string) => { selectedAtoms: (s: object) => unknown[] };
  setStyle: (sel: object, style: object) => void;
  addStyle: (sel: object, style: object) => void;
  setClickable: (sel: object, on: boolean, cb: (atom: Atom) => void) => void;
  zoomTo: () => void;
  render: () => void;
  destroy: () => void;
  getCanvas?: () => HTMLCanvasElement;
};

function cssVar(el: HTMLElement, name: string, fallback: string): string {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

class PlateViewer extends HTMLElement {
  private started = false;
  private viewer: Viewer | null = null;
  private strip: HTMLElement | null = null;

  private onResidue = (event: Event) => {
    if (!this.viewer) return;
    const position = (event as CustomEvent<number>).detail;
    const cell = event.target instanceof HTMLButtonElement ? event.target : null;
    const out = this.querySelector<HTMLElement>('[data-role="inspect"]');
    const pin = cell?.dataset.pin ?? `Position ${position}`;
    const modeled = cell?.dataset.modeled === 'true';
    if (out) out.textContent = pin;
    const ink = cssVar(this, '--ink', '#16150f');
    this.viewer.setStyle({}, { cartoon: { color: ink, thickness: 0.45 }, stick: { radius: 0.12, color: ink } });
    if (modeled) this.viewer.addStyle({ resi: position }, { sphere: { scale: 0.5, color: ink } });
    this.viewer.render();
  };

  connectedCallback() {
    const button = this.querySelector<HTMLButtonElement>('[data-role="load"]');
    const note = this.querySelector<HTMLElement>('[data-role="fallback-note"]');
    if (note) note.hidden = true;
    if (button) {
      button.hidden = false;
      button.setAttribute('aria-expanded', 'false');
      button.addEventListener('click', () => this.start());
    }
    this.strip = this.dataset.strip ? document.getElementById(this.dataset.strip) : null;
    this.strip?.addEventListener('inspect-residue', this.onResidue);
  }

  disconnectedCallback() {
    this.strip?.removeEventListener('inspect-residue', this.onResidue);
    this.dispose();
  }

  private note(text: string) {
    const el = this.querySelector<HTMLElement>('[data-role="fallback-note"]');
    if (!el) return;
    el.hidden = false;
    el.textContent = text;
  }

  private dispose() {
    const viewer = this.viewer;
    this.viewer = null;
    if (!viewer) return;
    try {
      const canvas = viewer.getCanvas?.() ?? this.querySelector('canvas');
      viewer.destroy();
      const gl = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      /* best effort */
    }
    this.querySelector('.viewer-host')?.remove();
  }

  private inspect(atom: Atom) {
    const out = this.querySelector<HTMLElement>('[data-role="inspect"]');
    const pdb = this.dataset.pdb ?? '';
    const cell = this.strip?.querySelector<HTMLButtonElement>(`button[data-position="${atom.resi}"]`);
    const pin = cell?.dataset.pin;
    if (out) out.textContent = pin ? `${pin} (${atom.resn} ${atom.resi} in PDB ${pdb})` : `${atom.resn} ${atom.resi}`;
    const ink = cssVar(this, '--ink', '#16150f');
    this.viewer?.setStyle({}, { cartoon: { color: ink, thickness: 0.45 }, stick: { radius: 0.12, color: ink } });
    this.viewer?.addStyle({ resi: atom.resi }, { sphere: { scale: 0.5, color: ink } });
    this.viewer?.render();
  }

  async start() {
    if (this.started) return;
    this.started = true;
    const button = this.querySelector<HTMLButtonElement>('[data-role="load"]');
    if (button) button.hidden = true;

    const gl = (() => {
      try {
        const canvas = document.createElement('canvas');
        return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
      } catch {
        return false;
      }
    })();
    if (!gl) {
      this.started = false;
      const button = this.querySelector<HTMLButtonElement>('[data-role="load"]');
      if (button) {
        button.hidden = false;
        button.setAttribute('aria-expanded', 'false');
      }
      this.note('3D view unavailable: this browser has WebGL turned off or unsupported. The 2D projection above is unchanged.');
      return;
    }

    const src = this.dataset.src ?? '';
    let text: string;
    try {
      const res = await fetch(src, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(`the structure file returned HTTP ${res.status}`);
      text = await res.text();
      if (text.length > MAX_BYTES) throw new Error('the structure file is too large');
      if (!/^(ATOM {2}|HETATM)/m.test(text)) throw new Error('the structure file is not a valid PDB file');
    } catch (err) {
      this.started = false;
      if (button) {
        button.hidden = false;
        button.setAttribute('aria-expanded', 'false');
      }
      this.note(`Could not load the 3D model: ${(err as Error).message}. The 2D projection is unchanged.`);
      return;
    }

    const stage = this.querySelector<HTMLElement>('[data-role="stage"]');
    if (!stage) return;
    try {
      const renderer: { setSyncSurface: (sync: boolean) => void; createViewer: (el: HTMLElement, cfg: object) => Viewer } =
        await import(/* @vite-ignore */ rendererUrl);
      if (!this.isConnected) return;
      renderer.setSyncSurface(true);
      const host = document.createElement('div');
      host.className = 'viewer-host';
      stage.append(host);
      const paper = cssVar(this, '--paper', '#f7f5ef');
      const viewer = renderer.createViewer(host, { backgroundColor: paper, antialias: true });
      this.viewer = viewer;
      const model = viewer.addModel(text, 'pdb');
      if (!model || model.selectedAtoms({}).length === 0) throw new Error('the file contained no atoms');
      const ink = cssVar(this, '--ink', '#16150f');
      viewer.setStyle({}, { cartoon: { color: ink, thickness: 0.45 }, stick: { radius: 0.12, color: ink } });
      viewer.setClickable({}, true, (atom) => this.inspect(atom));
      viewer.zoomTo();
      viewer.render();
      const hint = this.querySelector<HTMLElement>('[data-role="hint"]');
      if (hint) hint.hidden = false;
      button?.setAttribute('aria-expanded', 'true');
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) host.classList.add('is-shown');
      else requestAnimationFrame(() => host.classList.add('is-shown'));
    } catch (err) {
      this.started = false;
      this.dispose();
      if (button) {
        button.hidden = false;
        button.setAttribute('aria-expanded', 'false');
      }
      this.note(`Could not display the 3D model: ${(err as Error).message}. The 2D projection is unchanged.`);
    }
  }
}

if (typeof document !== 'undefined') {
  for (const list of document.querySelectorAll<HTMLOListElement>('[data-role="strip"]')) bindStrip(list);
  if (typeof customElements !== 'undefined' && !customElements.get('ph-plate-viewer')) {
    customElements.define('ph-plate-viewer', PlateViewer);
  }
}
