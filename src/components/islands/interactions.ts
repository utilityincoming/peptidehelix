import { track } from './events';

document.addEventListener('click', ({ target }) => {
  if (!(target instanceof Element)) return;
  const link = target.closest('a');
  if (link && ['doi.org', 'www.doi.org'].includes(link.hostname)) track('doi_click');
  if (target.closest('ph-viewer [data-role="load"]')) track('pdb_load');
  if (link?.dataset.export === 'bib') track('export_bibtex');
  if (link?.dataset.export === 'ris') track('export_ris');
  if (link?.dataset.export === 'csv') track('export_csv');
});
document.addEventListener('change', ({ target }) => {
  if (target instanceof Element && target.matches('ph-viewer .model-tools select')) track('pdb_representation');
});
document.addEventListener('toggle', ({ target }) => {
  if (target instanceof HTMLDetailsElement && target.open && target.hasAttribute('data-wheel')) track('wheel_table_open');
}, true);
