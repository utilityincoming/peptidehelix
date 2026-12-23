import type { Compound } from '../schema';
import { structureLabel, type Derived } from '../compound';
import { SITE_NAME } from './site';

/** Limits enforced on every built page by scripts/check-meta.ts. */
export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 140;
export const DESCRIPTION_MAX = 160;

/** Length in characters as a reader counts them, not UTF-16 units. */
export const chars = (s: string): number => [...s].length;

export const pageTitle = (subject: string): string => `${subject} | ${SITE_NAME}`;

/**
 * A description for a generated page: `lead` followed by the first of `endings` that brings it to
 * the permitted length. Throws when none does, so a new record cannot ship an over-long one.
 */
export function fitDescription(lead: string, endings: readonly string[]): string {
  for (const ending of endings) {
    const text = `${lead} ${ending}`;
    if (chars(text) >= DESCRIPTION_MIN && chars(text) <= DESCRIPTION_MAX) return text;
  }
  throw new Error(`no ending brings this description to ${DESCRIPTION_MIN}–${DESCRIPTION_MAX} characters: "${lead}" (${chars(lead)})`);
}

/** Description of the molecule in JSON-LD, built from data. No claims about effects. */
export function moleculeDescription(c: Compound, d: Derived): string {
  const mods = c.modifications.length ? `, ${c.modifications.length} modification${c.modifications.length > 1 ? 's' : ''}` : '';
  return `${c.name}. ${c.class}: ${d.tokens.length}-residue sequence${mods}, ${d.formulaString}, average mass ${d.average.toFixed(1)} Da. Structure: ${structureLabel(c.structure)}.`;
}
