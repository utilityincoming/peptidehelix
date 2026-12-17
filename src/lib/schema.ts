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
  /**
   * Residue number in the compound's own numbering (see `numbering`); null = whole molecule / terminus.
   * Deletions use the parent's numbering (the residue no longer exists here).
   */
  position: z.number().int().nullable(),
  type: z.enum(['substitution', 'deletion', 'extension', 'lipidation', 'amidation', 'cyclization', 'metal-complex', 'other']),
  description: z.string(),
  /** Stereochemical display label when the mass model uses the parent residue. */
  residueLabel: z.string().optional(),
  /** Change in elemental composition not already captured by `sequence`, e.g. "C35H61N3O12". */
  formulaDelta: z.string().regex(/^([A-Z][a-z]?-?\d*)+$/).optional(),
  /** The residue's side-chain ionizable group is consumed (e.g. acylated Lys ε-amine). */
  blocksSideChain: z.boolean().default(false),
  /** The free N-terminal alpha-amine is consumed (e.g. N-terminal acylation). */
  blocksNTerm: z.boolean().default(false),
  /** For substitutions: the residue in the parent at this position. For deletions: the residue removed. */
  from: z.string().optional(),
  /** For extensions: the residues added (one-letter / bracketed tokens), starting at `position`. */
  residues: z.string().regex(/^([ACDEFGHIKLMNPQRSTVWY]|\[[A-Za-z0-9]+\])+$/).optional(),
  citation,
});

export const structure = z.discriminatedUnion('source', [
  z.strictObject({
    source: z.literal('pdb'),
    id: z.string().regex(/^[0-9][A-Za-z0-9]{3}$/),
    /** Chain(s) holding this compound within the entry; others are drawn faded. */
    chain: z.string().optional(),
    /** PDB residue number minus plate number. */
    numberOffset: z.number().int().optional(),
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
  z.strictObject({ source: z.literal('none'), sequenceOnly: z.boolean().optional(), note: z.string().optional() }),
]);

export const citedMass = z.strictObject({
  kind: z.enum(['average', 'monoisotopic']),
  value: z.number().positive(),
  citation,
});

// commerce:start
const money = z.strictObject({ amount: z.number().positive(), currency: z.string().regex(/^[A-Z]{3}$/) });
const stock = z.enum(['in_stock', 'out_of_stock', 'preorder']);
/** Facts about the material sold. Rendered only by CommercePanel and Product JSON-LD offers. */
export const commerce = z.strictObject({
  sku: z.string().regex(/^[A-Z0-9-]+$/),
  market: z.literal('research_use_only'),
  price: money,
  size: z.string(),
  availability: stock,
  variants: z.array(z.strictObject({
    sku: z.string().regex(/^[A-Z0-9-]+$/),
    label: z.string(),
    price: money,
    availability: stock,
  })).min(1),
  lot: z.string().optional(),
  purity: z.strictObject({ percent: z.number().min(0).max(100), method: z.string() }).optional(),
  testLab: z.string().optional(),
  coaUrl: z.url({ protocol: /^https$/ }).optional(),
  regulatory: z.strictObject({
    approved_product: z.enum(['fda', 'none']),
    presentation: z.literal('research_use_only'),
    brand_names: z.array(z.string()),
    /** One cited sentence. */
    approval_note: z.string().min(20),
  }),
});
// commerce:end

export const compoundSchema = z.strictObject({
  name: z.string(),
  receptorProfile: z.strictObject({ targets: z.array(z.string()).min(1), summary: z.string(), citation }).optional(),
  halfLife: z.strictObject({ summary: z.string(), citation }).optional(),
  /** Endogenous human peptide, including its native terminal chemistry. */
  nativeHormone: z.boolean().optional(),
  aliases: z.array(z.string()).default([]),
  class: z.string(),
  /** One-letter codes; non-standard residues in brackets, e.g. "H[Aib]EG". */
  sequence: z.string().regex(/^([ACDEFGHIKLMNPQRSTVWY]|\[[A-Za-z0-9]+\])+$/),
  sequenceCitation: citation,
  /** Residue number of the first residue (e.g. 7 for GLP-1(7-37)). */
  numbering: z.strictObject({ start: z.number().int(), citation: citation.optional() }).default({ start: 1 }),
  modifications: z.array(modification).default([]),
  /**
   * True chemical lineage: the parent's sequence plus this compound's cited sequence-changing
   * modifications (substitution, deletion, extension) must equal this sequence exactly.
   */
  derivedFrom: z.strictObject({ slug: z.string(), citation }).nullable().default(null),
  /** Aligned against but not derived from (another species, another hormone backbone, same receptor). */
  comparedTo: z.array(z.strictObject({ slug: z.string(), reason: z.string(), citation })).default([]),
  /** Family page this compound appears on (slug in src/content/families). */
  family: z.string().nullable().default(null),
  /** Editorial plate index (no citation: it is a catalogue number, not chemistry). Locked in plates.lock.json. */
  plate: z.number().int().min(1).max(999).optional(),
  structure,
  helix: z.strictObject({ relevant: z.boolean(), note: z.string(), citation: citation.optional() }),
  formula: z.strictObject({ value: z.string(), citation }).optional(),
  citedMasses: z.array(citedMass).default([]),
  references: z.array(citation).min(1),
  summary: z.string(),
  todos: z.array(z.string()).default([]),
  commerce: commerce.optional(),
});

export type Compound = z.infer<typeof compoundSchema>;
export type Citation = z.infer<typeof citation>;

export const familySchema = z.strictObject({
  title: z.string(),
  description: z.string(),
  /** Conventional numbering used to align the family, if one exists. */
  numbering: z.strictObject({ label: z.string(), reference: z.string(), citation }).optional(),
  /** Compounds deliberately not covered yet, with the reason shown on the page. */
  excluded: z.array(z.strictObject({ name: z.string(), reason: z.string() })).default([]),
});
export type Family = z.infer<typeof familySchema>;
