import './search';
import './theme';

const search = document.querySelector<HTMLDialogElement>('#global-search')!;
const launch = document.querySelector<HTMLButtonElement>('.search-launch')!;
launch.hidden = false;
launch.querySelector('kbd')!.textContent = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K';
function openSearch() {
  search.showModal();
  search.querySelector('input')?.select();
}
launch.addEventListener('click', openSearch);
const menu = document.querySelector<HTMLDetailsElement>('.family-menu')!;
document.addEventListener('click', event => {
  if (event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
});
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
    event.preventDefault();
    openSearch();
  }
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary')?.focus();
  }
});
