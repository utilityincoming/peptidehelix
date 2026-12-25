import { RESIDUES } from './chem/residues';

export type ResidueClass = 'hydrophobic' | 'polar' | 'acidic' | 'basic' | 'structural' | 'nonstandard';

const groups: Record<ResidueClass, string[]> = {
  hydrophobic: [...'AVILMFWY'],
  polar: [...'STNQ'],
  acidic: [...'DE'],
  basic: [...'KRH'],
  structural: [...'GPC'],
  nonstandard: ['Aib', 'aMeL', 'Nle', ...'BZJXUO'],
};

const extraNames = new Map([
  ['B', 'Aspartic acid or asparagine'],
  ['Z', 'Glutamic acid or glutamine'],
  ['J', 'Leucine or isoleucine'],
  ['X', 'Unknown amino acid'],
  ['U', 'Selenocysteine'],
  ['O', 'Pyrrolysine'],
]);

const classes = new Map<string, ResidueClass>();
for (const group of Object.keys(groups) as ResidueClass[]) {
  for (const code of groups[group]) classes.set(code, group);
}

export function classify(letter: string): ResidueClass {
  if (/^D-.+/.test(letter)) return 'nonstandard';
  const group = classes.get(letter);
  if (!group) throw new Error(`Unmapped residue: ${letter}`);
  return group;
}

export function fullName(letter: string): string {
  classify(letter);
  if (letter.startsWith('D-')) {
    const base = letter.slice(2);
    const match = Object.values(RESIDUES).find(r => r.three === base || r.code === base);
    return match ? `D-${match.name.toLowerCase()}` : letter;
  }
  return extraNames.get(letter) ?? (RESIDUES[letter] ?? RESIDUES[`[${letter}]`]).name;
}
