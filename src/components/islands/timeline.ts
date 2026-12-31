import { parseCompareIds, selectionQuery } from '../../lib/query';
import { track } from './events';

const root = document.querySelector<HTMLElement>('[data-timeline]')!;
const axis = root.querySelector<HTMLSelectElement>('[data-axis]')!;
const filter = root.querySelector<HTMLSelectElement>('[data-filter]')!;
const list = root.querySelector<HTMLElement>('#releases')!;
const entries = [...list.querySelectorAll<HTMLElement>('[data-entry]')];
const index = root.querySelector('nav')!;
const yearLabel = (year: string) => year === 'unlisted' ? 'Unlisted' : year;

const share = root.querySelector<HTMLElement>('[data-share-panel]')!;
const message = share.querySelector('span')!;
const url = new URL(location.href);
const catalog = new Set(root.dataset.catalog!.split(','));
const structures = new Set(Array.from(root.querySelectorAll<HTMLElement>('[data-bookmark]'), b => b.dataset.bookmark!));
let selection = parseCompareIds(url.searchParams.get('ids'), catalog);
let ids = selection.filter(id => structures.has(id));
function query() {
  return ids.length ? selectionQuery(selection, url.searchParams.get('site')) : '';
}
for (const control of [axis, filter]) {
  const value = url.searchParams.get(control === axis ? 'axis' : 'method');
  if (value && Array.from(control.options).some(o => o.value === value)) control.value = value;
}
function viewUrl() {
  const link = new URL(location.pathname + query(), location.origin);
  if (axis.value !== 'release') link.searchParams.set('axis', axis.value);
  if (filter.value !== 'all') link.searchParams.set('method', filter.value);
  return link;
}
share.hidden = false;
share.querySelector('button')!.addEventListener('click', async () => {
  const link = viewUrl();
  link.hash = location.hash;
  try {
    await navigator.clipboard.writeText(link.href);
    message.textContent = 'Link copied.';
    track('timeline_share');
  } catch { message.textContent = 'Copy the address from your browser.'; }
});

function render() {
  const papers = document.querySelector<HTMLAnchorElement>('[data-literature]')!;
  papers.href = '/literature' + query();
  papers.textContent = ids.length ? 'Papers for selected records' : 'Browse primary papers';
  const groups = new Map<string, HTMLElement[]>();
  const visible = entries.filter(entry =>
    (filter.value === 'all' || filter.value === entry.dataset.method) &&
    (!ids.length || Array.from(entry.querySelectorAll<HTMLElement>('[data-bookmark]')).some(b => ids.includes(b.dataset.bookmark!))));
  for (const entry of visible) {
    // A shared structure can represent more than one compound.
    for (const row of entry.querySelectorAll<HTMLElement>('.chain-entry')) {
      row.hidden = !!ids.length && !ids.includes(row.querySelector<HTMLElement>('[data-bookmark]')!.dataset.bookmark!);
    }
    const year = entry.dataset[axis.value]!;
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year)!.push(entry);
  }
  const sections = document.createDocumentFragment();
  index.replaceChildren();
  for (const year of [...groups.keys()].sort()) {
    const records = groups.get(year)!;
    const group = document.createElement('section');
    group.id = 'year-' + year;
    group.className = 'timeline-year';
    const heading = document.createElement('h2');
    heading.textContent = yearLabel(year);
    const items = document.createElement('div');
    items.append(...records);
    group.append(heading, items);
    sections.append(group);

    const link = document.createElement('a');
    link.href = '#' + group.id;
    const marks = document.createElement('span');
    const counts = new Map<string, number>();
    for (const entry of records) {
      const mark = entry.querySelector('b[data-technique]')!;
      const method = entry.dataset.methodName!;
      counts.set(method, (counts.get(method) ?? 0) + 1);
      marks.append(mark.cloneNode(true));
    }
    const summary = [...counts].map(([name, n]) => n + ' ' + name).join(', ');
    link.setAttribute('aria-label', yearLabel(year) + ' · ' + summary);
    link.title = summary;
    link.append(marks, yearLabel(year));
    index.append(link);
  }
  list.replaceChildren(sections);
  root.querySelector('[role="status"]')!.textContent = !visible.length
    ? 'No matching structures. Choose another method or reset the filters.'
    : visible.length + ' of ' + entries.length + ' PDB entries' +
    (ids.length ? ' · Workspace selection. Reset to see all.' : '');
}

root.querySelector<HTMLElement>('.timeline-tools')!.hidden = false;
function regroup() {
  message.textContent = '';
  history.replaceState(history.state, '', viewUrl());
  render();
}
axis.addEventListener('change', regroup);
filter.addEventListener('change', regroup);
root.querySelector('[data-reset]')!.addEventListener('click', () => {
  selection = [];
  ids = [];
  axis.value = 'release';
  filter.value = 'all';
  regroup();
});
if (ids.length || axis.value !== 'release' || filter.value !== 'all') render();
