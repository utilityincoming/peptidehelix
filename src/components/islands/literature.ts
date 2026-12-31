import type { Paper } from '../../lib/literature';
import { bibliography, type Format } from '../../lib/ui/bibliography';
import { readWorkspace, KEY } from '../../lib/workspace';
import { parseQuery } from '../../lib/query';
import { track } from './events';

const key = 'ph-bibliography-v1';
const root = document.querySelector<HTMLElement>('#library')!;
const catalog = new Set(root.dataset.catalog!.split(','));
const scope = root.querySelector<HTMLSelectElement>('#scope')!;
const search = root.querySelector<HTMLInputElement>('input[type=search]')!;
const count = root.querySelector<HTMLElement>('#count')!;
const download = root.querySelector<HTMLButtonElement>('#download')!;
const select = root.querySelector<HTMLButtonElement>('#select-visible')!;
const clear = root.querySelector<HTMLButtonElement>('#clear-papers')!;
const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-paper]'), node => {
  const paper: Paper = JSON.parse(node.dataset.paper!);
  const ids = node.dataset.records!.split(',');
  const text = [paper.title, ...paper.authors, paper.journal, paper.year, paper.doi, paper.pmid,
    ...paper.ids, ...ids, ...Array.from(node.querySelectorAll('.branch p'), p => p.textContent)].join(' ').toLowerCase();
  const save = node.querySelector('button')!;
  const box = node.querySelector('input')!;
  node.querySelector<HTMLElement>('[data-actions]')!.hidden = false;
  return { node, paper, ids, text, save, box };
});

function readSaved() {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(value)) return new Set(rows.filter(r => value.includes(r.paper.doi)).map(r => r.paper.doi));
  } catch { /* Browsing and downloads still work without storage. */ }
  return new Set<string>();
}

let saved = readSaved();
const collections = () => new Set(readWorkspace(catalog).collections.flatMap(c => c.ids));
let linked = collections();

function refresh() {
  const terms = parseQuery(search.value).toLowerCase().replace(/^https?:\/\/doi\.org\//, '')
    .replace(/^(doi|pmid|pdb)\s*:?\s*/, '').split(' ');
  let visible = 0;
  let selected = 0;
  for (const { node, ids, text, paper, save, box } of rows) {
    const active = saved.has(paper.doi);
    save.setAttribute('aria-pressed', String(active));
    save.textContent = active ? 'Saved' : 'Save paper';
    node.hidden = (scope.value === 'saved' && !active) || (scope.value === 'shared' && ids.length < 2)
      || (scope.value === 'collections' && !ids.some(id => linked.has(id)))
      || !terms.every(term => text.includes(term));
    if (!node.hidden) visible++;
    if (box.checked) selected++;
  }
  select.disabled = !visible;
  clear.disabled = download.disabled = !selected;
  count.textContent = visible + ' of ' + rows.length + ' papers · ' + selected + ' selected · ' + saved.size + ' saved'
    + (!visible ? ' · Try a different filter or clear the search.' : '');
}

for (const { save, box, paper } of rows) {
  box.addEventListener('change', refresh);
  save.addEventListener('click', () => {
    const next = readSaved();
    const removing = next.delete(paper.doi);
    if (!removing) next.add(paper.doi);
    try { localStorage.setItem(key, JSON.stringify([...next])); }
    catch { count.textContent = 'Unable to save. Check browser storage permissions.'; return; }
    saved = next;
    track(removing ? 'paper_remove' : 'paper_save');
    refresh();
  });
}
select.addEventListener('click', () => {
  for (const row of rows) if (!row.node.hidden) row.box.checked = true;
  refresh();
});
clear.addEventListener('click', () => {
  for (const row of rows) row.box.checked = false;
  refresh();
});
download.addEventListener('click', () => {
  const format = root.querySelector<HTMLSelectElement>('#format')!.value as Format;
  const papers = rows.filter(r => r.box.checked).map(r => r.paper);
  if (!papers.length) return;
  const mime = { bib: 'application/x-bibtex', ris: 'application/x-research-info-systems', csv: 'text/csv' };
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([bibliography(papers, format)], { type: mime[format] + ';charset=utf-8' }));
  link.download = 'peptidehelix-papers.' + format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  track(format === 'bib' ? 'export_bibtex' : format === 'ris' ? 'export_ris' : 'export_csv');
});
window.addEventListener('storage', event => {
  if (!event.key || event.key === key || event.key === KEY) {
    saved = readSaved();
    linked = collections();
    refresh();
  }
});
const view = new URLSearchParams(location.search).get('view');
if (view === 'saved' || view === 'collections') scope.value = view;
scope.addEventListener('change', refresh);
search.addEventListener('input', refresh);
root.querySelector<HTMLElement>('[data-tools]')!.hidden = false;
refresh();
