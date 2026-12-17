import type { Compound } from './schema';

export const classes = [
  { id: 'amidated', title: 'C-terminally amidated peptides', description: 'Explore peptides with a terminal amide and compare their sequences, masses and charge estimates.' },
  { id: 'lipidated', title: 'Lipidated peptides', description: 'Examine the fatty acid attachments and linkers annotated on each peptide plate.' },
  { id: 'noncanonical', title: 'Non-canonical peptides', description: 'Find peptides containing bracketed residue codes or annotated stereochemical changes.' },
  { id: 'native', title: 'Native human peptides', description: 'Browse human peptide products by precursor, sequence length and annotated terminal chemistry.' },
  { id: 'research-use-only', title: 'Research-use-only material', description: 'Catalog records for laboratory material, with size and stock status.' },
] as const;

export function classIds(c: Compound): string[] {
  const ids = [];
  if (c.modifications.some(m => m.type === 'amidation')) ids.push('amidated');
  if (c.modifications.some(m => m.type === 'lipidation')) ids.push('lipidated');
  if (c.sequence.includes('[') || c.modifications.some(m => m.residueLabel)) ids.push('noncanonical');
  if (c.nativeHormone) ids.push('native');
  if (c.commerce?.market === 'research_use_only') ids.push('research-use-only');
  return ids;
}
