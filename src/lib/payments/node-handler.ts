import { offerBySku, resetOfferCache } from './catalog';
import { lineItemDescription } from './copy';
import { renderOrderPage } from './order-page';
import { loadRail, railId } from './select';
import { readOrder } from './store';
import type { PaymentItem } from './types';

export interface DispatchIn {
  method: string;
  path: string;
  query: URLSearchParams;
  body: string;
  origin: string;
}

export interface DispatchOut {
  status: number;
  type: string;
  body: string;
}

function json(status: number, body: unknown): DispatchOut {
  return { status, type: 'application/json; charset=utf-8', body: JSON.stringify(body) };
}

interface CheckoutBody {
  email?: string;
  name?: string;
  items?: { sku?: string; quantity?: number }[];
}

export async function dispatch(input: DispatchIn): Promise<DispatchOut> {
  const path = input.path.replace(/\/$/, '') || '/';
  const override = input.query.get('rail');
  if (path === '/api/checkout' && input.method === 'POST') {
    let parsed: CheckoutBody;
    try { parsed = JSON.parse(input.body || '{}') as CheckoutBody; } catch { return json(400, { error: 'invalid json' }); }
    const email = String(parsed.email ?? '');
    const name = String(parsed.name ?? '').slice(0, 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: 'email' });
    if (!name.trim()) return json(400, { error: 'name' });
    const lines = parsed.items ?? [];
    if (!lines.length || lines.length > 20) return json(400, { error: 'items' });
    resetOfferCache();
    const items: PaymentItem[] = [];
    for (const line of lines) {
      const sku = String(line.sku ?? '');
      const quantity = Number(line.quantity);
      const offer = offerBySku(sku);
      if (!offer) return json(400, { error: 'unknown sku' });
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return json(400, { error: 'quantity' });
      if (offer.availability !== 'in_stock') return json(409, { error: 'unavailable' });
      items.push({
        sku,
        name: `${offer.name} (${offer.size})`,
        quantity,
        unitAmount: Math.round(offer.amount * 100),
        currency: offer.currency.toLowerCase(),
        description: lineItemDescription(offer.name, offer.size),
      });
    }
    const currencies = new Set(items.map((i) => i.currency));
    if (currencies.size !== 1) return json(400, { error: 'currency' });
    const rail = await loadRail(override);
    const success = `${input.origin}/order/{CHECKOUT_SESSION_ID}`;
    const created = await rail.createSession(items, { email, name }, { success, cancel: `${input.origin}/cart` });
    return json(200, created);
  }
  const orderMatch = path.match(/^\/order\/([A-Za-z0-9_]+)$/);
  if (orderMatch && input.method === 'GET') {
    const stored = readOrder(orderMatch[1]);
    const rail = await loadRail(override || stored?.railId);
    try {
      const order = await rail.readSession(orderMatch[1]);
      return { status: 200, type: 'text/html; charset=utf-8', body: renderOrderPage(order) };
    } catch {
      return { status: 404, type: 'text/html; charset=utf-8', body: '<!doctype html><title>Not found</title><p>Unknown order</p>' };
    }
  }
  if (path === '/api/webhook' && input.method === 'POST') {
    const rail = await loadRail(override);
    const signature = input.query.get('signature') ?? '';
    const ok = rail.verifyWebhook(input.body, signature);
    return json(ok ? 200 : 400, { ok, rail: railId(override) });
  }
  return json(404, { error: 'not found' });
}
