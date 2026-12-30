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
  const number = (label: string, index: number, places: number, unit: string, mono = false, source?: (p: Plate) => SourceLink | null): MatrixRow => {
    const shown = (p: Plate) => p.values[index]?.toFixed(places) ?? 'None';
    const has = (p: Plate) => p.values[index] !== null;
    return {
      label, mono,
      cells: plates.map((p, i) => {
        // Compare what is printed, so rounding noise is never marked and each delta agrees with its row.
        const differs = shown(p) !== shown(plates[0]);
        return { text: has(p) ? shown(p) + unit : shown(p), source: source?.(p), differs, ...(i > 0 && differs && has(p) && has(plates[0]) ? { delta: signed(Number(shown(p)) - Number(shown(plates[0])), places) } : {}) };
      }),
    };
  };
  return [
    number('Sequence length', 0, 0, ' residues', false, (p) => p.facts.sources.sequence),
    text('Receptor targets', (p) => p.facts.targets.join(', ') || 'Not recorded', { source: (p) => p.facts.sources.targets }),
    text('Family', (p) => p.facts.family),
    text('Molecular formula', (p) => p.facts.formula, { mono: true }),
    number('Average mass', 1, 2, ' Da', true),
    number('Monoisotopic mass', 2, 4, ' Da', true),
    number('Net charge at pH 7.4', 3, 2, ''),
    number('Isoelectric point (pI)', 4, 2, ''),
    number('Hydropathy (GRAVY)', 5, 3, ''),
    text('Modifications', (p) => String(p.data.modifications.length)),
    text('Termini', (p) => p.facts.termini),
    text('Half-life', (p) => p.facts.halfLife ?? 'Not recorded', { source: (p) => p.facts.sources.halfLife }),
    text('Structure', (p) => p.facts.structure, { source: (p) => p.facts.sources.structure }),
  ];
}

/** Rows where any peptide differs from the reference, and rows where all of them match it. */
export function splitRows(plates: Plate[]): { differ: MatrixRow[]; match: MatrixRow[] } {
  const rows = matrixRows(plates);
  const differs = (row: MatrixRow) => row.cells.some((c) => c.differs);
  return { differ: rows.filter(differs), match: rows.filter((row) => !differs(row)) };
}

/**
 * Two peptides get a Difference column. With more, each difference sits in its own cell and a value
 * that matches the reference says so.
 */
export function drawMatrix(container: HTMLElement, plates: Plate[], rows: MatrixRow[]) {
  const table = document.createElement('table');
  table.className = 'matrix';
  const head = table.createTHead().insertRow();
  const column = (label: string) => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    head.append(th);
    return th;
  };
  column('Property');
  plates.forEach((plate, i) => {
    const link = document.createElement('a');
    link.href = '/compounds/' + plate.slug;
    link.textContent = plate.data.name;
    const th = column('');
    th.append(link);
    if (i === 0) {
      const tag = document.createElement('small');
      tag.textContent = 'Reference';
      th.append(tag);
    }
  });
  const showDifference = plates.length === 2 && rows.some((row) => row.cells.some((c) => c.differs));
  if (showDifference) column('Difference');
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = row.label;
    tr.append(th);
    const mixed = plates.length > 2 && row.cells.some((c) => c.differs);
    row.cells.forEach((cell, i) => {
      const td = tr.insertCell();
      if (row.mono) td.className = 'font-mono';
      if (cell.differs) td.dataset.differs = '';
      if (row.label === 'Structure') {
        const model = document.getElementById('model-' + plates[i].slug) as HTMLTemplateElement;
        td.append(model.content.querySelector('.structure-badge')!.cloneNode(true));
      } else td.append(cell.text);
      const small = mixed && i > 0 ? (cell.differs ? cell.delta && `${cell.delta} vs reference` : 'Same as reference') : undefined;
      if (small) {
        const note = document.createElement('small');
        note.textContent = small;
        td.append(note);
      }
      if (cell.source) {
        const source = document.createElement('a');
        source.href = cell.source.url;
        source.rel = 'noopener';
        source.className = 'matrix-source';
        source.textContent = cell.source.label;
        td.append(source);
      }
    });
    if (showDifference) {
      const td = tr.insertCell();
      td.className = 'matrix-delta';
      td.textContent = row.cells[1].delta ?? 'Differs';
    }
  }
  container.replaceChildren(table);
}
