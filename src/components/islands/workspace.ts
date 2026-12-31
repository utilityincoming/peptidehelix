import { KEY, readWorkspace, saveWorkspace } from '../../lib/workspace';
import { MAX_COMPARE, parseQuery, selectionQuery } from '../../lib/query';
import type { Plate } from '../../lib/ui/comparison-figure';
import { track } from './events';

export function bindWorkspace(catalog: Map<string, Plate>, selection: () => string[], change: (ids: string[]) => void) {
  const panel = document.querySelector<HTMLDetailsElement>('#workspace')!;
  const form = panel.querySelector('form')!;
  const input = form.querySelector('input')!;
  const notice = panel.querySelector<HTMLElement>('[data-notice]')!;
  const papers = panel.querySelector<HTMLAnchorElement>('[data-papers-link]')!;
  const timeline = panel.querySelector<HTMLAnchorElement>('[data-timeline-link]')!;
  function updateLinks() {
    const query = selectionQuery(selection(), new URLSearchParams(location.search).get('site'));
    papers.href = '/literature' + query;
    timeline.href = '/atlas/timeline' + query;
  }
  window.addEventListener('comparison-focus', updateLinks);
  const saved = panel.querySelector('ul[data-saved]')!;
  const groups = panel.querySelector('ul[data-collections]')!;
  const read = () => readWorkspace(catalog);
  const names = (ids: string[]) => ids.map(id => catalog.get(id)!.data.name).join(' · ');

  function persist(state: ReturnType<typeof read>, message: string) {
    if (!saveWorkspace(state)) {
      notice.textContent = 'Browser storage unavailable. Copy a link to keep this view.';
      return false;
    }
    refresh();
    notice.textContent = message;
    return true;
  }

  function action(label: string, name: string, run: () => void) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'control';
    button.textContent = label;
    button.setAttribute('aria-label', label + ' ' + name);
    button.addEventListener('click', run);
    return button;
  }

  function row(label: string, href: string) {
    const item = document.createElement('li');
    item.className = 'flex flex-wrap items-center gap-2 break-all';
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    item.append(link);
    return item;
  }

  function refresh() {
    const state = read();
    const ids = selection();
    notice.textContent = '';
    panel.querySelector('[data-count]')!.textContent = ' · ' + state.saved.length + ' saved · ' + state.collections.length + ' collections';
    form.querySelector('button')!.disabled = !ids.length;
    const structures = ids.filter(id => catalog.get(id)?.pdb);
    papers.hidden = !structures.length;
    updateLinks();
    timeline.hidden = !structures.length;
    timeline.textContent = 'View selected PDB records on timeline (' + structures.length + ' of ' + ids.length + ')';
    saved.replaceChildren();
    groups.replaceChildren();
    for (const id of state.saved) {
      const name = names([id]);
      const item = row(name, '/compounds/' + id);
      const active = ids.includes(id);
      const toggle = action(active ? 'Remove from comparison' : 'Add', name, () => {
        const index = state.saved.indexOf(id);
        change(active ? ids.filter(s => s !== id) : [...ids, id]);
        saved.children[index]?.querySelector('button')?.focus({ preventScroll: true });
        notice.textContent = name + (active ? ' removed from comparison.' : ' added to comparison.');
      });
      toggle.disabled = !active && ids.length >= MAX_COMPARE;
      item.append(toggle, action('Unsave', name, () => {
        const current = read();
        current.saved = current.saved.filter(s => s !== id);
        if (persist(current, 'Bookmark removed.')) track('bookmark_remove');
      }));
      saved.append(item);
    }
    for (const { name, ids, site } of state.collections) {
      const query = new URLSearchParams({ ids: ids.join(',') });
      if (site) query.set('site', site);
      const item = row(name, '/compare?' + query);
      item.querySelector('a')!.addEventListener('click', () => track('collection_open'));
      const detail = document.createElement('span');
      detail.textContent = names(ids) + (site ? ' · ' + site : '');
      item.append(detail, action('Delete', name, () => {
        if (!window.confirm('Delete collection “' + name + '” from this browser?')) return;
        const current = read();
        current.collections = current.collections.filter(c => c.name !== name);
        if (persist(current, 'Collection deleted.')) track('collection_delete');
      }));
      groups.append(item);
    }
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const state = read();
    const name = parseQuery(input.value);
    const ids = selection();
    if (!name || !ids.length || state.collections.some(c => c.name === name)) {
      notice.textContent = 'Select a record and enter a unique collection name.';
      return;
    }
    state.collections.push({ name, ids, site: new URLSearchParams(location.search).get('site') });
    if (persist(state, 'Collection saved.')) {
      form.reset();
      track('collection_save');
    }
  });
  function reveal() {
    if (location.hash === '#workspace') panel.open = true;
  }
  reveal();
  window.addEventListener('hashchange', reveal);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('workspace-change', refresh);
  window.addEventListener('storage', e => { if (!e.key || e.key === KEY) refresh(); });
  return refresh;
}
