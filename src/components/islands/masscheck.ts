/**
 * <ph-mass-check>: live mass screening. All inputs go through the shared
 * validators (src/lib/chem/parse.ts); state round-trips through the URL via
 * src/lib/urlstate.ts. Output is written with textContent only.
 */
import { formatFormula, massCheck, molecularFormula, parseFormulaDelta, parseMass, parseSequence, MOD_DELTAS, type Formula } from '../../lib/chem';
import { readMassCheckState, writeMassCheckState, type MassCheckState } from '../../lib/urlstate';

const DEBOUNCE_MS = 150;
const SHOW_ROWS = 12;

const fmt = (n: number, dp = 4) => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(dp);

class PhMassCheck extends HTMLElement {
  private timer: number | undefined;

  connectedCallback() {
    const form = this.q<HTMLFormElement>('[data-role="form"]');
    this.apply(readMassCheckState(location.search));
    form.addEventListener('input', () => this.schedule());
    form.addEventListener('change', () => this.schedule());
    form.addEventListener('submit', (e) => { e.preventDefault(); this.run(); });
    this.run();
  }

  private q<T extends Element>(sel: string): T {
    return this.querySelector(sel) as T;
  }
  private field(name: string) {
    return this.q<HTMLInputElement>(`[name="${name}"]`);
  }

  private apply(s: MassCheckState) {
    this.field('seq').value = s.seq;
    this.field('mass').value = s.mass;
    this.field('tol').value = s.tol;
    this.field('mod').value = s.mod;
    this.field('amide').checked = s.amidated;
    this.q<HTMLInputElement>(`[name="kind"][value="${s.kind}"]`).checked = true;
  }

  private schedule() {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.run(), DEBOUNCE_MS);
  }

  private setError(id: string, input: HTMLElement, message: string) {
    const el = this.q<HTMLElement>(`#${id}`);
    el.textContent = message;
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  private run() {
    const seqEl = this.field('seq'), massEl = this.field('mass'), tolEl = this.field('tol'), modEl = this.field('mod');
    const kind = (this.q<HTMLInputElement>('[name="kind"]:checked')?.value === 'mono' ? 'mono' : 'avg') as 'avg' | 'mono';
    const amidated = this.field('amide').checked;

    const seqRaw = seqEl.value, massRaw = massEl.value, tolRaw = tolEl.value, modRaw = modEl.value;
    const seq = seqRaw.trim() ? parseSequence(seqRaw) : null;
    const mass = massRaw.trim() ? parseMass(massRaw) : null;
    const tol = parseMass(tolRaw);
    const mod = parseFormulaDelta(modRaw);

    this.setError('mc-seq-err', seqEl, seq && !seq.ok ? seq.error : '');
    this.setError('mc-mass-err', massEl, mass && !mass.ok ? mass.error : '');
    const tolOk = tol.ok && tol.value <= 100;
    this.setError('mc-tol-err', tolEl, tolOk ? '' : 'Tolerance must be a plain decimal between 0 and 100 Da.');
    this.setError('mc-mod-err', modEl, mod.ok ? '' : mod.error);

    // Update URL with only the valid parts.
    const state: MassCheckState = {
      seq: seq?.ok ? seqRaw.replace(/\s+/g, '') : '',
      mass: mass?.ok ? massRaw.trim() : '',
      kind,
      tol: tolOk ? tolRaw.trim() : '0.5',
      amidated,
      mod: mod.ok ? mod.text : '',
    };
    const qs = writeMassCheckState(state);
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);

    const empty = this.q<HTMLElement>('[data-role="empty"]');
    const results = this.q<HTMLElement>('[data-role="results"]');
    if (!seq?.ok || !mod.ok) {
      empty.hidden = false; results.hidden = true;
      empty.textContent = seq ? 'Fix the highlighted input to see results.' : 'Enter a sequence and a reported mass.';
      return;
    }

    const mods: Formula[] = [];
    if (amidated) mods.push(MOD_DELTAS.amidation);
    if (mod.ok && mod.text) mods.push(mod.formula);
    const formula = molecularFormula(seq.tokens, mods);
    if (Object.values(formula).some((n) => (n ?? 0) < 0)) {
      empty.hidden = false; results.hidden = true;
      empty.textContent = 'The composition change removes more atoms than the peptide contains.';
      return;
    }

    const reported = mass?.ok ? mass.value : null;
    const r = massCheck({ tokens: seq.tokens, mods, reported: reported ?? 0, kind, tolerance: tolOk && tol.ok ? tol.value : 0.5, amidated });
    empty.hidden = true; results.hidden = false;
    this.q('[data-out="avg"]').textContent = `${r.expected.avg.toFixed(4)} Da`;
    this.q('[data-out="mono"]').textContent = `${r.expected.mono.toFixed(4)} Da`;
    this.q('[data-out="formula"]').textContent = formatFormula(formula);
    const tbody = this.q<HTMLTableSectionElement>('[data-out="rows"]');
    tbody.replaceChildren();

    if (reported === null) {
      this.q('[data-out="delta"]').textContent = 'enter a reported mass';
      return;
    }
    const ppm = (r.delta / r.expected[kind]) * 1e6;
    this.q('[data-out="delta"]').textContent = `${fmt(r.delta)} Da (${fmt(ppm, 0)} ppm, vs ${kind === 'avg' ? 'average' : 'monoisotopic'})`;

    r.explanations.slice(0, SHOW_ROWS).forEach((e, i) => {
      const tr = document.createElement('tr');
      tr.className = 'border-b border-slate-200' + (e.withinTolerance ? ' bg-emerald-50' : '');
      const cells = [
        String(i + 1),
        e.label + (e.note ? ` (${e.note})` : ''),
        fmt(e.shift),
        e.residual.toFixed(4),
        e.withinTolerance ? 'Yes' : 'No',
      ];
      for (const [j, text] of cells.entries()) {
        const td = document.createElement('td');
        td.className = 'py-1 pr-3' + (j >= 2 && j <= 3 ? ' font-mono' : '') + (j === 4 && e.withinTolerance ? ' font-semibold' : '');
        td.textContent = text;
        tr.append(td);
      }
      tbody.append(tr);
    });
  }
}

if (!customElements.get('ph-mass-check')) customElements.define('ph-mass-check', PhMassCheck);
