import { compoundSchema, familySchema, type Compound } from './schema';
import { checkDerivation } from './lineage';
import { derive } from './compound';
import { formatFormula, parseFormula } from './chem/elements';
import { citationErrors, collectCitations } from './citations';
import { CLAIM_LABELS, claimsOf } from './coverage';
import { proseErrors } from './prose';

/** The only records that may carry a commerce surface. Neither does at present. */
export const SOLD_SLUGS = ['bpc-157', 'ghk-cu'] as const;

export interface Issue { slug: string; message: string }
export interface IntegrityReport { errors: Issue[]; warnings: Issue[]; compounds: { slug: string; data: Compound }[] }

/** Relative tolerance between computed and cited masses before warning (0.05%). */
export const MASS_WARN_FRACTION = 0.0005;

/** Family labels must not end in "peptide(s)", "family" or "analogs". */
const REDUNDANT_SUFFIX = /\b(peptides?|family|analogs?)\s*$/i;

/**
 * Validate the whole dataset. Errors fail the build; warnings are printed.
 * Schema (strict Zod) catches missing citations, unknown keys, and PDB entries without an ID.
 * This adds cross-record and computed checks.
 */
export function checkDataset(raw: { slug: string; data: unknown }[], rawFamilies: { slug: string; data: unknown }[] = []): IntegrityReport {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const compounds: { slug: string; data: Compound }[] = [];

  for (const { slug, data } of raw) {
    const r = compoundSchema.safeParse(data);
    if (!r.success) {
      for (const i of r.error.issues) errors.push({ slug, message: `schema: ${i.path.join('.') || '(root)'}: ${i.message}` });
    } else compounds.push({ slug, data: r.data });
  }
  const bySlug = new Map(compounds.map((c) => [c.slug, c.data]));
  const familySlugs = new Set<string>();
  const familyTitles = new Map<string, string>();
  const checkCitations = (slug: string, record: unknown) => {
    for (const { path, citation } of collectCitations(record)) {
      for (const e of citationErrors(citation)) errors.push({ slug, message: `${path}: ${e}` });
    }
  };
  for (const { slug, data } of rawFamilies) {
    const r = familySchema.safeParse(data);
    if (!r.success) for (const i of r.error.issues) errors.push({ slug: `family:${slug}`, message: `schema: ${i.path.join('.') || '(root)'}: ${i.message}` });
    else {
      familySlugs.add(slug);
      checkCitations(`family:${slug}`, r.data);
      // Every page already says these are peptides: "GHRH", not "GHRH peptides".
      if (REDUNDANT_SUFFIX.test(r.data.title)) errors.push({ slug: `family:${slug}`, message: `title "${r.data.title}" has a redundant suffix; use the family label alone` });
      const key = r.data.title.toLowerCase();
      if (familyTitles.has(key)) errors.push({ slug: `family:${slug}`, message: `title "${r.data.title}" is already used by ${familyTitles.get(key)}` });
      familyTitles.set(key, slug);
    }
  }

  // derivedFrom must form a forest (nothing circular).
  for (const { slug } of compounds) {
    const seen = new Set<string>([slug]);
    let cur = bySlug.get(slug)?.derivedFrom?.slug;
    while (cur) {
      if (seen.has(cur)) { errors.push({ slug, message: `circular derivedFrom chain: ${[...seen, cur].join(' → ')}` }); break; }
      seen.add(cur);
      cur = bySlug.get(cur)?.derivedFrom?.slug;
    }
  }

  for (const { slug, data: c } of compounds) {
    const err = (message: string) => errors.push({ slug, message });
    checkCitations(slug, c);
    const sequence = c.sequenceCitation;
    if (!sequence.note?.trim()) err('sequenceCitation.note: describe the sequence read from the source');
    if (sequence.source === 'other' && !/^ChEMBL CHEMBL\d+$/.test(sequence.id)) {
      err('sequenceCitation: unrecognized source, use a supported identifier or a ChEMBL accession');
    }
    if (c.structure.source === 'pdb' && c.structure.citation.source === 'pdb' &&
        c.structure.citation.id.toUpperCase() !== c.structure.id.toUpperCase()) {
      err('structure.citation: PDB accession differs from the model');
    }
    for (const claim of claimsOf(c)) if (!claim.citation) err(`uncited claim: ${CLAIM_LABELS[claim.kind].toLowerCase()} has no citation`);
    let d;
    try { d = derive(c); } catch (e) { err(`sequence: ${(e as Error).message}`); continue; }

    const df = c.derivedFrom;
    if (df) {
      if (df.slug === slug) err('derivedFrom refers to itself');
      else if (!bySlug.has(df.slug)) err(`derivedFrom "${df.slug}" does not exist`);
      else for (const e of checkDerivation(bySlug.get(df.slug)!, c)) err(`derivedFrom ${df.slug}: ${e}`);
    } else if (c.modifications.some((m) => ['substitution', 'deletion', 'extension'].includes(m.type))) {
      err('substitution/deletion/extension modifications need a derivedFrom parent');
    }
    const cmp = new Set<string>();
    for (const r of c.comparedTo) {
      if (r.slug === slug) err('comparedTo refers to itself');
      else if (!bySlug.has(r.slug)) err(`comparedTo "${r.slug}" does not exist`);
      if (cmp.has(r.slug)) err(`comparedTo "${r.slug}" listed twice`);
      if (df && r.slug === df.slug) err(`"${r.slug}" is both derivedFrom and comparedTo`);
      cmp.add(r.slug);
    }
    for (const e of proseErrors(c, (s) => bySlug.has(s))) err(e);
    if (c.family !== null && !familySlugs.has(c.family)) err(`family "${c.family}" does not exist`);

    const first = c.numbering.start;
    const last = first + d.tokens.length - 1;
    c.modifications.forEach((m, i) => {
      if (m.position === null || m.type === 'deletion' || m.type === 'extension') return;
      if (m.position < first || m.position > last) {
        err(`modifications[${i}]: position ${m.position} is outside ${first}-${last}`);
        return;
      }
    });

    if (c.formula) {
      const cited = formatFormula(parseFormula(c.formula.value));
      if (cited !== d.formulaString) err(`formula: computed ${d.formulaString} but cited ${cited}`);
    }
    for (const m of c.citedMasses) {
      const computed = m.kind === 'average' ? d.average : d.monoisotopic;
      const frac = Math.abs(computed - m.value) / m.value;
      if (frac > MASS_WARN_FRACTION) {
        warnings.push({ slug, message: `${m.kind} mass: computed ${computed.toFixed(4)} vs cited ${m.value} (${(frac * 100).toFixed(3)}% > 0.05%)` });
      }
    }
  }
  const sold = new Set<string>(SOLD_SLUGS);
  for (const { slug, data: c } of compounds) {
    if (!sold.has(slug) && c.commerce) errors.push({ slug, message: 'commerce is limited to bpc-157 and ghk-cu' });
  }
  return { errors, warnings, compounds };
}
