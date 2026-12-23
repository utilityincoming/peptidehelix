import { structureLabel } from '../structure';
import type { Compound } from '../schema';
import { tokenize } from '../chem/parse';

/** Served path of a compound's card thumbnail (scripts/backbone-svg.ts, renderer v2). */
export const thumbnailPath = (slug: string): string => `/backbones/${slug}.svg`;

/** Served path of the larger `plate` drawing (hero, OG, compound page; 2× detail). */
export const platePath = (slug: string): string => `/backbones/${slug}-plate.svg`;

/**
 * Alt text for the thumbnail and plate drawings. A projection is marked as such; the
 * fallback names the structure state.
 */
export function thumbnailAlt(c: Compound): string {
  const s = c.structure;
  if (s.source === 'pdb') {
    return `2D projection of the Cα trace from PDB ${s.id}${s.chain ? ` chain ${s.chain}` : ''}, rotated about the long axis`;
  }
  return `Sequence of ${tokenize(c.sequence).length} residues set as a letter ribbon; ${structureLabel(s)}`;
}
