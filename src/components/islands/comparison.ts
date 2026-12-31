import './alignment';
import { evidence } from '../../lib/ui/evidence';
import { bindWorkspace } from './workspace';
import { bindInspector } from './site-inspector';
import { track } from './events';
import { alignFamily, type Alignment, type Member } from '../../lib/align';
import { CLASS_INFO, displayCode, residueClass } from '../../lib/ui/residue-class';
import { readSelection, writeSelection } from '../../lib/compare-store';
import { parseCompareIds } from '../../lib/query';
import { alignmentChanges, positionsText } from '../../lib/ui/alignment-changes';
import { drawMatrix, splitRows } from '../../lib/ui/comparison-matrix';
import { drawProperties, type Plate } from '../../lib/ui/comparison-figure';

const root = document.querySelector<HTMLElement>('#comparison')!;
const catalog = new Map((JSON.parse(root.dataset.records!) as Plate[]).map(p => [p.slug, p]));
const slots = Array.from(root.querySelectorAll('select'));
const status = root.querySelector<HTMLElement>('[role=status]')!;
const results = root.querySelector<HTMLElement>('#results')!;
const downloads = root.querySelectorAll<HTMLButtonElement>('[data-research]');
const copy = root.querySelector<HTMLButtonElement>('#copy-url')!;
const models = root.querySelector<HTMLElement>('#models')!;
const initial = new URLSearchParams(location.search).get('ids');
const stored = readSelection(catalog);
// Keep the example on Compare, but start an empty workspace when there is no tab selection.
const example = location.hash === '#workspace' ? [] : ['glp-1', 'semaglutide'];
let selected = initial !== null ? parseCompareIds(initial, catalog) : stored.length ? stored : example;
if (initial !== null) writeSelection(selected);

function template(id: string) {
  return (document.getElementById(id) as HTMLTemplateElement).content.cloneNode(true) as DocumentFragment;
}

function drawEvidence(plates: Plate[]) {
  const anyPdb = plates.some(plate => plate.pdb);
  root.querySelector<HTMLElement>('#ca-key')!.hidden = !anyPdb;
  root.querySelector<HTMLElement>('#experimental-context')!.hidden = !anyPdb;
  const cards = root.querySelector('[data-evidence-cards]')!;
  cards.replaceChildren();
  for (const plate of plates) {
    const card = document.createElement('article');
    const title = document.createElement('strong');
    title.textContent = plate.data.name;
    card.append(title);
    cards.append(card);
    const paragraph = (value: string) => {
      const p = document.createElement('p');
      p.textContent = value;
      card.append(p);
      return p;
    };
    const pdb = plate.pdb;
    if (!pdb) {
      paragraph(plate.facts.structure);
      continue;
    }
    const info = evidence(pdb, plate.data.numbering.start);
    paragraph(pdb.method);
    paragraph(pdb.positions.length + '/' + pdb.length + ' Cα · ' + info.ranges);
    if (plate.structureNote) paragraph(plate.structureNote);
    const sources = paragraph(info.dates);
    for (const ref of [info.record, info.article]) {
      if (!ref) continue;
      const link = document.createElement('a');
      link.href = ref.url;
      link.textContent = ref.label + (ref === info.record && pdb.chain ? ' chain ' + pdb.chain : '');
      sources.append(' · ', link);
    }
  }
}

function drawAlignment(alignment: Alignment, plates: Plate[], site: string | null) {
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
      button.setAttribute('aria-pressed', 'false');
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
      const td = tr.insertCell();
      td.append(button);
      const pdb = plates[index].pdb;
      let description = note;
      if (pdb && cell.number !== null) {
        const present = pdb.positions.includes(cell.number + pdb.offset);
        const mark = document.createElement('span');
        mark.dataset.ca = present ? 'present' : 'missing';
        mark.setAttribute('aria-hidden', 'true');
        td.append(mark);
        description += present ? ' · Cα present' : ' · Cα missing';
      }
      button.title = description;
      button.setAttribute('aria-label', description);
    });
  });
  const host = root.querySelector<HTMLElement>('#alignment')!;
  host.replaceChildren(fragment);
  const differences = drawChanges(alignment, plates);
  bindInspector(host, alignment, plates, site, differences);
}

// Long lists stay folded; the alignment above already marks every position.
const OPEN_CHANGES = 6;

