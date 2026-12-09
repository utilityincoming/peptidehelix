import type { Compound } from '../schema';
import { structureLabel, type Derived } from '../compound';

export function compoundTitle(c: Compound): string {
  return `${c.name}: structure, sequence and properties`;
}

/** Plain factual description built from data. No claims about effects. */
export function compoundDescription(c: Compound, d: Derived): string {
  const mods = c.modifications.length ? `, ${c.modifications.length} modification${c.modifications.length > 1 ? 's' : ''}` : '';
  return `${c.name}. ${c.class}: ${d.tokens.length}-residue sequence${mods}, ${d.formulaString}, average mass ${d.average.toFixed(1)} Da. Structure: ${structureLabel(c.structure)}.`;
}
