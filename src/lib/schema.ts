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
    /** How the PDB molecule differs from this compound, if at all. */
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

const money = z.strictObject({ amount: z.number().positive(), currency: z.literal('USD') });
/** Catalog facts for material this site sells. Required together; a missing certificate fails the build. */
/** A lot fact is a real value or absent. A placeholder such as "not on file" is never a value. */
const lotFact = z.string().trim().min(1)
  .refine((v) => !/^(not on file|unknown|pending|none|tbd|tba|n\/?a|-+)$/i.test(v), 'placeholder text; leave the field out until the value is known');
const LOT_FIELDS = ['coa_url', 'batch_lot', 'purity_pct', 'test_lab', 'tested_on'] as const;

/** An item can be in stock only when its lot is documented, certificate included. */
export const commerceSchema = z.strictObject({
  status: z.enum(['in_stock', 'out_of_stock']),
  variant: z.strictObject({
    sku: z.string().regex(/^[A-Z0-9-]+$/),
    label: z.string().min(1),
    price: money,
  }),
  /** The certificate document itself, not a page that mentions it. */
  coa_url: z.url({ protocol: /^https$/ }).refine((u) => /\.pdf$/i.test(new URL(u).pathname), 'must link the certificate PDF').optional(),
  batch_lot: lotFact.optional(),
  purity_pct: z.string().regex(/^\d{1,3}(\.\d+)?%?$/, 'must be a percentage read from the certificate').optional(),
  test_lab: lotFact.optional(),
  tested_on: z.iso.date().optional(),
}).superRefine((k, ctx) => {
  if (k.status !== 'in_stock') return;
  for (const field of LOT_FIELDS) {
    if (!k[field]) ctx.addIssue({ code: 'custom', path: [field], message: 'required while in_stock' });
  }
});

export const citedMass = z.strictObject({
  kind: z.enum(['average', 'monoisotopic']),
  value: z.number().positive(),
  citation,
});

export const changeList = z.array(z.strictObject({
  date: z.iso.date(),
  note: z.string().trim().min(1).max(120),
})).min(1);

/**
 * Cited paragraphs shown under the summary. The marks they use are described in src/lib/prose.ts,
 * which also checks length, markers and coverage.
 */
export const proseSchema = z.strictObject({
  /** Length of the numbered reference list the markers were written against. */
  references: z.number().int().min(1),
  why: z.string().min(1),
  /** One entry per modified position, in position order; `position: null` for the whole molecule. */
  modifications: z.array(z.strictObject({
    position: z.number().int().nullable(),
    heading: z.string().min(1).max(60),
    text: z.string().min(1),
  })).min(1),
  receptor: z.string().min(1).optional(),
  /** Takes the place of `receptor` on sequence-only records. */
  readInstead: z.string().min(1).optional(),
  status: z.string().min(1),
  disambiguation: z.string().min(1).optional(),
  structureCaveat: z.string().min(1).optional(),
});

export const compoundSchema = z.strictObject({
  factChecked: z.iso.date().optional(),
  lastUpdated: z.iso.date().refine(date => date <= new Date().toISOString().slice(0, 10), 'lastUpdated cannot be in the future'),
  changes: changeList,
  name: z.string(),
  /** The page's complete <title>. Length is checked by scripts/check-meta.ts. */
  title: z.string().min(1),
  /** The page's meta description. States only what the record holds. */
  description: z.string().min(1),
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
  /** What could not be cited or settled. Shown to readers as "Known gaps" on the record and on /methodology. */
  todos: z.array(z.string()).default([]),
  prose: proseSchema,
  commerce: commerceSchema.optional(),
}).refine(c => !c.factChecked || c.lastUpdated >= c.factChecked, {
  path: ['lastUpdated'], message: 'lastUpdated must be on or after factChecked',
});

export type Compound = z.infer<typeof compoundSchema>;
export type Citation = z.infer<typeof citation>;

export const familySchema = z.strictObject({
  title: z.string(),
  description: z.string(),
  /** Meta description of the family page. `description` is the sentence shown on the site. */
  metaDescription: z.string().min(1),
  /** Conventional numbering used to align the family, if one exists. */
  numbering: z.strictObject({ label: z.string(), reference: z.string(), citation }).optional(),
  /** Compounds deliberately not covered yet, with the reason shown on the page. */
  excluded: z.array(z.strictObject({ name: z.string(), reason: z.string() })).default([]),
});
export type Family = z.infer<typeof familySchema>;
