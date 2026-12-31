import type { Alignment, Cell } from '../../lib/align';
import { RESIDUES } from '../../lib/chem/residues';
import { parseResidue, parseSite } from '../../lib/query';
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

function compoundPath(slug: string, ids: string, position: number) {
  const params = new URLSearchParams({ ids, residue: String(position) });
  return '/compounds/' + slug + '?' + params;
}

function describe(plate: Plate, cell: Cell, reference: boolean, ids: string, parentPosition: number | null) {
  const card = document.createElement('div');
  const heading = document.createElement('h4');
  heading.textContent = plate.data.name;
  card.append(heading);
  const sources = plate.facts.sources;
  if (cell.number === null || !cell.residue) {
    card.append(line('Alignment gap · no corresponding residue', sources.sequence));
    // Only a recorded deletion against the direct parent can explain a gap.
    if (parentPosition !== null) {
      plate.data.modifications.forEach((m, i) => {
        if (m.type === 'deletion' && m.position === parentPosition) card.append(line(m.description, plate.modSources?.[i]));
      });
    }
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
    card.append(line(pdb.positions.length + '/' + pdb.length + ' Cα · ' + pdb.method));
  } else {
    card.append(line(plate.facts.structure, sources.structure));
  }
  const path = compoundPath(plate.slug, ids, cell.number);
  const actions = document.createElement('div');
  actions.className = 'site-actions';
  function action(label: string, section: string) {
    const link = document.createElement('a');
    link.href = path + '#' + section;
    link.textContent = label;
    actions.append(link);
  }
  action('Sequence', 'seq-h');
  if (pdb && pdb.positions.includes(cell.number + pdb.offset)) action('View in 3D', 'struct-h');
  if (plate.hasWheel) action('Helical wheel', 'wheel-h');
  if (notes.length) action('Examine modification', 'mods-h');
  card.append(actions);
  return card;
}

/** One selection for all rows. Table cell zero is the peptide name. */
export function bindInspector(host: HTMLElement, alignment: Alignment, plates: Plate[], site: string | null, differences: number[]) {
  const table = host.querySelector('table')!;
  const panel = host.querySelector<HTMLElement>('#site-inspector')!;
  const grid = panel.querySelector('.comparison-grid')!;
  const track = host.querySelector<HTMLElement>('.track')!;
  const note = host.querySelector('.residue-note')!;
  const prompt = note.textContent;
  const models = document.querySelectorAll<HTMLAnchorElement>('#models article h3 a');
  const ids = plates.map(plate => plate.slug).join(',');
  const guide = host.querySelector<HTMLElement>('.difference-guide')!;
  const count = guide.querySelector('span')!;
  guide.hidden = !differences.length;
  const total = differences.length + (differences.length === 1 ? ' difference' : ' differences');
  count.textContent = total;
  const reverse = [...differences].reverse();
  function step(order: number[], direction: number) {
    const current = Number(table.dataset.column);
    choose(order.find(value => (value - current) * direction > 0) ?? order[0]);
  }
  guide.querySelector('[data-previous]')!.addEventListener('click', () => step(reverse, -1));
  guide.querySelector('[data-next]')!.addEventListener('click', () => step(differences, 1));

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
    window.dispatchEvent(new Event('comparison-focus'));
    for (const button of table.querySelectorAll('[aria-pressed="true"]')) button.setAttribute('aria-pressed', 'false');
    const index = differences.indexOf(column);
    count.textContent = index < 0 ? total : `Difference ${index + 1} of ${differences.length}`;
    alignment.rows.forEach((row, i) => {
      const position = row.cells[column - 1]?.number;
      const link = table.tBodies[0].rows[i].querySelector('a')!;
      link.href = position == null ? '/compounds/' + row.slug : compoundPath(row.slug, ids, position) + '#seq-h';
      if (models[i]) models[i].href = link.href;
    });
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
    note.textContent = table.tBodies[0].rows[0].cells[column].querySelector('button')!.title;
    grid.replaceChildren(...alignment.rows.map((row, i) => describe(
      plates[i], row.cells[column - 1], i === 0, ids,
      plates[i].parent === plates[0].slug && row.method === 'numbering' ? selected.refNumber : null,
    )));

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
  // Resolve the local position on return, even if the user moved to an insertion.
  const parts = site?.split(':');
  if (parts?.length === 2) {
    const row = alignment.rows.find(r => r.slug === parts[0]);
    const number = parseResidue(parts[1]);
    if (row && number !== undefined) choose(row.cells.findIndex(cell => cell.number === number) + 1);
  } else {
    choose(parseSite(site, alignment.columns) + 1);
  }
}
