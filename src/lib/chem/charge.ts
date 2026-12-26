import { tokenize } from './parse';
import { C_TERM, C_TERM_DEFAULT, N_TERM, N_TERM_DEFAULT, NEGATIVE_SIDE, POSITIVE_SIDE } from './pka';

export interface ChargeOptions {
  /** C-terminus is amidated (no free carboxylate). */
  cTermAmidated?: boolean;
  /** Free N-terminal amine is blocked (e.g. acetylated). */
  nTermBlocked?: boolean;
  /** 0-based residue indices whose side-chain ionizable group is consumed (e.g. a Lys ε-amine that is acylated). */
  blockedSideChains?: number[];
}

const pos = (pH: number, pKa: number) => 1 / (1 + 10 ** (pH - pKa));
const neg = (pH: number, pKa: number) => -1 / (1 + 10 ** (pKa - pH));

/** Net charge at a given pH (Henderson-Hasselbalch, Bjellqvist pKa set). */
export function netChargeAtPH(seq: string | string[], pH: number, opts: ChargeOptions = {}): number {
  const t = Array.isArray(seq) ? seq : tokenize(seq);
  if (t.length === 0) return 0;
  const blocked = new Set(opts.blockedSideChains ?? []);
  let q = 0;
  if (!opts.nTermBlocked) q += pos(pH, N_TERM[t[0]] ?? N_TERM_DEFAULT);
  if (!opts.cTermAmidated) q += neg(pH, C_TERM[t[t.length - 1]] ?? C_TERM_DEFAULT);
  t.forEach((aa, i) => {
    if (blocked.has(i)) return;
    if (aa in POSITIVE_SIDE) q += pos(pH, POSITIVE_SIDE[aa]);
    else if (aa in NEGATIVE_SIDE) q += neg(pH, NEGATIVE_SIDE[aa]);
  });
  return q;
}

/**
 * Isoelectric point by bisection on [0, 14] to within `tol` pH units. Null when the charge never
 * crosses zero, as in a peptide with no group that can turn negative.
 */
export function isoelectricPoint(seq: string | string[], opts: ChargeOptions = {}, tol = 1e-4): number | null {
  if (netChargeAtPH(seq, 0, opts) <= 0 || netChargeAtPH(seq, 14, opts) >= 0) return null;
  let lo = 0, hi = 14;
  while (hi - lo > tol) {
    const mid = (lo + hi) / 2;
    if (netChargeAtPH(seq, mid, opts) > 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** A pI as every page prints it. */
export const pIText = (pI: number | null): string => pI === null ? 'None' : pI.toFixed(2);