function drawChanges(alignment: Alignment, plates: Plate[]) {
  const [reference, ...others] = alignment.rows;
  const columns = new Set<number>();
  const changes = others.map((row, i) => alignmentChanges(reference, row, plates[0].data.modifications, plates[i + 1].data.modifications,
    index => columns.add(index + 1)));
  const pair = others.length === 1;
  root.querySelector('#align-h')!.textContent = pair ? positionsText(changes[0]) : 'Aligned sequences';
  root.querySelector('#align-summary')!.textContent = others.map((row, i) =>
    `${row.name} against ${reference.name}: ${pair ? '' : `${positionsText(changes[i]).toLowerCase()}, `}${Math.round(row.identity * 100)}% identity.`).join(' ');
  root.querySelector('#changes')!.replaceChildren(...others.flatMap((row, i): HTMLElement[] => {
    if (!changes[i].length) return [];
    const list = document.createElement('ul');
    list.className = 'change-list';
    list.setAttribute('aria-label', `${row.name}: differences from ${reference.name}`);
    for (const change of changes[i]) {
      const item = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = change.label;
      item.append(label, change.detail);
      list.append(item);
    }
    if (pair && changes[i].length <= OPEN_CHANGES) return [list];
    const details = document.createElement('details');
    details.className = 'change-group';
    const summary = document.createElement('summary');
    summary.textContent = `${row.name}: list ${changes[i].length} ${changes[i].length === 1 ? 'change' : 'changes'}`;
    details.append(summary, list);
    return [details];
  }));
  return [...columns].sort((a, b) => a - b);
}

function drawValues(plates: Plate[]) {
  const { differ, match } = splitRows(plates);
  root.querySelector('#matrix-h')!.textContent = `${differ.length} ${differ.length === 1 ? 'value differs' : 'values differ'}`;
  const frame = root.querySelector<HTMLElement>('#matrix')!;
  frame.hidden = differ.length === 0;
  drawMatrix(frame, plates, differ);
  const same = root.querySelector<HTMLDetailsElement>('#matrix-same')!;
  same.hidden = match.length === 0;
  same.querySelector('summary')!.textContent = `Show ${match.length} matching ${match.length === 1 ? 'value' : 'values'}`;
  drawMatrix(same.querySelector<HTMLElement>('.matrix-frame')!, plates, match);
}

// Use curated numbering only when the selected reference is an ancestor.
function member(plate: Plate): Member {
  let current: Plate | undefined = plate;
  while (current && current.slug !== selected[0]) current = catalog.get(current.parent ?? '');
  return { slug: plate.slug, data: plate.data, sharesNumbering: !!current };
}

const refreshWorkspace = bindWorkspace(catalog, () => selected, ids => {
  selected = ids;
  writeSelection(selected);
  render();
});

root.addEventListener('palette-selection', () => {
  selected = readSelection(catalog);
  render();
});

function render(restore = false) {
  root.dataset.selection = selected.join(',');
  slots.forEach((slot, index) => {
    slot.value = selected[index] ?? '';
    slot.disabled = index > selected.length;
    for (const option of slot.options) option.disabled = option.value !== slot.value && selected.includes(option.value);
  });
  const url = new URL(location.href);
  const site = restore && initial === selected.join(',') ? url.searchParams.get('site') : null;
  url.searchParams.delete('site');
  url.searchParams.set('ids', selected.join(','));
  history.replaceState(null, '', url);
  const plates = selected.map(id => catalog.get(id)!);
  refreshWorkspace();
  copy.disabled = !plates.length;
  results.hidden = plates.length < 2;
  for (const button of downloads) button.disabled = results.hidden;
  status.textContent = plates.length === 1 ? 'One peptide is selected.' : results.hidden ? 'Select at least two peptides.' : '';
  models.replaceChildren();
  if (results.hidden) return;
  const members = plates.map(member);
  const alignment = alignFamily(members[0], members);
  models.append(...selected.map(id => template('model-' + id)));
  drawEvidence(plates);
  drawAlignment(alignment, plates, site);
  drawValues(plates);
  root.querySelector('#source-coverage')!.replaceChildren(...selected.map(id => template('coverage-' + id)));
  drawProperties(root.querySelector('#charts')!, plates);
  root.querySelector<HTMLElement>('#rotation')!.hidden = models.querySelectorAll('ph-viewer').length < 2;
  for (const button of downloads) button.onclick = async () => {
    const site = new URLSearchParams(location.search).get('site');
    status.textContent = 'Preparing export…';
    try {
      const { exportResearch } = await import('./research-export');
      await exportResearch(button.dataset.research!, plates, alignment, site);
      status.textContent = button.dataset.research === 'print' ? '' : 'Download prepared.';
    } catch {
      status.textContent = 'Export unavailable. Try another format or reload the page.';
    }
  };
}
for (const slot of slots) slot.addEventListener('change', () => {
  track('compare_selection');
  selected = slots.map(s => s.value).filter(Boolean);
  writeSelection(selected);
  render();
});
copy.addEventListener('click', async () => {
  try {
    const link = new URL(location.pathname, location.origin);
    link.searchParams.set('ids', selected.join(','));
    const site = new URLSearchParams(location.search).get('site');
    if (site) link.searchParams.set('site', site);
    await navigator.clipboard.writeText(link.href);
    track('workspace_share');
    status.textContent = 'Comparison link copied.';
  } catch {
    status.textContent = 'Copy the link from your address bar.';
  }
});
root.hidden = false;
render(true);
// With fewer than two peptides the cited list lands on the first screen. Placing it again draws it there directly,
// so it does not jump up from the position it held while the page loaded.
if (results.hidden) root.after(document.querySelector('#cited')!);
