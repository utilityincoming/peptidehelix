import { compoundSchema, type Compound } from './schema';
import { derive, indexOfPosition } from './compound';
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
export function checkDataset(raw: { slug: string; data: unknown }[]): IntegrityReport {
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

  for (const { slug, data: c } of compounds) {
    const err = (message: string) => errors.push({ slug, message });
    let d;
    try { d = derive(c); } catch (e) { err(`sequence: ${(e as Error).message}`); continue; }

    if (c.parent !== null) {
      if (!bySlug.has(c.parent)) err(`parent "${c.parent}" does not exist`);
      else if (c.parent === slug) err('parent refers to itself');
    }

    const first = c.numbering.start;
    const last = first + d.tokens.length - 1;
    c.modifications.forEach((m, i) => {
      if (m.position === null) return;
      if (m.position < first || m.position > last) {
        err(`modifications[${i}]: position ${m.position} is outside ${first}-${last}`);
        return;
      }
      if (m.type === 'substitution' && m.from && c.parent && bySlug.has(c.parent)) {
        const p = bySlug.get(c.parent)!;
        const pd = derive(p);
        const pi = indexOfPosition(p, m.position);
        if (pd.tokens[pi] !== m.from) err(`modifications[${i}]: parent residue at ${m.position} is ${pd.tokens[pi] ?? 'absent'}, not ${m.from}`);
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
  return { errors, warnings, compounds };
}
