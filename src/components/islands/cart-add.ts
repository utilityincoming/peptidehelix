export {};
const root = document.querySelector<HTMLElement>('[data-commerce]');
const button = root?.querySelector<HTMLButtonElement>('[data-add-cart]');
if (root && button) {
  const radios = [...root.querySelectorAll<HTMLInputElement>('input[name="sku"]')];
  const sync = () => {
    const picked = radios.find((r) => r.checked) ?? radios[0];
    button.disabled = picked?.dataset.availability !== 'in_stock';
  };
  for (const radio of radios) radio.addEventListener('change', sync);
  sync();
  button.hidden = false;
  button.addEventListener('click', () => {
    const picked = radios.find((r) => r.checked);
    if (!picked || picked.dataset.availability !== 'in_stock') return;
    const key = 'peptidehelix-cart';
    const current = JSON.parse(localStorage.getItem(key) || '[]') as { sku: string; quantity: number }[];
    const hit = current.find((l) => l.sku === picked.value);
    if (hit) hit.quantity += 1;
    else current.push({ sku: picked.value, quantity: 1 });
    localStorage.setItem(key, JSON.stringify(current));
    button.textContent = 'Added';
  });
}
