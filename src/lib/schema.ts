import { z } from 'zod';

/**
 * Compound data schema. Plain Zod (no astro:content imports) so the same schema
 * runs inside Astro's content layer and in scripts/check-data.ts.
 * Every object is strict: unknown keys are errors.
 */
export const citation = z.strictObject({
  source: z.enum(['uniprot', 'pubchem', 'drugbank', 'fda-label', 'pdb', 'doi', 'pmid', 'other']),
  id: z.string(),
  url: z.url({ protocol: /^https$/ }),
  note: z.string().optional(),
});

export const modification = z.strictObject({
  /** Residue number in the compound's own numbering (see `numbering`); null = whole molecule / terminus. */
  position: z.number().int().nullable(),
  type: z.enum(['substitution', 'lipidation', 'amidation', 'cyclization', 'metal-complex', 'other']),
  description: z.string(),
  /** Change in elemental composition not already captured by `sequence`, e.g. "C35H61N3O12". */
  formulaDelta: z.string().regex(/^([A-Z][a-z]?-?\d*)+$/).optional(),
  /** The residue's side-chain ionizable group is consumed (e.g. acylated Lys ε-amine). */
  blocksSideChain: z.boolean().default(false),
  /** For substitutions: the residue in the parent at this position. */
  from: z.string().optional(),
  citation,
});

export const structure = z.discriminatedUnion('source', [
  z.strictObject({
    source: z.literal('pdb'),
    id: z.string().regex(/^[0-9][A-Za-z0-9]{3}$/),
    /** Chain(s) holding this compound within the entry; others are drawn faded. */
    chain: z.string().optional(),
    method: z.string(),
    /** How the deposited molecule differs from this compound, if at all. */
    note: z.string().optional(),
    citation,
  }),
  z.strictObject({
    source: z.literal('predicted'),
    file: z.string(),
    model: z.string(),
    confidence: z.string(),
    note: z.string().optional(),
    citation,
  }),
  z.strictObject({ source: z.literal('none'), note: z.string().optional() }),
]);

export const citedMass = z.strictObject({
  kind: z.enum(['average', 'monoisotopic']),
  value: z.number().positive(),
  citation,
});

export const compoundSchema = z.strictObject({
  name: z.string(),
  aliases: z.array(z.string()).default([]),
  class: z.string(),
  /** One-letter codes; non-standard residues in brackets, e.g. "H[Aib]EG". */
  sequence: z.string().regex(/^([ACDEFGHIKLMNPQRSTVWY]|\[[A-Za-z0-9]+\])+$/),
  sequenceCitation: citation,
  /** Residue number of the first residue (e.g. 7 for GLP-1(7-37)). */
  numbering: z.strictObject({ start: z.number().int(), citation: citation.optional() }).default({ start: 1 }),
  modifications: z.array(modification).default([]),
  /** Slug of the native peptide this derives from. Existence is checked by scripts/check-data.ts. */
  parent: z.string().nullable().default(null),
  structure,
  helix: z.strictObject({ relevant: z.boolean(), note: z.string(), citation: citation.optional() }),
  formula: z.strictObject({ value: z.string(), citation }).optional(),
  citedMasses: z.array(citedMass).default([]),
  references: z.array(citation).min(1),
  summary: z.string(),
  todos: z.array(z.string()).default([]),
});

export type Compound = z.infer<typeof compoundSchema>;
export type Citation = z.infer<typeof citation>;
