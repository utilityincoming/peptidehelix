import { randomBytes } from 'node:crypto';
import { confirmationText } from './copy';
import { sendMail } from './mail';
import { readOrder, writeOrder } from './store';
import type { Order, PaymentRail } from './types';

function instructions(sessionId: string): string {
  const bank = process.env.MANUAL_BANK_DETAILS ?? 'Bank details are issued with the invoice for this reference.';
  return `Awaiting payment by bank transfer. Quote reference ${sessionId}. ${bank}`;
}

export const manualRail: PaymentRail = {
  id: 'manual',
  async createSession(items, customer, returnUrls) {
    const sessionId = `man_${randomBytes(8).toString('hex')}`;
    const currency = items[0]?.currency ?? 'usd';
    const order: Order = {
      sessionId,
      railId: 'manual',
      status: 'awaiting_payment',
      items,
      customer,
      currency,
      total: items.reduce((s, i) => s + i.unitAmount * i.quantity, 0),
      instructions: instructions(sessionId),
    };
    writeOrder(order);
    await sendMail(customer.email, `Order ${sessionId}`, confirmationText(order));
    const url = returnUrls.success.replace('{CHECKOUT_SESSION_ID}', sessionId);
    return { url, sessionId };
  },
  async readSession(sessionId) {
    const order = readOrder(sessionId);
    if (!order || order.railId !== 'manual') throw new Error('unknown session');
    return order;
  },
  verifyWebhook(rawBody, signature) {
    const secret = process.env.MANUAL_WEBHOOK_SECRET ?? '';
    if (!secret || !signature || !rawBody) return false;
    return signature === secret;
  },
};
