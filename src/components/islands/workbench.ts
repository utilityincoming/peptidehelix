const dialog = document.querySelector<HTMLDialogElement>('#inspector')!;
const links = document.querySelectorAll<HTMLElement | SVGAElement>('[data-peptide]');
const edges = document.querySelectorAll<SVGPathElement>('[data-edge]');
const rows = document.querySelectorAll<HTMLTableRowElement>('[data-row]');
let selected = '';
function highlight(id: string) {
  for (const edge of edges) edge.classList.toggle('connected', !!id && (edge.dataset.edge ?? '').split(' ').includes(id));
  for (const row of rows) row.classList.toggle('selected', row.dataset.row === id);
  for (const link of links) link.classList.toggle('selected', link.dataset.peptide === id);
}
for (const row of rows) {
  const showRow = () => highlight(row.dataset.row ?? '');
  row.addEventListener('pointerenter', showRow);
  row.addEventListener('focusin', showRow);
  row.addEventListener('pointerleave', () => highlight(selected));
  row.addEventListener('focusout', () => highlight(selected));
}
for (const link of links) {
  const id = link.dataset.peptide!;
  link.addEventListener('pointerenter', () => highlight(id));
  link.addEventListener('focus', () => highlight(id));
  link.addEventListener('pointerleave', () => highlight(selected));
  link.addEventListener('blur', () => highlight(selected));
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
