import Stripe from 'stripe';
import { readOrder, writeOrder } from './store';
import type { Order, PaymentRail } from './types';

/** Side flag so tests can see whether this module was evaluated. */
(globalThis as { __stripeRailLoaded?: boolean }).__stripeRailLoaded = true;

function client(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set');
  return new Stripe(key);
}

export const stripeRail: PaymentRail = {
  id: 'stripe',
  async createSession(items, customer, returnUrls) {
    const session = await client().checkout.sessions.create({
      mode: 'payment',
      customer_email: customer.email,
      line_items: items.map((i) => ({
        quantity: i.quantity,
        price_data: {
          currency: i.currency,
          unit_amount: i.unitAmount,
          product_data: { name: i.name, description: i.description },
        },
      })),
      success_url: returnUrls.success,
      cancel_url: returnUrls.cancel,
    });
    if (!session.url || !session.id) throw new Error('Stripe did not return a checkout URL');
    const order: Order = {
      sessionId: session.id,
      railId: 'stripe',
      status: 'awaiting_payment',
      items,
      customer,
      currency: items[0]?.currency ?? 'usd',
      total: items.reduce((s, i) => s + i.unitAmount * i.quantity, 0),
      instructions: 'Card payment is collected by the card processor.',
    };
    writeOrder(order);
    return { url: session.url, sessionId: session.id };
  },
  async readSession(sessionId) {
    const stored = readOrder(sessionId);
    const session = await client().checkout.sessions.retrieve(sessionId);
    const status = session.payment_status === 'paid' ? 'paid' : session.status === 'expired' ? 'expired' : 'awaiting_payment';
    if (!stored) throw new Error('unknown session');
    const order = { ...stored, status } as Order;
    writeOrder(order);
    return order;
  },
  verifyWebhook(rawBody, signature) {
    try {
      client().webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET ?? '');
      return true;
    } catch {
      return false;
    }
  },
};
