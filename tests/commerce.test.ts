import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RUO_LABEL } from '../src/lib/ruo';
import { dispatch } from '../src/lib/payments/node-handler';

const g = globalThis as { __stripeRailLoaded?: boolean };

describe('manual payment rail', () => {
  const prev = { ...process.env };
  beforeEach(() => {
    delete g.__stripeRailLoaded;
    process.env.PAYMENT_RAIL = 'manual';
    process.env.ORDER_DIR = mkdtempSync(join(tmpdir(), 'orders-'));
    process.env.OUTBOX_DIR = mkdtempSync(join(tmpdir(), 'outbox-'));
    process.env.MANUAL_BANK_DETAILS = 'Test Bank 000';
  });
  afterEach(() => {
    process.env = { ...prev };
  });

  it('completes an order without loading the Stripe rail', async () => {
    const created = await dispatch({
      method: 'POST',
      path: '/api/checkout',
      query: new URLSearchParams('rail=manual'),
      origin: 'http://localhost',
      body: JSON.stringify({ email: 'buyer@example.com', name: 'Buyer', items: [{ sku: 'BPC157-5MG', quantity: 1 }] }),
    });
    expect(created.status).toBe(200);
    const body = JSON.parse(created.body) as { url: string; sessionId: string };
    expect(body.url).toBe(`http://localhost/order/${body.sessionId}`);
    expect(body.sessionId.startsWith('man_')).toBe(true);
    expect(g.__stripeRailLoaded).toBeUndefined();

    const page = await dispatch({
      method: 'GET',
      path: `/order/${body.sessionId}`,
      query: new URLSearchParams('rail=manual'),
      origin: 'http://localhost',
      body: '',
    });
    expect(page.status).toBe(200);
    expect(page.body).toContain('Awaiting payment');
    expect(page.body).toContain(RUO_LABEL);
    expect(page.body).toContain('BPC-157');
    expect(page.body.toLowerCase()).not.toContain('stripe');
    expect(page.body).not.toContain('api.stripe.com');

    const mail = readdirSync(process.env.OUTBOX_DIR!).map((f) => readFileSync(join(process.env.OUTBOX_DIR!, f), 'utf8')).join('\n');
    expect(mail).toContain(RUO_LABEL);
    expect(mail).toContain('Test Bank 000');
    expect(mail).toContain(body.sessionId);
  });

  it('refuses an unknown sku and an out-of-stock sku', async () => {
    const missing = await dispatch({
      method: 'POST', path: '/api/checkout', query: new URLSearchParams('rail=manual'), origin: 'http://localhost',
      body: JSON.stringify({ email: 'buyer@example.com', name: 'Buyer', items: [{ sku: 'NOPE', quantity: 1 }] }),
    });
    expect(missing.status).toBe(400);
    const stock = await dispatch({
      method: 'POST', path: '/api/checkout', query: new URLSearchParams('rail=manual'), origin: 'http://localhost',
      body: JSON.stringify({ email: 'buyer@example.com', name: 'Buyer', items: [{ sku: 'BPC157-10MG', quantity: 1 }] }),
    });
    expect(stock.status).toBe(409);
    expect(g.__stripeRailLoaded).toBeUndefined();
  });
});
