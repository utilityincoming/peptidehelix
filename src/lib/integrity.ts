import { compoundSchema, familySchema, type Compound } from './schema';
import { checkDerivation } from './lineage';
import { derive } from './compound';
import { formatFormula, parseFormula } from './chem/elements';

export interface Issue { slug: string; message: string }
export interface IntegrityReport { errors: Issue[]; warnings: Issue[]; compounds: { slug: string; data: Compound }[] }

/** Relative tolerance between computed and cited masses before warning (0.05%). */
export const MASS_WARN_FRACTION = 0.0005;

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
  for (const { slug, data } of rawFamilies) {
    const r = familySchema.safeParse(data);
    if (!r.success) for (const i of r.error.issues) errors.push({ slug: `family:${slug}`, message: `schema: ${i.path.join('.') || '(root)'}: ${i.message}` });
    else familySlugs.add(slug);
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
    if (c.family !== null && !familySlugs.has(c.family)) err(`family "${c.family}" does not exist`);
    // commerce:start
    if (c.commerce) {
      const skus = c.commerce.variants.map((v) => v.sku);
      if (new Set(skus).size !== skus.length) err('duplicate commerce variant sku');
      const head = c.commerce.variants.find((v) => v.sku === c.commerce!.sku);
      if (!head) err('commerce.sku is not one of the variants');
      else if (head.price.amount !== c.commerce.price.amount || head.availability !== c.commerce.availability) {
        err('commerce price and availability must match the default variant');
      }
      if (c.commerce.regulatory.approved_product === 'fda' && c.commerce.regulatory.brand_names.length === 0) {
        err('regulatory.brand_names is required when approved_product is fda');
      }
    }
    // commerce:end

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
  const seenSku = new Map<string, string>();
  for (const { slug, data: c } of compounds) {
    for (const v of c.commerce?.variants ?? []) {
      const prev = seenSku.get(v.sku);
      if (prev) errors.push({ slug, message: `sku ${v.sku} also used by ${prev}` });
      else seenSku.set(v.sku, slug);
    }
  }
  return { errors, warnings, compounds };
}
