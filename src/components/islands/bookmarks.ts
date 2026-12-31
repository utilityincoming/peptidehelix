import { KEY, readWorkspace, saveWorkspace } from '../../lib/workspace';
import { track } from './events';

const catalog = new Set(Array.from(document.querySelectorAll<HTMLElement>('#global-search [data-compound]'), a => a.dataset.compound!));
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-bookmark]');

function refresh() {
  const { saved } = readWorkspace(catalog);
  for (const button of buttons) {
    const active = saved.includes(button.dataset.bookmark!);
    button.setAttribute('aria-pressed', String(active));
    button.textContent = active ? 'Saved' : 'Save';
    button.hidden = false;
  }
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    const state = readWorkspace(catalog);
    const id = button.dataset.bookmark!;
    const active = state.saved.includes(id);
    state.saved = active ? state.saved.filter(s => s !== id) : [...state.saved, id];
    if (!saveWorkspace(state)) {
      button.textContent = 'Storage unavailable';
      return;
    }
    track(active ? 'bookmark_remove' : 'bookmark_save');
    refresh();
  });
}
document.querySelectorAll<HTMLElement>('[data-bookmark-links]').forEach(node => { node.hidden = false; });
refresh();
window.addEventListener('pageshow', refresh);
window.addEventListener('workspace-change', refresh);
window.addEventListener('storage', e => { if (!e.key || e.key === KEY) refresh(); });
