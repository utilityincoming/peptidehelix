import { parseQuery } from '../../lib/query';

const root = document.querySelector<HTMLElement>('#constellation');
if (root) {
  const select = root.querySelector<HTMLSelectElement>('#entry')!;
  const options = Array.from(select.options);
  const branches = Array.from(root.querySelectorAll<SVGGElement>('[data-branch]'));
  const nodes = root.querySelectorAll<SVGGElement>('[data-entry]');
  const index = Array.from(document.querySelectorAll<HTMLElement>('#directory [data-path]'));
  const reading = root.querySelector<HTMLElement>('[data-reading]')!;
  const requested = parseQuery(new URLSearchParams(location.search).get('pdb')).toUpperCase();
  select.value = options.find(o => o.value === requested)?.value ?? options[0].value;

  function render(update: boolean) {
    const id = select.value;
    const source = index.find(row => row.dataset.path!.split(' ').includes(id))!;
    const copy = source.cloneNode(true) as HTMLElement;
    copy.removeAttribute('data-path');
    for (const node of copy.querySelectorAll<HTMLElement>('[data-node]')) {
      if (node.dataset.node === id) node.setAttribute('aria-current', 'true');
    }
    reading.replaceChildren(copy);
    for (const node of nodes) {
      node.toggleAttribute('data-selected', node.dataset.entry === id);
    }
    for (const branch of branches) {
      const active = branch.dataset.branch === source.dataset.path;
      branch.toggleAttribute('data-active', active);
      if (active) branch.parentNode!.appendChild(branch);
    }
    if (update) {
      const url = new URL(location.href);
      url.searchParams.set('pdb', id);
      url.hash = 'constellation';
      history.replaceState(history.state, '', url);
    }
  }

  // The native select exposes the same paths to keyboard and screen reader users.
  for (const node of nodes) {
    node.addEventListener('click', () => {
      select.value = node.dataset.entry!;
      render(true);
    });
  }
  select.addEventListener('change', () => render(true));
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-step]')) {
    button.addEventListener('click', () => {
      select.selectedIndex = (select.selectedIndex + Number(button.dataset.step) + options.length) % options.length;
      render(true);
    });
  }
  render(false);
  root.querySelector<HTMLElement>('[data-tools]')!.hidden = false;
}
