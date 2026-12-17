import { RUO_LABEL } from '../../lib/ruo';

interface Offer { sku: string; name: string; size: string; amount: number; currency: string; availability: string }
interface Line { sku: string; quantity: number }

const KEY = 'peptidehelix-cart';
const FREE = 199;
const root = document.querySelector<HTMLElement>('#cart')!;
const catalog: Offer[] = JSON.parse(document.querySelector<HTMLScriptElement>('#cart-catalog')!.textContent || '[]');
const list = root.querySelector<HTMLElement>('[data-lines]')!;
const progress = root.querySelector<HTMLElement>('[data-progress]')!;
const form = root.querySelector<HTMLFormElement>('form')!;
const itemsField = form.querySelector<HTMLInputElement>('[name="items"]')!;
const ruo = root.querySelector<HTMLElement>('[data-ruo="cart"]')!;
ruo.textContent = RUO_LABEL;

function read(): Line[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') as Line[]; } catch { return []; }
}

function money(n: number, currency: string) {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).format(n);
}

function render() {
  list.replaceChildren();
  const lines = read().flatMap((line) => {
    const offer = catalog.find((o) => o.sku === line.sku);
    return offer ? [{ ...line, offer }] : [];
  });
  let total = 0;
  for (const line of lines) {
    total += line.offer.amount * line.quantity;
    const row = document.createElement('li');
    row.textContent = `${line.quantity} × ${line.offer.name} (${line.offer.size}) ${money(line.offer.amount, line.offer.currency)}`;
    list.append(row);
  }
  if (!lines.length) {
    const empty = document.createElement('li');
    empty.textContent = 'The cart is empty.';
    list.append(empty);
  }
  const gap = Math.max(0, FREE - total);
  progress.textContent = gap === 0 ? `Free shipping applies at ${money(FREE, 'USD')}.` : `Add ${money(gap, 'USD')} to reach free shipping at ${money(FREE, 'USD')}.`;
  itemsField.value = JSON.stringify(lines.map((l) => ({ sku: l.sku, quantity: l.quantity })));
  const submit = form.querySelector('button');
  if (submit) submit.hidden = lines.length === 0;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const payload = {
    email: String(data.get('email') ?? ''),
    name: String(data.get('name') ?? ''),
    items: JSON.parse(itemsField.value || '[]') as { sku: string; quantity: number }[],
  };
  const rail = new URLSearchParams(location.search).get('rail');
  const url = rail ? `/api/checkout?rail=${encodeURIComponent(rail)}` : '/api/checkout';
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
    .then(async (res) => {
      const body = await res.json() as { url?: string; error?: string };
      if (!res.ok || !body.url) {
        progress.textContent = body.error ?? 'Checkout failed';
        return;
      }
      localStorage.removeItem(KEY);
      location.href = body.url;
    })
    .catch(() => { progress.textContent = 'Checkout failed'; });
});

root.hidden = false;
render();
