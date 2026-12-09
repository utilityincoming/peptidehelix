import type { CompoundEntry } from './compounds';
import type { Citation } from './schema';

/**
 * A pair of compounds the data already relates, with its citation:
 *  - derived: `b` is derived from `a` (b.derivedFrom), aligned by shared residue numbering
 *  - compared: `b` lists `a` in comparedTo, aligned pairwise
 * `a` is always the reference row. Only cited relations make a comparison page; no pair is invented.
 */
export interface Comparison {
  slug: string;
  a: CompoundEntry;
  b: CompoundEntry;
  kind: 'derived' | 'compared';
  citation: Citation;
  /** The cited reason, for compared pairs. */
  reason?: string;
}

export const comparisonPath = (slug: string) => `/compare/${slug}`;

export function comparisons(all: CompoundEntry[]): Comparison[] {
  const byId = new Map(all.map((c) => [c.id, c]));
  const out: Comparison[] = [];
  const seen = new Set<string>();
  const add = (x: Omit<Comparison, 'slug'>) => {
    const key = [x.a.id, x.b.id].sort().join('|');
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ ...x, slug: `${x.b.id}-vs-${x.a.id}` });
  };
  for (const b of all) {
    const p = b.data.derivedFrom;
    if (p && byId.has(p.slug)) add({ a: byId.get(p.slug)!, b, kind: 'derived', citation: p.citation });
  }
  for (const b of all) {
    for (const r of b.data.comparedTo) {
      const a = byId.get(r.slug);
      if (a) add({ a, b, kind: 'compared', citation: r.citation, reason: r.reason });
    }
  }
  return out.sort((x, y) => x.slug.localeCompare(y.slug));
}

/** Comparisons that involve a compound, for links from its page. */
export const comparisonsFor = (all: Comparison[], slug: string) => all.filter((c) => c.a.id === slug || c.b.id === slug);
