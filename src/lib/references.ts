import { CLAIM_LABELS, claimsOf } from './coverage';
import type { Citation, Compound } from './schema';

export interface NumberedReference {
  n: number;
  citation: Citation;
  /** What the record cites this source for, e.g. ["Sequence", "Molecular formula"]. */
  usedFor: string[];
  /**
   * What was read from the source, from the citation notes. Notes on comparisons and pharmacology are
   * left out: the page already states those values, and the quotes can name a route or a schedule.
   */
  notes: string[];
}

/**
 * One numbered list per record: sources in the order the record first uses them, then any general
 * references. Citations to the same URL share a number.
 */
export function numberReferences(c: Compound): { list: NumberedReference[]; numberOf: (citation: Citation) => number } {
  const byUrl = new Map<string, NumberedReference>();
  const add = (citation: Citation, use?: string, showNote = true) => {
    let ref = byUrl.get(citation.url);
    if (!ref) byUrl.set(citation.url, ref = { n: byUrl.size + 1, citation, usedFor: [], notes: [] });
    if (use && !ref.usedFor.includes(use)) ref.usedFor.push(use);
    if (showNote && citation.note && !ref.notes.includes(citation.note)) ref.notes.push(citation.note);
  };
  for (const claim of claimsOf(c)) if (claim.citation) add(claim.citation, CLAIM_LABELS[claim.kind], !['comparison', 'receptor', 'halfLife'].includes(claim.kind));
  for (const r of c.references) add(r);
  return {
    list: [...byUrl.values()],
    numberOf(citation) {
      const ref = byUrl.get(citation.url);
      if (!ref) throw new Error(`citation ${citation.source} ${citation.id} is not in the reference list`);
      return ref.n;
    },
  };
}
