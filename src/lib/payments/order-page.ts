import { RUO_LABEL } from '../ruo';
import type { Order } from './types';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);

export function renderOrderPage(order: Order): string {
  const rows = order.items.map((i) => `<tr><td>${esc(i.name)}</td><td>${esc(String(i.quantity))}</td><td>${esc(money(i.unitAmount, i.currency))}</td></tr>`).join('');
  const status = order.status === 'awaiting_payment' ? 'Awaiting payment' : order.status === 'paid' ? 'Paid' : 'Expired';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Order ${esc(order.sessionId)}</title>
<link rel="stylesheet" href="/order.css" />
<meta name="robots" content="noindex" />
</head>
<body>
<main>
<p><a href="/">PeptideHelix</a></p>
<h1>Order ${esc(order.sessionId)}</h1>
<p data-order-status="${esc(order.status)}">${esc(status)}</p>
<table>
<thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead>
<tbody>${rows}</tbody>
</table>
<p>Total ${esc(money(order.total, order.currency))}</p>
<p>${esc(order.instructions)}</p>
<p data-ruo="confirmation">${esc(RUO_LABEL)}</p>
</main>
</body>
</html>`;
}
