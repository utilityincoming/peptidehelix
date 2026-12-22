import type { Compound } from '../schema';
import { CLASS_INFO, displayCode, residueClass, type ResidueClass } from './residue-class';

export interface ViewerResidue { number: number; label: string; cls: ResidueClass; modified: boolean; note: string }

export const BLOCK = 10;

/** Residues in blocks of ten, each with the text the viewer reads out. */
export function sequenceBlocks(tokens: string[], numbers: number[], modifications: Compound['modifications']): ViewerResidue[][] {
  const residues = tokens.map((token, i): ViewerResidue => {
    // A deletion's position is the parent's residue, which is not in this sequence.
    const mods = modifications.filter((m) => m.position === numbers[i] && m.type !== 'deletion');
    const label = mods.find((m) => m.residueLabel)?.residueLabel ?? displayCode(token);
    const cls = label === displayCode(token) ? residueClass(token) : 'nonstandard';
    return {
      number: numbers[i], label, cls, modified: mods.length > 0,
      note: [`Residue ${numbers[i]}`, label, CLASS_INFO[cls].label, ...mods.map((m) => m.description)].join(' · '),
    };
  });
  return Array.from({ length: Math.ceil(residues.length / BLOCK) }, (_, i) => residues.slice(i * BLOCK, (i + 1) * BLOCK));
}
