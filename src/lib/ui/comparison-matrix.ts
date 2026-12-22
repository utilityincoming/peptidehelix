import type { Plate, SourceLink } from './comparison-figure';

export interface MatrixCell { text: string; delta?: string; source?: SourceLink | null; differs: boolean }
export interface MatrixRow { label: string; mono: boolean; cells: MatrixCell[] }

const signed = (n: number, places: number) => (n < 0 ? '−' : '+') + Math.abs(n).toFixed(places);

/** Rows of the comparison matrix. The first plate is the reference every other cell is compared with. */
export function matrixRows(plates: Plate[]): MatrixRow[] {
  const text = (label: string, value: (p: Plate) => string, options: { mono?: boolean; source?: (p: Plate) => SourceLink | null } = {}): MatrixRow => {
    const reference = value(plates[0]);
    return {
      label, mono: options.mono ?? false,
      cells: plates.map((p) => ({ text: value(p), source: options.source?.(p), differs: value(p) !== reference })),
    };
  };
  const number = (label: string, index: number, places: number, unit: string, mono = false): MatrixRow => {
    const shown = (p: Plate) => p.values[index].toFixed(places);
    return {
      label, mono,
      cells: plates.map((p, i) => {
        // Compare what is printed, so rounding noise is never marked as a difference.
        const differs = shown(p) !== shown(plates[0]);
        return { text: shown(p) + unit, differs, ...(i > 0 && differs ? { delta: signed(p.values[index] - plates[0].values[index], places) } : {}) };
      }),
    };
  };
  return [
    number('Sequence length', 0, 0, ' residues'),
    text('Receptor targets', (p) => p.facts.targets.join(', ') || 'Not recorded', { source: (p) => p.facts.sources.targets }),
    text('Sequence citation', (p) => p.facts.sources.sequence.label, { source: (p) => p.facts.sources.sequence }),
    text('Family', (p) => p.facts.family),
    text('Molecular formula', (p) => p.facts.formula, { mono: true }),
    number('Average mass', 1, 2, ' Da', true),
    number('Monoisotopic mass', 2, 4, ' Da', true),
    number('Net charge at pH 7.4', 3, 2, ''),
    number('Isoelectric point (pI)', 4, 2, ''),
    text('Modifications', (p) => String(p.data.modifications.length)),
    text('Termini', (p) => p.facts.termini),
    text('Half-life', (p) => p.facts.halfLife ?? 'Not recorded', { source: (p) => p.facts.sources.halfLife }),
    text('Structure', (p) => p.facts.structure, { source: (p) => p.facts.sources.structure }),
  ];
}

export function drawMatrix(container: HTMLElement, plates: Plate[], onlyDifferences: boolean) {
  const table = document.createElement('table');
  table.className = 'matrix';
  const head = table.createTHead().insertRow();
  const corner = document.createElement('th');
  corner.scope = 'col';
  corner.textContent = 'Property';
  head.append(corner);
  plates.forEach((plate, i) => {
    const th = document.createElement('th');
    th.scope = 'col';
    const link = document.createElement('a');
    link.href = '/compounds/' + plate.slug;
    link.textContent = plate.data.name;
    th.append(link);
    if (i === 0) {
      const tag = document.createElement('small');
      tag.textContent = 'Reference';
      th.append(tag);
    }
    head.append(th);
  });
  const body = table.createTBody();
  for (const row of matrixRows(plates)) {
    if (onlyDifferences && !row.cells.some((c) => c.differs)) continue;
    const tr = body.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = row.label;
    tr.append(th);
    for (const cell of row.cells) {
      const td = tr.insertCell();
      if (row.mono) td.className = 'font-mono';
      if (cell.differs) {
        td.dataset.differs = '';
        const note = document.createElement('span');
        note.className = 'sr-only';
        note.textContent = 'Differs: ';
        td.append(note);
      }
      const sameText = cell.source?.label === cell.text;
      if (!sameText) td.append(cell.text);
      if (cell.delta) {
        const delta = document.createElement('small');
        delta.textContent = `${cell.delta} vs reference`;
        td.append(delta);
      }
      if (cell.source) {
        const source = document.createElement('a');
        source.href = cell.source.url;
        source.rel = 'noopener';
        source.className = 'matrix-source';
        source.textContent = cell.source.label;
        td.append(source);
      }
    }
  }
  container.replaceChildren(table);
}
