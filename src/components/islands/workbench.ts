const dialog = document.querySelector<HTMLDialogElement>('#inspector')!;
const links = document.querySelectorAll<HTMLElement | SVGAElement>('[data-peptide]');
const edges = document.querySelectorAll<SVGPathElement>('[data-edge]');
const rows = document.querySelectorAll<HTMLTableRowElement>('[data-row]');
const cards = document.querySelectorAll<HTMLElement>('[data-card]');
const nodes = document.querySelectorAll<SVGAElement>('.lineage svg [data-peptide]');
let selected = '';
function highlight(id: string) {
  const neighbors = new Set([id]);
  for (const edge of edges) {
    const ends = (edge.dataset.edge ?? '').split(' ');
    const connected = ends.includes(id);
    edge.classList.toggle('connected', connected);
    if (connected) ends.forEach(end => neighbors.add(end));
  }
  for (const node of nodes) node.classList.toggle('unrelated', !!id && !neighbors.has(node.dataset.peptide!));
  for (const card of cards) card.classList.toggle('selected', card.dataset.card === id);
  for (const row of rows) row.classList.toggle('selected', row.dataset.row === id);
  for (const link of links) link.classList.toggle('selected', link.dataset.peptide === id);
}
// Listen on the whole row or card so crossing a child link keeps the same highlight.
const hoverTargets = [...rows, ...cards, ...Array.from(links).filter(link => !link.closest('[data-row], [data-card]'))];
for (const target of hoverTargets) {
  const id = target.dataset.row ?? target.dataset.card ?? target.dataset.peptide!;
  target.addEventListener('pointerenter', () => highlight(id));
  target.addEventListener('focusin', () => highlight(id));
  target.addEventListener('pointerleave', () => highlight(selected));
  target.addEventListener('focusout', () => highlight(selected));
}
for (const container of [...rows, ...cards]) {
  container.addEventListener('click', event => {
    if (event.target instanceof Element && !event.target.closest('a, button, summary')) {
      container.querySelector<HTMLAnchorElement>('[data-peptide]')?.click();
    }
  });
}
for (const link of links) {
  const id = link.dataset.peptide!;
  link.addEventListener('click', (event: Event) => {
    if (event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
    const template = document.querySelector<HTMLTemplateElement>(`template[data-inspector="${CSS.escape(id)}"]`);
    if (!template) return;
    event.preventDefault();
    selected = id;
    highlight(id);
    dialog.replaceChildren(template.content.cloneNode(true));
    dialog.showModal();
  });
}
