import type { Alignment, Cell } from '../../lib/align';
import { RESIDUES } from '../../lib/chem/residues';
import { parseSite } from '../../lib/query';
import type { Plate, SourceLink } from '../../lib/ui/comparison-figure';
import { CLASS_INFO, displayCode, residueClass } from '../../lib/ui/residue-class';

function line(text: string, source?: SourceLink | null) {
  const p = document.createElement('p');
  p.textContent = text;
  if (source) {
    const a = document.createElement('a');
    a.href = source.url;
    a.textContent = source.label;
    p.append(' · ', a);
  }
  return p;
}

function describe(plate: Plate, cell: Cell, reference: boolean) {
  const card = document.createElement('div');
  const heading = document.createElement('h4');
  heading.textContent = plate.data.name;
  card.append(heading);
  const sources = plate.facts.sources;
  if (cell.number === null || !cell.residue) {
    card.append(line('Alignment gap · no corresponding residue', sources.sequence));
    return card;
  }

  const notes = plate.data.modifications.flatMap((m, i) =>
    m.position === cell.number && m.type !== 'deletion' ? [{ ...m, source: plate.modSources?.[i] }] : []);
  const special = notes.find(m => m.residueLabel)?.residueLabel;
  const code = special ?? displayCode(cell.residue);
  const name = special ?? RESIDUES[cell.residue].name;
  const group = CLASS_INFO[special ? 'nonstandard' : residueClass(cell.residue)].label;
  const change = reference ? 'Reference' : cell.kind === 'same' ? 'Same sequence token'
    : cell.kind === 'substitution' ? 'Substitution' : 'Insertion';
  card.append(line(`${code}${cell.number} · ${change}`), line(`${name} · ${group}`, sources.sequence));
  for (const note of notes) card.append(line(note.description, note.source));

  const pdb = plate.pdb;
  if (pdb) {
    const number = cell.number + pdb.offset;
    const label = 'PDB ' + pdb.id + (pdb.chain ? ' · chain ' + pdb.chain : '');
    const status = pdb.positions.includes(number) ? 'Cα at residue ' + number : 'no coordinates';
    card.append(line(label + ' · ' + status, sources.structure));
  } else {
    card.append(line(plate.facts.structure, sources.structure));
  }
  return card;
}

/** One selection for all rows. Table cell zero is the peptide name. */
export function bindInspector(host: HTMLElement, alignment: Alignment, plates: Plate[], site: string | null) {
  const table = host.querySelector('table')!;
  const panel = host.querySelector<HTMLElement>('#site-inspector')!;
  const grid = panel.querySelector('.comparison-grid')!;
  const track = host.querySelector<HTMLElement>('.track')!;
  const note = host.querySelector('.residue-note')!;
  const prompt = note.textContent;

  function choose(column: number) {
    if (column === Number(table.dataset.column ?? 0)) return;
    table.dispatchEvent(new CustomEvent('inspect-column', { detail: column }));
  }

  table.addEventListener('inspect-column', event => {
    const column = (event as CustomEvent<number>).detail;
    const selected = alignment.columns[column - 1];
    table.dataset.column = String(column);
    const url = new URL(location.href);
    if (selected) url.searchParams.set('site', selected.key);
    else url.searchParams.delete('site');
    history.replaceState(null, '', url);
    for (const button of table.querySelectorAll('[aria-pressed="true"]')) button.setAttribute('aria-pressed', 'false');
    panel.hidden = !selected;
    if (!selected) {
      grid.replaceChildren();
      note.textContent = prompt;
      return;
    }
    for (const row of table.tBodies[0].rows) {
      row.cells[column].querySelector('button')!.setAttribute('aria-pressed', 'true');
    }
    panel.querySelector('h3')!.textContent = selected.refNumber === null
      ? 'Insertion · column ' + column : 'Reference residue ' + selected.refNumber;
    grid.replaceChildren(...alignment.rows.map((row, i) => describe(plates[i], row.cells[column - 1], i === 0)));

    // Reveal a restored or model-selected column without moving the page or stealing focus.
    const headers = table.tHead!.rows[0].cells;
    const box = headers[column].getBoundingClientRect();
    const left = headers[0].getBoundingClientRect().right;
    const right = track.getBoundingClientRect().right;
    if (box.left < left || box.right > right) track.scrollLeft += box.left - left - 4;
  });

  function pick(event: Event) {
    if (!(event.target instanceof Element)) return;
    const cell = event.target.closest('.residue')?.closest('td');
    if (cell) choose(cell.cellIndex);
  }
  table.addEventListener('click', pick);
  table.addEventListener('focusin', pick);
  table.addEventListener('keydown', event => {
    if (event.key === 'Escape') choose(0);
  });
  panel.querySelector('button')!.addEventListener('click', () => {
    track.focus({ preventScroll: true });
    choose(0);
  });
  choose(parseSite(site, alignment.columns) + 1);
}
