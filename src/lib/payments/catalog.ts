import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { compoundSchema } from '../schema';

export interface SkuOffer {
  sku: string;
  slug: string;
  name: string;
  size: string;
  /** Major units (dollars). */
  amount: number;
  currency: string;
  availability: 'in_stock' | 'out_of_stock' | 'preorder';
}

let cache: SkuOffer[] | null = null;

/** Server-side catalog. Prices come from compound records, never from the client. */
export function offers(): SkuOffer[] {
  if (cache) return cache;
  const dir = join(process.cwd(), 'src/content/compounds');
  const out: SkuOffer[] = [];
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.yaml')) continue;
    const parsed = compoundSchema.parse(parse(readFileSync(join(dir, file), 'utf8')));
    const k = parsed.commerce;
    if (!k || k.market !== 'research_use_only') continue;
    for (const v of k.variants) {
      out.push({
        sku: v.sku,
        slug: file.replace(/\.yaml$/, ''),
        name: parsed.name,
        size: v.label,
        amount: v.price.amount,
        currency: v.price.currency,
        availability: v.availability,
      });
    }
  }
  cache = out;
  return out;
}

export function offerBySku(sku: string): SkuOffer | undefined {
  return offers().find((o) => o.sku === sku);
}

export function resetOfferCache(): void {
  cache = null;
}
