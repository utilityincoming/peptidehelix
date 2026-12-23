import type { Compound } from './schema';

/** `description` is shown on the page; `metaDescription` is for search results and link previews. */
export const classes = [
  { id: 'amidated', title: 'C-terminally amidated peptides', description: 'Explore peptides with a terminal amide and compare their sequences, masses and charge estimates.',
    metaDescription: 'Peptides recorded with a C-terminal amide, listed as plates. Each links to its cited sequence, the computed mass with the amide, and a charge estimate.' },
  { id: 'lipidated', title: 'Lipidated peptides', description: 'Examine the fatty acid attachments and linkers annotated on each peptide plate.',
    metaDescription: 'Peptides recorded with a fatty acid or acyl group, listed as plates. Each record cites the attachment position, the linker and the change in formula.' },
  { id: 'noncanonical', title: 'Non-canonical peptides', description: 'Find peptides containing bracketed residue codes or annotated stereochemical changes.',
    metaDescription: 'Peptides whose cited sequence holds a bracketed residue code such as Aib, or a recorded stereochemical change, listed as plates with their sources.' },
  { id: 'native', title: 'Native human peptides', description: 'Browse human peptide products by precursor, sequence length and annotated terminal chemistry.',
    metaDescription: 'Human peptides recorded in their native form, listed as plates. Each record cites the precursor, sequence length and terminal chemistry it is based on.' },
] as const;

export function classIds(c: Compound): string[] {
  const ids = [];
  if (c.modifications.some(m => m.type === 'amidation')) ids.push('amidated');
  if (c.modifications.some(m => m.type === 'lipidation')) ids.push('lipidated');
  if (c.sequence.includes('[') || c.modifications.some(m => m.residueLabel)) ids.push('noncanonical');
  if (c.nativeHormone) ids.push('native');
  return ids;
}
