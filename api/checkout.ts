import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import Stripe from 'stripe';
import { parse } from 'yaml';
import { commerceSchema } from '../src/lib/schema';

interface Offer {
  slug: string;
  name: string;
  sku: string;
  label: string;
  amount: number;
  currency: string;
  status: 'in_stock' | 'out_of_stock';
}

function offers(): Offer[] {
  const dir = join(process.cwd(), 'src/content/compounds');
  return readdirSync(dir).filter((f) => f.endsWith('.yaml')).flatMap((file) => {
    const raw = parse(readFileSync(join(dir, file), 'utf8')) as { name?: string; commerce?: unknown };
    const parsed = commerceSchema.safeParse(raw.commerce);
    if (!parsed.success) return [];
    const k = parsed.data;
    return [{
      slug: file.replace(/\.yaml$/, ''),
      name: String(raw.name ?? file),
      sku: k.variant.sku,
      label: k.variant.label,
      amount: k.variant.price.amount,
      currency: k.variant.price.currency,
      status: k.status,
    }];
  });
}

function skuOf(body: unknown): string {
  if (typeof body === 'string') {
    try { return skuOf(JSON.parse(body)); } catch { return new URLSearchParams(body).get('sku') ?? ''; }
  }
  if (body && typeof body === 'object' && 'sku' in body) return String((body as { sku: unknown }).sku ?? '');
  return '';
}

interface Req { method?: string; body?: unknown; headers?: { origin?: string; host?: string; 'x-forwarded-proto'?: string } }
interface Res {
  status: (code: number) => { json: (body: unknown) => void };
  redirect: (code: number, url: string) => void;
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const offer = offers().find((o) => o.sku === skuOf(req.body));
  if (!offer) return res.status(400).json({ error: 'unknown sku' });
  if (offer.status !== 'in_stock') return res.status(409).json({ error: 'unavailable' });
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return res.status(503).json({ error: 'checkout unavailable' });
  const proto = req.headers?.['x-forwarded-proto'] ?? 'https';
  const origin = req.headers?.origin || `${proto}://${req.headers?.host ?? 'peptidehelix.com'}`;
  const stripe = new Stripe(key);
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: [{
      quantity: 1,
      price_data: {
        currency: offer.currency.toLowerCase(),
        unit_amount: Math.round(offer.amount * 100),
        product_data: { name: `${offer.name} (${offer.label})` },
      },
    }],
    success_url: `${origin}/compounds/${offer.slug}`,
    cancel_url: `${origin}/compounds/${offer.slug}`,
  });
  if (!session.url) return res.status(502).json({ error: 'no checkout url' });
  return res.redirect(303, session.url);
}
