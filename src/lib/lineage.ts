import type { Compound } from './schema';
import { tokenize } from './chem/parse';

/** A residue with its number in the shared (parent) numbering. */
export interface NumberedToken { n: number; t: string }

export type DeriveResult = { ok: true; tokens: NumberedToken[] } | { ok: false; error: string };

/**
 * Apply a child's sequence-changing modifications to its parent:
 *  - deletion: remove the parent residue at `position` (parent numbering; `from` must match)
 *  - substitution: replace the residue at `position` (`from` must equal the parent residue)
 *  - extension: add `residues` starting at `position`, at the N- or C-terminus
 * Retained residues keep the parent's numbering, so a cited internal deletion leaves a gap in
 * the shared numbering (e.g. des-Pro38). Substitutions are read from the child's sequence at the
 * same shared number. Side-chain modifications are ignored.
 */
export function applyDerivation(parent: Compound, child: Compound): DeriveResult {
  const pt = tokenize(parent.sequence).map((t, i) => ({ n: i + parent.numbering.start, t }));
  let cur: NumberedToken[] = pt.map((x) => ({ ...x }));
  const mods = child.modifications;
  const deleted = new Set<number>();


  for (const m of mods.filter((x) => x.type === 'deletion')) {
    if (m.position === null) return { ok: false, error: 'deletion needs a position' };
    const at = cur.find((x) => x.n === m.position);
    if (!at) return { ok: false, error: `deletion at ${m.position}: parent has no residue there` };
    if (m.from && m.from !== at.t) return { ok: false, error: `deletion at ${m.position}: parent residue is ${at.t}, not ${m.from}` };
    cur = cur.filter((x) => x.n !== m.position);
    deleted.add(m.position);
  }
  for (const m of mods.filter((x) => x.type === 'substitution')) {
    if (m.position === null) return { ok: false, error: 'substitution needs a position' };
    const at = cur.find((x) => x.n === m.position);
    if (!at) return { ok: false, error: `substitution at ${m.position}: no parent residue there` };
    if (!m.from) return { ok: false, error: `substitution at ${m.position}: "from" is required` };
    if (m.from !== at.t) return { ok: false, error: `substitution at ${m.position}: parent residue is ${at.t}, not ${m.from}` };
    const now = childSeqAt(child, cur, m.position);
    if (!now) return { ok: false, error: `substitution at ${m.position}: outside this compound's sequence` };
    at.t = now;
  }
  for (const m of mods.filter((x) => x.type === 'extension')) {
    if (m.position === null || !m.residues) return { ok: false, error: 'extension needs position and residues' };
    const add = tokenize(m.residues).map((t, i) => ({ n: m.position! + i, t }));
    const first = cur[0]?.n ?? 0, last = cur.at(-1)?.n ?? 0;
    if (m.position > last) cur = [...cur, ...add];
    else if (add.at(-1)!.n < first) cur = [...add, ...cur];
    else return { ok: false, error: `extension at ${m.position} is not at a terminus` };
  }
  for (let i = 1; i < cur.length; i++) {
    for (let n = cur[i - 1].n + 1; n < cur[i].n; n++) {
      if (!deleted.has(n)) return { ok: false, error: `numbering gap at ${n} without a cited deletion` };
    }
  }
  return { ok: true, tokens: cur };
}

/**
  * The child's residue at a shared (parent) number. The residues kept after the deletions are the
  * child's residues in order, so the child's index is this number's place in `kept` — which holds
  * whether the deletions are at the C-terminus (CJC-1295) or at the N-terminus, where the child is
  * renumbered onto the parent (melanotan II, numbered 4-10 of alpha-MSH).
  */
function childSeqAt(child: Compound, kept: NumberedToken[], n: number): string {
  const index = kept.findIndex((x) => x.n === n);
  return index === -1 ? '' : tokenize(child.sequence)[index] ?? '';
}

/** Errors for a derivedFrom relation: result must equal the child's sequence and numbering. */
export function checkDerivation(parent: Compound, child: Compound): string[] {
  const r = applyDerivation(parent, child);
  if (!r.ok) return [r.error];
  const want = tokenize(child.sequence);
  const got = r.tokens.map((x) => x.t);
  const errs: string[] = [];
  if (got.join('') !== want.join('')) {
    const i = want.findIndex((t, k) => t !== got[k]);
    const at = i === -1 ? Math.min(want.length, got.length) : i;
    errs.push(`parent + modifications gives ${got.join('')}, not ${want.join('')} (first difference at residue ${at + child.numbering.start}); every sequence difference needs a cited modification`);
  } else if (r.tokens[0] && r.tokens[0].n !== child.numbering.start) {
    errs.push(`numbering starts at ${child.numbering.start} but the derivation gives ${r.tokens[0].n}`);
  }
  return errs;
}
