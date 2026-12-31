import { MAX_COMPARE, parseCompareIds } from '../../lib/query';
import { readSelection, writeSelection } from '../../lib/compare-store';
import { KEY, readWorkspace, saveWorkspace } from '../../lib/workspace';
import { track } from './events';

const dialog = document.querySelector<HTMLDialogElement>('#global-search')!;
const status = dialog.querySelector<HTMLElement>('.palette-status')!;
const tools = dialog.querySelector<HTMLElement>('.palette-tools')!;
const compare = tools.querySelector<HTMLAnchorElement>('[data-open-compare]')!;
const links = Array.from(dialog.querySelectorAll<HTMLAnchorElement>('[data-compound]'));
const known = new Set(links.map(link => link.dataset.compound!));
const owner = document.querySelector<HTMLElement>('#comparison, .compare-tray');

function selection() {
  const ids = owner?.dataset.selection;
  return ids === undefined ? readSelection(known) : parseCompareIds(ids, known);
}

function button(name: string, run: () => void) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'control';
  el.setAttribute('aria-label', name);
  el.addEventListener('click', run);
  return el;
}

function destination(label: string, name: string, href: string) {
  const link = document.createElement('a');
  link.textContent = label;
  link.setAttribute('aria-label', label + ' for ' + name);
  link.href = href;
  return link;
}

const rows = links.map(link => {
  const id = link.dataset.compound!;
  const name = link.querySelector('strong')!.textContent!;
  const row = link.closest('li')!;
  const actions = document.createElement('div');
  actions.className = 'palette-actions';
  const pdb = row.dataset.pdb;
  if (pdb) actions.append(
    destination('Evidence', name, '/atlas/evidence#' + id),
    destination('Timeline', name, '/atlas/timeline#pdb-' + pdb),
  );
  const save = button('Save ' + name, () => {
    const state = readWorkspace(known);
    const active = state.saved.includes(id);
    state.saved = active ? state.saved.filter(value => value !== id) : [...state.saved, id];
    if (!saveWorkspace(state)) {
      status.textContent = 'Browser storage unavailable. Record could not be saved.';
      return;
    }
    window.dispatchEvent(new Event('workspace-change'));
    track(active ? 'bookmark_remove' : 'bookmark_save');
    status.textContent = name + (active ? ' removed from saved records.' : ' saved in this browser.');
    refresh();
  });
  const toggle = button('Compare ' + name, () => {
    const current = selection();
    const active = current.includes(id);
    if (!active && current.length >= MAX_COMPARE) return;
    const next = active ? current.filter(value => value !== id) : [...current, id];
    writeSelection(next);
    if (readSelection(known).join(',') !== next.join(',')) {
      status.textContent = 'Browser storage unavailable. Comparison unchanged.';
      return;
    }
    owner?.dispatchEvent(new Event('palette-selection'));
    track(active ? 'compare_remove' : 'compare_add');
    status.textContent = name + (active ? ' removed from comparison.' : ' added to comparison.') +
      (next.length === MAX_COMPARE ? ' Remove a record to add another.' : '');
    refresh();
  });
  actions.append(save, toggle);
  row.append(actions);
  return { id, save, toggle };
});

export function refresh() {
  const ids = selection();
  const { saved } = readWorkspace(known);
  tools.hidden = false;
  compare.hidden = !ids.length;
  compare.href = '/compare?ids=' + ids.join(',');
  compare.textContent = 'Open Compare (' + ids.length + '/' + MAX_COMPARE + ')';
  for (const { id, save, toggle } of rows) {
    const active = ids.includes(id);
    save.textContent = saved.includes(id) ? 'Saved' : 'Save';
    save.setAttribute('aria-pressed', String(saved.includes(id)));
    toggle.setAttribute('aria-pressed', String(active));
    toggle.disabled = !active && ids.length >= MAX_COMPARE;
    toggle.textContent = active ? 'In Compare' : toggle.disabled ? 'Compare full' : 'Compare';
  }
}

window.addEventListener('storage', e => {
  if (dialog.open && (!e.key || e.key === KEY)) refresh();
});
