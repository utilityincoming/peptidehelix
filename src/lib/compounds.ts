import { getCollection, type CollectionEntry } from 'astro:content';

export type CompoundEntry = CollectionEntry<'compounds'>;
export type FamilyEntry = CollectionEntry<'families'>;

export async function allCompounds(): Promise<CompoundEntry[]> {
  return (await getCollection('compounds')).sort((a, b) => a.data.name.localeCompare(b.data.name));
}

export async function allFamilies(): Promise<FamilyEntry[]> {
  return (await getCollection('families')).sort((a, b) => a.data.title.localeCompare(b.data.title));
}

export { derivedChildren, derivationDepth, familyMembers } from './family-order';
export { structureLabel } from './compound';
