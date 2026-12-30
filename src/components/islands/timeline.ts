export {};

const root = document.querySelector<HTMLElement>('[data-timeline]')!;
const axis = root.querySelector<HTMLSelectElement>('[data-axis]')!;
const filter = root.querySelector<HTMLSelectElement>('[data-filter]')!;
const list = root.querySelector<HTMLElement>('#releases')!;
const entries = [...list.querySelectorAll<HTMLElement>('[data-entry]')];
const index = root.querySelector('nav')!;
const yearLabel = (year: string) => year === 'unlisted' ? 'Unlisted' : year;

function render() {
  const groups = new Map<string, HTMLElement[]>();
  const visible = entries.filter(entry => filter.value === 'all' || filter.value === entry.dataset.method);
  for (const entry of visible) {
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
  root.querySelector('[role="status"]')!.textContent = visible.length + ' of ' + entries.length + ' PDB entries';
}

root.querySelector<HTMLElement>('.timeline-tools')!.hidden = index.hidden = false;
function regroup() {
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  render();
}
axis.addEventListener('change', regroup);
filter.addEventListener('change', regroup);
root.querySelector('[data-reset]')!.addEventListener('click', () => {
  axis.value = 'release';
  filter.value = 'all';
  regroup();
});
render();
