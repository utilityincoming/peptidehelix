import type { Paper } from '../../lib/literature';
import { bibliography, type Format } from '../../lib/ui/bibliography';
import { readWorkspace, KEY } from '../../lib/workspace';
import { parseCompareIds, parseQuery, selectionQuery } from '../../lib/query';
import { track } from './events';

import { PAPER_KEY, readPapers, togglePaper } from './paper-store';
const root = document.querySelector<HTMLElement>('#library')!;
const catalog = new Set(root.dataset.catalog!.split(','));
const params = new URLSearchParams(location.search);
const comparison = parseCompareIds(params.get('ids'), catalog);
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
  const stored = readPapers();
  return new Set(rows.filter(r => stored.has(r.paper.doi)).map(r => r.paper.doi));
}

let saved = readSaved();
function collections() {
  const groups = readWorkspace(catalog).collections;
  const previous = scope.selectedOptions[0]?.dataset.name;
  scope.querySelectorAll('option[data-name]').forEach(option => option.remove());
  groups.forEach(({ name }, index) => {
    const option = new Option('Collection · ' + name, 'group-' + index);
    option.dataset.name = name;
    scope.add(option);
    if (name === previous) option.selected = true;
  });
  return groups;
}
let groups = collections();

function refresh() {
  const terms = parseQuery(search.value).toLowerCase()
    .replace(/^(?:https?:\/\/)?(?:(?:dx\.)?doi\.org\/|pubmed\.ncbi\.nlm\.nih\.gov\/|(?:www\.)?rcsb\.org\/structure\/)/, '')
    .replace(/^(doi|pmid|pdb)[:\s]+/, '').replace(/\/$/, '').split(' ');
  const group = scope.selectedOptions[0]?.dataset.name;
  const byCollection = group !== undefined || scope.value === 'collections';
  const linked = new Set(groups.filter(c => group === undefined || c.name === group).flatMap(c => c.ids));
  let visible = 0;
  let selected = 0;
  let hidden = 0;
  for (const { node, ids, text, paper, save, box } of rows) {
    const active = saved.has(paper.doi);
    save.setAttribute('aria-pressed', String(active));
    save.textContent = active ? 'Saved' : 'Save paper';
    node.hidden = (scope.value === 'saved' && !active) || (scope.value === 'shared' && ids.length < 2)
      || (scope.value === 'selected' && !box.checked)
      || (scope.value === 'comparison' && !ids.some(id => comparison.includes(id)))
      || (byCollection && !ids.some(id => linked.has(id)))
      || !terms.every(term => text.includes(term));
    if (!node.hidden) visible++;
    if (box.checked) {
      selected++;
      if (node.hidden) hidden++;
    }
  }
  select.disabled = !visible;
  clear.disabled = download.disabled = !selected;
  count.textContent = visible + ' of ' + rows.length + ' papers · ' + selected + ' selected'
    + (hidden ? ' (' + hidden + ' outside results)' : '') + ' · ' + saved.size + ' saved'
    + (visible ? '' : byCollection && !linked.size ? ' · Save a collection in the workspace first.'
      : scope.value === 'saved' && !saved.size ? ' · Choose All papers to save your first paper.'
      : ' · Try a different filter or clear the search.');
}

for (const { save, box, paper } of rows) {
  box.addEventListener('change', () => {
    refresh();
    if (box.closest('article')?.hidden) scope.focus();
  });
  save.addEventListener('click', () => {
    if (!togglePaper(paper.doi)) {
      count.textContent = 'Unable to save. Check browser storage permissions.';
      return;
    }
    saved = readSaved();
    refresh();
    if (save.closest('article')?.hidden) scope.focus();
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
  if (!event.key || event.key === PAPER_KEY || event.key === KEY) {
    saved = readSaved();
    groups = collections();
    refresh();
  }
});
window.addEventListener('pageshow', () => {
  saved = readSaved();
  groups = collections();
  refresh();
});
if (comparison.length) {
  scope.add(new Option('Current comparison', 'comparison'));
  scope.value = 'comparison';
  const links = root.querySelector<HTMLElement>('#selection-links')!;
  const [back, timeline] = links.querySelectorAll('a');
  const query = selectionQuery(comparison, params.get('site'));
  back.href = '/compare' + query;
  timeline.href = '/atlas/timeline' + query;
  links.hidden = false;
}
const view = params.get('view');
if (view === 'saved' || view === 'collections') scope.value = view;
scope.addEventListener('change', () => {
  if (scope.value === 'selected') search.value = '';
  refresh();
});
search.addEventListener('input', refresh);
root.querySelector<HTMLElement>('[data-tools]')!.hidden = false;
refresh();

// A palette result can point into this page while filters hide the destination.
function revealPaper() {
  const row = rows.find(r => '#' + r.node.id === location.hash);
  if (!row) return;
  if (row.node.hidden) {
    search.value = '';
    scope.value = 'all';
    refresh();
  }
  row.node.focus({ preventScroll: true });
  row.node.scrollIntoView();
}
window.addEventListener('hashchange', revealPaper);
window.addEventListener('ph-paper-open', revealPaper);
revealPaper();
