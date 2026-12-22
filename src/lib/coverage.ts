import { collectCitations } from './citations';
import type { Citation, Compound, Family } from './schema';

/**
 * Citation coverage, counted from the records. A claim is a value a record states that must have a
 * source. checkDataset() fails the build on any claim without one, so `uncited` is 0 in every
 * published build, but it is always counted here and never written as a literal.
 */
export const CLAIM_LABELS = {
  sequence: 'Sequence',
  numbering: 'Residue numbering',
  modification: 'Modification',
  structure: 'Structure',
  helix: 'Helical region',
  formula: 'Molecular formula',
  mass: 'Reported mass',
  lineage: 'Derived from',
  comparison: 'Compared with',
  receptor: 'Receptor target',
  halfLife: 'Half-life',
} as const;
export type ClaimKind = keyof typeof CLAIM_LABELS;

export interface Claim { kind: ClaimKind; citation: Citation | undefined }

export function claimsOf(c: Compound): Claim[] {
  const s = c.structure;
  return [
    { kind: 'sequence', citation: c.sequenceCitation },
    // Numbering from 1 is a convention, not a claim; any other start needs a source.
    ...(c.numbering.start !== 1 || c.numbering.citation ? [{ kind: 'numbering' as const, citation: c.numbering.citation }] : []),
    ...(c.derivedFrom ? [{ kind: 'lineage' as const, citation: c.derivedFrom.citation }] : []),
    ...c.modifications.map((m) => ({ kind: 'modification' as const, citation: m.citation })),
    ...(c.formula ? [{ kind: 'formula' as const, citation: c.formula.citation }] : []),
    ...c.citedMasses.map((m) => ({ kind: 'mass' as const, citation: m.citation })),
    ...(c.receptorProfile ? [{ kind: 'receptor' as const, citation: c.receptorProfile.citation }] : []),
    ...(c.halfLife ? [{ kind: 'halfLife' as const, citation: c.halfLife.citation }] : []),
    ...(s.source !== 'none' ? [{ kind: 'structure' as const, citation: s.citation }] : []),
    ...(c.helix.relevant || c.helix.citation ? [{ kind: 'helix' as const, citation: c.helix.citation }] : []),
    ...c.comparedTo.map((r) => ({ kind: 'comparison' as const, citation: r.citation })),
  ];
}

export interface Tally { claims: number; cited: number }
export const tally = (claims: Claim[]): Tally => ({ claims: claims.length, cited: claims.filter((c) => c.citation).length });

export interface Coverage extends Tally {
  compounds: number;
  families: number;
  uncited: number;
  /** Every citation in the compound and family records, including reference lists. */
  citations: number;
  /** Distinct source URLs behind those citations. */
  sources: number;
  byKind: ({ kind: ClaimKind; label: string } & Tally)[];
}

export function coverageOf(compounds: Compound[], families: Family[]): Coverage {
  const claims = compounds.flatMap(claimsOf);
  const all = [...compounds, ...families].flatMap((r) => collectCitations(r));
  const total = tally(claims);
  return {
    compounds: compounds.length,
    families: families.length,
    ...total,
    uncited: total.claims - total.cited,
    citations: all.length,
    sources: new Set(all.map((x) => x.citation.url)).size,
    byKind: (Object.keys(CLAIM_LABELS) as ClaimKind[])
      .map((kind) => ({ kind, label: CLAIM_LABELS[kind], ...tally(claims.filter((c) => c.kind === kind)) }))
      .filter((k) => k.claims > 0),
  };
}
