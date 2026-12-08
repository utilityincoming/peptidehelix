import { defineCollection, reference, z } from 'astro:content';
import { glob } from 'astro/loaders';

/** Every factual data point must carry one of these. */
export const citation = z.object({
  source: z.enum(['uniprot', 'pubchem', 'drugbank', 'fda-label', 'pdb', 'doi', 'pmid', 'other']),
  id: z.string(),
  url: z.string().url(),
  note: z.string().optional(),
});

const modification = z.object({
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

const structure = z.discriminatedUnion('source', [
  z.object({
    source: z.literal('pdb'),
    id: z.string().regex(/^[0-9][A-Za-z0-9]{3}$/),
    /** Chain(s) holding this compound within the entry; others are drawn faded. */
    chain: z.string().optional(),
    method: z.string(),
    /** How the deposited molecule differs from this compound, if at all. */
    note: z.string().optional(),
    citation,
  }),
  z.object({
    source: z.literal('predicted'),
    file: z.string(),
    model: z.string(),
    confidence: z.string(),
    note: z.string().optional(),
    citation,
  }),
  z.object({ source: z.literal('none'), note: z.string().optional() }),
]);

const compounds = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/compounds' }),
  schema: z.object({
    name: z.string(),
    aliases: z.array(z.string()).default([]),
    class: z.string(),
    /** One-letter codes; non-standard residues in brackets, e.g. "H[Aib]EG". */
    sequence: z.string().regex(/^([ACDEFGHIKLMNPQRSTVWY]|\[[A-Za-z0-9]+\])+$/),
    sequenceCitation: citation,
    /** Residue number of the first residue (e.g. 7 for GLP-1(7-37)). */
    numbering: z.object({ start: z.number().int(), citation: citation.optional() }).default({ start: 1 }),
    modifications: z.array(modification).default([]),
    parent: reference('compounds').nullable().default(null),
    structure,
    helix: z.object({ relevant: z.boolean(), note: z.string(), citation: citation.optional() }),
    formula: z.object({ value: z.string(), citation }).optional(),
    references: z.array(citation).min(1),
    summary: z.string(),
    todos: z.array(z.string()).default([]),
  }),
});

export const collections = { compounds };
