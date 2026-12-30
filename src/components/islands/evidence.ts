export {};

const tools = document.querySelector<HTMLElement>('.evidence-tools')!;
const extent = tools.querySelector<HTMLSelectElement>('[data-extent]')!;
const method = tools.querySelector<HTMLSelectElement>('[data-method-filter]')!;
const records = document.querySelectorAll<HTMLElement>('.evidence-list article');
function filter() {
  let count = 0;
  for (const row of records) {
    row.hidden = (!!extent.value && extent.value !== row.dataset.coverage) ||
      (!!method.value && method.value !== row.dataset.method);
    if (!row.hidden) count++;
  }
  tools.querySelector('[role=status]')!.textContent = count ? count + ' of ' + records.length + ' records' : 'No matches. Reset the filters.';
}
tools.addEventListener('change', filter);
tools.querySelector('button')!.addEventListener('click', () => {
  extent.value = method.value = '';
  filter();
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
tools.hidden = false;
filter();
window.addEventListener('pageshow', filter);
