/**
 * <ph-mass-check>: live mass screening. All inputs go through the shared
 * validators (src/lib/chem/parse.ts); state round-trips through the URL via
 * src/lib/urlstate.ts. Output is written with textContent only.
 */
import {
  chargeStateScan, formatFormula, massCheck, molecularFormula, parseFormulaDelta, parseMass,
  parseSequence, MOD_DELTAS, type Formula,
} from '../../lib/chem';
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
    for (const btn of this.querySelectorAll<HTMLButtonElement>('[data-fill]')) {
      btn.addEventListener('click', () => this.fill(btn));
    }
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
    this.field('mz').value = s.mz;
    this.field('tol').value = s.tol;
    this.field('mod').value = s.mod;
    this.field('amide').checked = s.amidated;
    this.q<HTMLInputElement>(`[name="kind"][value="${s.kind}"]`).checked = true;
    this.q<HTMLInputElement>(`[name="in"][value="${s.input}"]`).checked = true;
    this.q<HTMLSelectElement>('[name="z"]').value = s.charge;
  }

  private fill(btn: HTMLButtonElement) {
    this.field('seq').value = btn.dataset.seq ?? '';
    this.field('mod').value = btn.dataset.mod ?? '';
    this.field('amide').checked = btn.dataset.amide === '1';
    this.run();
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
    const seqEl = this.field('seq'), massEl = this.field('mass'), mzEl = this.field('mz');
    const tolEl = this.field('tol'), modEl = this.field('mod');
    const kind = (this.q<HTMLInputElement>('[name="kind"]:checked')?.value === 'mono' ? 'mono' : 'avg') as 'avg' | 'mono';
    const mode = (this.q<HTMLInputElement>('[name="in"]:checked')?.value === 'mz' ? 'mz' : 'neutral') as 'neutral' | 'mz';
    const amidated = this.field('amide').checked;
    const chargeSel = this.q<HTMLSelectElement>('[name="z"]').value;

    // Show the input relevant to the chosen mode.
    this.q<HTMLElement>('[data-role="neutral-input"]').hidden = mode !== 'neutral';
    this.q<HTMLElement>('[data-role="mz-input"]').hidden = mode !== 'mz';

    const seqRaw = seqEl.value, massRaw = massEl.value, mzRaw = mzEl.value, tolRaw = tolEl.value, modRaw = modEl.value;
    const seq = seqRaw.trim() ? parseSequence(seqRaw) : null;
    const mass = massRaw.trim() ? parseMass(massRaw) : null;
    const mz = mzRaw.trim() ? parseMass(mzRaw) : null;
    const tol = parseMass(tolRaw);
    const mod = parseFormulaDelta(modRaw);

    this.setError('mc-seq-err', seqEl, seq && !seq.ok ? seq.error : '');
    this.setError('mc-mass-err', massEl, mass && !mass.ok ? mass.error : '');
    this.setError('mc-mz-err', mzEl, mz && !mz.ok ? mz.error : '');
    const tolOk = tol.ok && tol.value <= 100;
    this.setError('mc-tol-err', tolEl, tolOk ? '' : 'Tolerance must be a plain decimal between 0 and 100 Da.');
    this.setError('mc-mod-err', modEl, mod.ok ? '' : mod.error);

    const state: MassCheckState = {
      seq: seq?.ok ? seqRaw.replace(/\s+/g, '') : '',
      mass: mass?.ok ? massRaw.trim() : '',
      kind,
      tol: tolOk ? tolRaw.trim() : '0.5',
      amidated,
      mod: mod.ok ? mod.text : '',
      input: mode,
      mz: mz?.ok ? mzRaw.trim() : '',
      charge: /^[1-8]$/.test(chargeSel) ? chargeSel : 'auto',
    };
    const qs = writeMassCheckState(state);
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);

    const empty = this.q<HTMLElement>('[data-role="empty"]');
    const results = this.q<HTMLElement>('[data-role="results"]');
    if (!seq?.ok || !mod.ok) {
      empty.hidden = false; results.hidden = true;
      empty.textContent = seq ? 'Fix the highlighted input to see results.' : 'Enter a sequence to see the expected mass.';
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

    const tolerance = tolOk && tol.ok ? tol.value : 0.5;
    const r = massCheck({ tokens: seq.tokens, mods, reported: 0, kind, tolerance, amidated });
    empty.hidden = true; results.hidden = false;
    this.q('[data-out="avg"]').textContent = `${r.expected.avg.toFixed(4)} Da`;
    this.q('[data-out="mono"]').textContent = `${r.expected.mono.toFixed(4)} Da`;
    this.q('[data-out="formula"]').textContent = formatFormula(formula);

    // Charge-state scan (only in m/z mode).
    const czSection = this.q<HTMLElement>('[data-role="charge-section"]');
    let reported: number | null = null;
    if (mode === 'mz') {
      czSection.hidden = false;
      const czBody = this.q<HTMLTableSectionElement>('[data-out="charge-rows"]');
      czBody.replaceChildren();
      if (mz?.ok) {
        const scan = chargeStateScan({
          expected: r.expected[kind],
          mz: mz.value,
          tolerance,
          fixedCharge: /^[1-8]$/.test(chargeSel) ? Number(chargeSel) : null,
        });
        scan.slice(0, SHOW_ROWS).forEach((c, i) => {
          const cells = [
            String(i + 1),
            `${c.adduct === 'Na' ? '[M+' + c.z + 'Na]' : '[M+' + c.z + 'H]'}${c.z}+`,
            c.neutralMass.toFixed(4),
            c.residual.toFixed(4),
            c.withinTolerance ? 'Yes' : 'No',
          ];
          czBody.append(this.row(cells, c.withinTolerance, [2, 3], 4));
        });
        // Use the best-matching charge state's neutral mass for the explanation table.
        reported = scan.length ? scan[0].neutralMass : null;
        this.q('[data-out="mz-note"]').textContent = scan.length
          ? `Best match: ${scan[0].adduct === 'Na' ? '[M+' + scan[0].z + 'Na]' : '[M+' + scan[0].z + 'H]'}${scan[0].z}+ → neutral ${scan[0].neutralMass.toFixed(4)} Da. Explanations below use this neutral mass.`
          : '';
      } else {
        this.q('[data-out="mz-note"]').textContent = '';
      }
    } else {
      czSection.hidden = true;
      reported = mass?.ok ? mass.value : null;
    }

    const tbody = this.q<HTMLTableSectionElement>('[data-out="rows"]');
    tbody.replaceChildren();
    if (reported === null) {
      this.q('[data-out="delta"]').textContent = mode === 'mz' ? 'enter an observed m/z' : 'enter a reported mass';
      return;
    }
    const rr = massCheck({ tokens: seq.tokens, mods, reported, kind, tolerance, amidated });
    const ppm = (rr.delta / rr.expected[kind]) * 1e6;
    this.q('[data-out="delta"]').textContent = `${fmt(rr.delta)} Da (${fmt(ppm, 0)} ppm, vs ${kind === 'avg' ? 'average' : 'monoisotopic'})`;

    rr.explanations.slice(0, SHOW_ROWS).forEach((e, i) => {
      const cells = [
        String(i + 1),
        e.label + (e.note ? ` (${e.note})` : '') + (e.order === 2 ? ' [pair]' : ''),
        fmt(e.shift),
        e.residual.toFixed(4),
        e.withinTolerance ? 'Yes' : 'No',
      ];
      tbody.append(this.row(cells, e.withinTolerance, [2, 3], 4));
    });
  }

  private row(cells: string[], highlight: boolean, mono: number[], yesCol: number): HTMLTableRowElement {
    const tr = document.createElement('tr');
    tr.className = 'border-b border-slate-200' + (highlight ? ' bg-emerald-50' : '');
    for (const [j, text] of cells.entries()) {
      const td = document.createElement('td');
      td.className = 'py-1 pr-3' + (mono.includes(j) ? ' font-mono' : '') + (j === yesCol && highlight ? ' font-semibold' : '');
      td.textContent = text;
      tr.append(td);
    }
    return tr;
  }
}

if (!customElements.get('ph-mass-check')) customElements.define('ph-mass-check', PhMassCheck);
