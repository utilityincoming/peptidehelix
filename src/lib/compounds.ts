import { getCollection, type CollectionEntry } from 'astro:content';

export type CompoundEntry = CollectionEntry<'compounds'>;

export async function allCompounds(): Promise<CompoundEntry[]> {
  return (await getCollection('compounds')).sort((a, b) => a.data.name.localeCompare(b.data.name));
}

/** Descendants of a slug, depth-first, via `parent`. */
export function childrenOf(all: CompoundEntry[], slug: string): CompoundEntry[] {
  return all.filter((c) => c.data.parent === slug);
}

export function lineage(all: CompoundEntry[], slug: string): CompoundEntry[] {
  const out: CompoundEntry[] = [];
  const walk = (s: string) => {
    for (const c of childrenOf(all, s)) { out.push(c); walk(c.id); }
  };
  const root = all.find((c) => c.id === slug);
  if (root) { out.push(root); walk(slug); }
  return out;
}

export { structureLabel } from './compound';
