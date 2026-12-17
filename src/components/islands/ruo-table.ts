export {};
const root = document.querySelector<HTMLElement>('#ruo-table');
if (root) {
  const controls = root.querySelector<HTMLElement>('[data-ruo-controls]');
  const select = root.querySelector<HTMLSelectElement>('[data-stock]');
  const tbody = root.querySelector('tbody')!;
  if (controls) controls.hidden = false;
  const rows = () => [...tbody.querySelectorAll<HTMLTableRowElement>('tr')];
  const apply = () => {
    const stock = select?.value ?? '';
    const items = rows();
    for (const row of items) row.hidden = !!stock && row.dataset.stock !== stock;
  };
  select?.addEventListener('change', apply);
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-sort]')) {
    button.addEventListener('click', () => {
      const key = button.dataset.sort === 'amount' ? 'amount' : 'name';
      const sorted = rows().sort((a, b) => {
        if (key === 'amount') return Number(a.dataset.amount) - Number(b.dataset.amount);
        return (a.dataset.name ?? '').localeCompare(b.dataset.name ?? '');
      });
      for (const row of sorted) tbody.append(row);
    });
  }
}
