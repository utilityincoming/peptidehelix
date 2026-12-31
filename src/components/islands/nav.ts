import './theme';
import type { PaletteRecord } from '../../lib/palette';
import { parseQuery } from '../../lib/query';

const dialog = document.querySelector<HTMLDialogElement>('#global-search')!;
const launch = document.querySelector<HTMLButtonElement>('.search-launch')!;
const input = dialog.querySelector('input')!;
const list = dialog.querySelector('ul')!;
const status = dialog.querySelector('[data-role="status"]')!;
type PaperResult = typeof import('../../lib/palette').paperResults[number];
type Result = { el: HTMLElement; link: HTMLAnchorElement; detail: HTMLElement; record: PaletteRecord | PaperResult };
const items: Result[] = Array.from(list.children as HTMLCollectionOf<HTMLElement>, (el) => {
  const { names, sequence, start, targets, refs } = el.dataset;
  const record: PaletteRecord = { names: names!, sequence: sequence!, start: Number(start), targets: targets!, refs: refs! };
  return { el, link: el.querySelector('a')!, detail: el.querySelector<HTMLElement>('small')!, record };
});

function addPaper(record: PaperResult) {
  const el = document.createElement('li');
  el.dataset.context = record.context;
  const link = document.createElement('a');
  link.href = record.href;
  const title = document.createElement('strong');
  title.textContent = 'Paper · ' + record.title;
  const detail = document.createElement('small');
  link.append(title, detail);
  el.append(link);
  items.push({ el, link, detail, record });
}
let results = items;
type Ranking = typeof import('../../lib/palette');
let ranking: Ranking | undefined;
let loading: Promise<void> | undefined;

function update() {
  if (!ranking) return;
  const { matchRecord, matchPaper } = ranking;
  const query = parseQuery(input.value);
  const hits = items.map((item) => ({ item, match: 'doi' in item.record
    ? matchPaper(item.record, query) : matchRecord(item.record, query) }));
  for (const { item, match } of hits) {
    item.el.hidden = !match;
    item.detail.textContent = [match?.reason || item.detail.dataset.detail, item.el.dataset.context].filter(Boolean).join(' · ');
  }
  // Array sort is stable, so equal scores keep the published order.
  results = hits.filter((h) => h.match).sort((a, b) => b.match!.score - a.match!.score).map((h) => h.item);
  list.append(...results.map((r) => r.el));
  list.scrollTop = 0;
  status.textContent = !query ? '' : results.length ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'No record matches. Try a name, three or more residues, a receptor, PDB ID, DOI or paper title.';
}

function open() {
  dialog.showModal();
  input.select();
  if (ranking) update();
  else {
    list.hidden = true;
    status.textContent = 'Loading search…';
    loading ??= import('../../lib/palette').then(module => {
      module.paperResults.forEach(addPaper);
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
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest('a');
  if (!link) return;
  dialog.close();
  if (link.href === location.href && link.hash.startsWith('#paper-')) {
    window.dispatchEvent(new Event('ph-paper-open'));
  }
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
