import './alignment';
import { alignFamily, type Alignment, type Member } from '../../lib/align';
import { CLASS_INFO, displayCode, residueClass } from '../../lib/ui/residue-class';
import { readSelection, writeSelection } from '../../lib/compare-store';
import { parseCompareIds } from '../../lib/query';
import { drawMatrix } from '../../lib/ui/comparison-matrix';
import { drawProperties, exportFigure, type Plate } from '../../lib/ui/comparison-figure';

const root = document.querySelector<HTMLElement>('#comparison')!;
const catalog = new Map((JSON.parse(root.dataset.records!) as Plate[]).map(p => [p.slug, p]));
const slots = Array.from(root.querySelectorAll('select'));
const status = root.querySelector<HTMLElement>('[role=status]')!;
const results = root.querySelector<HTMLElement>('#results')!;
const save = root.querySelector<HTMLButtonElement>('#save-chart')!;
const copy = root.querySelector<HTMLButtonElement>('#copy-url')!;
const models = root.querySelector<HTMLElement>('#models')!;
const initial = new URLSearchParams(location.search).get('ids');
const onlyDiff = root.querySelector<HTMLInputElement>('#only-diff')!;
const stored = readSelection(catalog);
// A link decides the selection; otherwise the peptides picked in the atlas; otherwise an example.
let selected = initial !== null ? parseCompareIds(initial, catalog) : stored.length ? stored : ['glp-1', 'semaglutide'];
if (initial !== null) writeSelection(selected);

function template(id: string) {
  return (document.getElementById(id) as HTMLTemplateElement).content.cloneNode(true) as DocumentFragment;
}

function drawAlignment(alignment: Alignment, plates: Plate[]) {
  const fragment = template('track-template');
  const table = fragment.querySelector('table')!;
  const jump = fragment.querySelector('select')!;
  for (const column of alignment.columns) {
    const heading = document.createElement('th');
    heading.scope = 'col';
    heading.textContent = column.label || '·';
    if (column.refNumber !== null) {
      heading.dataset.ref = column.label;
      jump.add(new Option(column.label, column.label));
      if (column.refNumber % 5 === 0) heading.className = 'tick';
    }
    table.tHead!.rows[0].append(heading);
  }
  alignment.rows.forEach((row, index) => {
    const tr = table.tBodies[0].insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    const link = document.createElement('a');
    link.href = '/compounds/' + row.slug;
    link.textContent = row.name;
    const detail = document.createElement('small');
    detail.textContent = index ? Math.round(row.identity * 100) + '% identity · ' + row.method : 'Reference';
    heading.append(link, detail);
    const mods = plates[index].data.modifications;
    for (const mod of mods.filter(m => m.blocksNTerm || m.type === 'amidation')) {
      const tag = document.createElement('span');
      tag.className = 'mod-chip';
      tag.textContent = mod.blocksNTerm ? 'N-acyl' : 'C-amide';
      heading.append(tag);
    }
    tr.append(heading);
    tr.dataset.row = row.slug;
    row.cells.forEach((cell, i) => {
      const button = document.createElement('button');
      const notes = mods.filter(m => cell.number !== null && m.position === cell.number && m.type !== 'deletion');
      const special = notes.find(m => m.residueLabel)?.residueLabel;
      const label = special ?? (cell.residue ? displayCode(cell.residue) : '–');
      const cls = special ? 'nonstandard' : residueClass(cell.residue ?? '');
      button.className = 'residue ' + CLASS_INFO[cls].text;
      button.tabIndex = -1;
      button.dataset.kind = cell.kind;
      if (cell.number !== null) button.dataset.position = String(cell.number);
      if (cls === 'nonstandard' && cell.residue) button.dataset.modified = '';
      button.textContent = label;
      if (cell.mods.length) {
        button.dataset.annotated = '';
        const mark = document.createElement('sup');
        mark.textContent = '◆';
        button.append(mark);
      }
      const ref = alignment.columns[i].label;
      const note = [row.name, ref ? 'Ref. ' + ref : 'Insertion', cell.residue ? label + cell.number : 'Gap',
        cell.kind, ...notes.map(m => m.description)].join(' · ');
      button.dataset.note = button.title = note;
      button.setAttribute('aria-label', note);
      tr.insertCell().append(button);
    });
  });
  root.querySelector('#alignment')!.replaceChildren(fragment);
}

// Use curated numbering only when the selected reference is an ancestor.
function member(plate: Plate): Member {
  let current: Plate | undefined = plate;
  while (current && current.slug !== selected[0]) current = catalog.get(current.parent ?? '');
  return { slug: plate.slug, data: plate.data, sharesNumbering: !!current };
}

function render() {
  slots.forEach((slot, index) => {
    slot.value = selected[index] ?? '';
    slot.disabled = index > selected.length;
    for (const option of slot.options) option.disabled = option.value !== slot.value && selected.includes(option.value);
  });
  const url = new URL(location.href);
  url.searchParams.set('ids', selected.join(','));
  history.replaceState(null, '', url);
  const plates = selected.map(id => catalog.get(id)!);
  save.disabled = copy.disabled = results.hidden = plates.length < 2;
  status.textContent = plates.length === 1 ? 'One peptide is selected.' : results.hidden ? 'Select at least two peptides.' : '';
  models.replaceChildren();
  if (results.hidden) return;
  const members = plates.map(member);
  const alignment = alignFamily(members[0], members);
  drawMatrix(root.querySelector('#matrix')!, plates, onlyDiff.checked);
  drawAlignment(alignment, plates);
  drawProperties(root.querySelector('#charts')!, plates);
  models.append(...selected.map(id => template('model-' + id)));
  root.querySelector<HTMLElement>('#rotation')!.hidden = models.querySelectorAll('ph-viewer').length < 2;
  save.onclick = () => exportFigure(plates, alignment);
}
for (const slot of slots) slot.addEventListener('change', () => {
  selected = slots.map(s => s.value).filter(Boolean);
  writeSelection(selected);
  render();
});
onlyDiff.addEventListener('change', () => drawMatrix(root.querySelector('#matrix')!, selected.map(id => catalog.get(id)!), onlyDiff.checked));
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    status.textContent = 'Comparison link copied.';
  } catch {
    status.textContent = 'Copy the link from your address bar.';
  }
});
root.hidden = false;
render();
