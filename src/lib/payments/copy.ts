import { RUO_LABEL } from '../ruo';
import type { Order, PaymentItem } from './types';

export function lineItemDescription(name: string, size: string): string {
  return `${name}, ${size}. ${RUO_LABEL}`;
}

export function confirmationText(order: Order): string {
  const lines = order.items.map((i: PaymentItem) => `${i.quantity} × ${i.name} — ${i.description}`);
  return [
    `Order ${order.sessionId}`,
    `Status: ${order.status}`,
    ...lines,
    order.instructions,
    RUO_LABEL,
  ].join('\n');
}
