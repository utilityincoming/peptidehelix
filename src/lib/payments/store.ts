import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Order } from './types';

export function orderDir(): string {
  return process.env.ORDER_DIR ?? join(process.cwd(), 'var', 'orders');
}

export function writeOrder(order: Order): void {
  const dir = orderDir();
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${order.sessionId}.json`), JSON.stringify(order), 'utf8');
}

export function readOrder(sessionId: string): Order | null {
  if (!/^[A-Za-z0-9_]+$/.test(sessionId)) return null;
  try {
    return JSON.parse(readFileSync(join(orderDir(), `${sessionId}.json`), 'utf8')) as Order;
  } catch {
    return null;
  }
}
