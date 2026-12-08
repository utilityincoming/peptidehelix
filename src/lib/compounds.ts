import { getCollection, type CollectionEntry } from 'astro:content';

export type CompoundEntry = CollectionEntry<'compounds'>;
export type FamilyEntry = CollectionEntry<'families'>;

export async function allCompounds(): Promise<CompoundEntry[]> {
  return (await getCollection('compounds')).sort((a, b) => a.data.name.localeCompare(b.data.name));
}

export async function allFamilies(): Promise<FamilyEntry[]> {
  return (await getCollection('families')).sort((a, b) => a.data.title.localeCompare(b.data.title));
}

/** Compounds derived directly from `slug`. */
export function derivedChildren(all: CompoundEntry[], slug: string): CompoundEntry[] {
  return all.filter((c) => c.data.derivedFrom?.slug === slug);
}

/** Depth in the derivedFrom forest (0 = not derived from anything). */
export function derivationDepth(all: CompoundEntry[], slug: string): number {
  const c = all.find((x) => x.id === slug);
  const p = c?.data.derivedFrom?.slug;
  return p ? 1 + derivationDepth(all, p) : 0;
}

/**
 * Members of a family ordered for display: each root (no derivedFrom inside the family)
 * followed depth-first by its derived compounds.
 */
export function familyMembers(all: CompoundEntry[], family: string): CompoundEntry[] {
  const members = all.filter((c) => c.data.family === family);
  const inFamily = new Set(members.map((m) => m.id));
  const out: CompoundEntry[] = [];
  const walk = (c: CompoundEntry) => {
    out.push(c);
    for (const ch of derivedChildren(members, c.id)) walk(ch);
  };
  const roots = members.filter((m) => !m.data.derivedFrom || !inFamily.has(m.data.derivedFrom.slug));
  // Native/reference roots (no comparedTo of their own) first, then the rest, each by name.
  const rank = (c: CompoundEntry) => (c.data.comparedTo.length > 0 ? 1 : 0);
  roots.sort((a, b) => rank(a) - rank(b) || a.data.name.localeCompare(b.data.name));
  for (const r of roots) walk(r);
  return out;
}

export { structureLabel } from './compound';
