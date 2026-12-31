import { PAPER_KEY, readPapers, togglePaper } from './paper-store';

for (const panel of document.querySelectorAll<HTMLElement>('[data-primary-paper]')) {
  const doi = panel.dataset.primaryPaper!;
  const button = panel.querySelector('button')!;
  const status = panel.querySelector('[role=status]')!;
  function refresh() {
    const active = readPapers().has(doi);
    button.textContent = active ? 'Saved' : 'Save paper';
    button.setAttribute('aria-pressed', String(active));
  }
  button.addEventListener('click', () => {
    status.textContent = togglePaper(doi) ? '' : 'Unable to save. Check browser storage permissions.';
    refresh();
  });
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', event => {
    if (!event.key || event.key === PAPER_KEY) refresh();
  });
  refresh();
  button.hidden = false;
}
