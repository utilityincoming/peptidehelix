import type { PaymentRail } from './types';

/** Env PAYMENT_RAIL, overridden by an explicit per-request id (tests and previews). */
export function railId(override?: string | null): 'manual' | 'stripe' {
  const raw = (override || process.env.PAYMENT_RAIL || 'stripe').toLowerCase();
  if (raw === 'manual' || raw === 'stripe') return raw;
  throw new Error(`Unknown PAYMENT_RAIL "${raw}"`);
}

export async function loadRail(override?: string | null): Promise<PaymentRail> {
  const id = railId(override);
  if (id === 'manual') return (await import('./manual-rail')).manualRail;
  return (await import('./stripe-rail')).stripeRail;
}
