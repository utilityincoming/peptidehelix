import './theme';
import type { PaletteRecord } from '../../lib/palette';
import { parseQuery } from '../../lib/query';

const dialog = document.querySelector<HTMLDialogElement>('#global-search')!;
const launch = document.querySelector<HTMLButtonElement>('.search-launch')!;
const input = dialog.querySelector('input')!;
const list = dialog.querySelector('ul')!;
const status = dialog.querySelector('[data-role="status"]')!;
const items = Array.from(list.children as HTMLCollectionOf<HTMLElement>, (el) => {
  const { names, sequence, start, targets, refs } = el.dataset;
  const record: PaletteRecord = { names: names!, sequence: sequence!, start: Number(start), targets: targets!, refs: refs! };
  return { el, link: el.querySelector('a')!, detail: el.querySelector<HTMLElement>('small')!, record };
});
let results = items;
type Ranking = typeof import('../../lib/palette');
let ranking: Ranking | undefined;
let loading: Promise<void> | undefined;

function update() {
  if (!ranking) return;
  const { matchRecord } = ranking;
  const query = parseQuery(input.value);
  const hits = items.map((item) => ({ item, match: matchRecord(item.record, query) }));
  for (const { item, match } of hits) {
    item.el.hidden = !match;
    item.detail.textContent = [match?.reason || item.detail.dataset.detail, item.el.dataset.context].filter(Boolean).join(' · ');
  }
  // Array sort is stable, so equal scores keep the published order.
  results = hits.filter((h) => h.match).sort((a, b) => b.match!.score - a.match!.score).map((h) => h.item);
  list.append(...results.map((r) => r.el));
  list.scrollTop = 0;
  status.textContent = !query ? '' : results.length ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'No record matches. Try a name, three or more residues, a receptor, PDB ID or DOI.';
}

function open() {
  dialog.showModal();
  input.select();
  if (ranking) update();
  else {
    list.hidden = true;
    status.textContent = 'Loading search…';
    loading ??= import('../../lib/palette').then(module => {
      ranking = module;
      update();
    }).catch(() => {
      status.textContent = 'Search unavailable. Browse the records below.';
    }).finally(() => { list.hidden = false; });
  }
  void import('./palette-actions').then(module => module.refresh()).catch(() => {
    status.textContent = 'Record links available. Reload for workspace actions.';
  });
}

dialog.addEventListener('click', event => {
  if (event.target instanceof Element && event.target.closest('a')) dialog.close();
});
launch.hidden = false;
launch.querySelector('kbd')!.textContent = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K';
launch.addEventListener('click', open);
input.addEventListener('input', update);
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
    event.preventDefault();
    open();
  }
});
dialog.addEventListener('keydown', async (event) => {
  if (event.key === 'Enter' && event.target === input) {
    event.preventDefault();
    if (!ranking) await loading;
    if (dialog.open && ranking && parseQuery(input.value)) results[0]?.link.click();
    return;
  }
  const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  if (!ranking) await loading;
  if (!dialog.open) return;
  const at = results.findIndex(r => r.el.contains(document.activeElement));
  const next = at + step;
  if (next < 0) input.focus();
  else results[Math.min(next, results.length - 1)]?.link.focus();
});
