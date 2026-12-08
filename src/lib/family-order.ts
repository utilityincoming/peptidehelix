import type { Compound } from './schema';

/** Anything with a slug and compound data: an Astro collection entry or a raw YAML record. */
export interface Entry { id: string; data: Pick<Compound, 'name' | 'family' | 'derivedFrom' | 'comparedTo'> }

/** Compounds derived directly from `slug`. */
export function derivedChildren<T extends Entry>(all: T[], slug: string): T[] {
  return all.filter((c) => c.data.derivedFrom?.slug === slug);
}

/** Depth in the derivedFrom forest (0 = not derived from anything). */
export function derivationDepth<T extends Entry>(all: T[], slug: string): number {
  const c = all.find((x) => x.id === slug);
  const p = c?.data.derivedFrom?.slug;
  return p ? 1 + derivationDepth(all, p) : 0;
}

/**
 * Members of a family ordered for display: each root (no derivedFrom inside the family)
 * followed depth-first by its derived compounds.
 */
export function familyMembers<T extends Entry>(all: T[], family: string): T[] {
  const members = all.filter((c) => c.data.family === family);
  const inFamily = new Set(members.map((m) => m.id));
  const out: T[] = [];
  const walk = (c: T) => {
    out.push(c);
    for (const ch of derivedChildren(members, c.id)) walk(ch);
  };
  const roots = members.filter((m) => !m.data.derivedFrom || !inFamily.has(m.data.derivedFrom.slug));
  // Native/reference roots (no comparedTo of their own) first, then the rest, each by name.
  const rank = (c: T) => (c.data.comparedTo.length > 0 ? 1 : 0);
  roots.sort((a, b) => rank(a) - rank(b) || a.data.name.localeCompare(b.data.name));
  for (const r of roots) walk(r);
  return out;
}

