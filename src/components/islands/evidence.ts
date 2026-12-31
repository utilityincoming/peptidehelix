import { parseCompareIds } from '../../lib/query';
import { track } from './events';

const tools = document.querySelector<HTMLElement>('.evidence-tools')!;
const extent = tools.querySelector<HTMLSelectElement>('[data-extent]')!;
const method = tools.querySelector<HTMLSelectElement>('[data-method-filter]')!;
const records = document.querySelectorAll<HTMLElement>('.evidence-list article');
const known = new Set(Array.from(records, row => row.id));
const tray = document.querySelector<HTMLElement>('.compare-tray')!;
const share = document.querySelector<HTMLElement>('.evidence-share')!;
const feedback = share.querySelector<HTMLElement>('[data-share-feedback]')!;
const params = new URLSearchParams(location.search);
for (const control of [extent, method]) {
  const value = params.get(control === extent ? 'coverage' : 'method');
  if (value && Array.from(control.options).some(option => option.value === value)) control.value = value;
}

function viewUrl() {
  const link = new URL(location.pathname, location.origin);
  if (extent.value) link.searchParams.set('coverage', extent.value);
  if (method.value) link.searchParams.set('method', method.value);
  // An explicit empty selection keeps a recipient's unrelated session records out of the view.
  link.searchParams.set('ids', parseCompareIds(tray.dataset.selection ?? params.get('ids'), known).join(','));
  const id = location.hash.slice(1);
  if (known.has(id) && !document.getElementById(id)?.hidden) link.hash = id;
  return link;
}
function update() {
  feedback.textContent = '';
  const url = viewUrl();
  const ids = parseCompareIds(url.searchParams.get('ids'), known);
  const hidden = ids.filter(id => document.getElementById(id)?.hidden).length;
  share.querySelector('[data-share-description]')!.textContent = 'Includes filters and ' + ids.length +
    ' selected PDB record' + (ids.length === 1 ? '' : 's') + (hidden ? ' (' + hidden + ' outside these filters).' : '.');
  if (params.has('ids')) history.replaceState(history.state, '', url);
}
tray.addEventListener('selection-change', update);
share.querySelector('button')!.addEventListener('click', async () => {
  const link = viewUrl();
  try {
    await navigator.clipboard.writeText(link.href);
    feedback.textContent = 'Link copied.';
    track('evidence_share');
  } catch {
    const input = document.createElement('input');
    input.readOnly = true;
    input.setAttribute('aria-label', 'Evidence link');
    input.value = link.href;
    feedback.replaceChildren('Copy this link ', input);
    input.select();
  }
});

function filter() {
  let count = 0;
  for (const row of records) {
    row.hidden = (!!extent.value && extent.value !== row.dataset.coverage) ||
      (!!method.value && method.value !== row.dataset.method);
    if (!row.hidden) count++;
  }
  tools.querySelector('[role=status]')!.textContent = count ? count + ' of ' + records.length + ' records' : 'No matches. Reset the filters.';
}
function changeFilters() {
  filter();
  const url = viewUrl();
  if (!params.has('ids')) url.searchParams.delete('ids');
  history.replaceState(history.state, '', url);
  update();
}
tools.addEventListener('change', changeFilters);
tools.querySelector('button')!.addEventListener('click', () => {
  extent.value = method.value = '';
  changeFilters();
});
// Each strip is one tab stop. Arrow keys move through reference positions.
for (const row of records) {
  const links = Array.from(row.querySelectorAll<HTMLAnchorElement>('.evidence-strip a'));
  links.forEach((link, i) => {
    link.tabIndex = i ? -1 : 0;
    link.addEventListener('keydown', event => {
      const next = event.key === 'ArrowRight' ? i + 1 : event.key === 'ArrowLeft' ? i - 1 :
        event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 : -1;
      if (!links[next]) return;
      event.preventDefault();
      links.forEach((a, j) => { a.tabIndex = j === next ? 0 : -1; });
      links[next].focus();
    });
  });
}
tools.hidden = share.hidden = false;
filter();
window.addEventListener('pageshow', () => {
  filter();
  update();
});
