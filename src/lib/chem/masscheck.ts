import { formulaMass, type Formula } from './elements';
import { averageMass, monoisotopicMass, residueMass, MOD_DELTAS } from './mass';
import { RESIDUES } from './residues';

export type MassKind = 'avg' | 'mono';

export interface Explanation {
  label: string;
  shift: number; // Da, reported − expected if this explanation holds
  residual: number; // |observed delta − shift|
  withinTolerance: boolean;
  note?: string;
}

export interface MassCheckResult {
  expected: { avg: number; mono: number };
  reported: number;
  kind: MassKind;
  delta: number;
  explanations: Explanation[];
}

const f = (x: Formula, k: MassKind) => formulaMass(x, k);

export interface MassCheckInput {
  tokens: string[];
  mods: Formula[];
  reported: number;
  kind: MassKind;
  tolerance: number;
  /** Whether the expected structure includes C-terminal amidation (enables the "missing amidation" candidate). */
  amidated?: boolean;
}

/** Candidate single-event mass shifts. Each is ranked by how closely it explains the observed delta. */
export function massCheck(input: MassCheckInput): MassCheckResult {
  const { tokens, mods, reported, kind, tolerance } = input;
  const expected = { avg: averageMass(tokens, mods), mono: monoisotopicMass(tokens, mods) };
  const delta = reported - expected[kind];
  const has = (aa: string) => tokens.includes(aa);

  const cands: { label: string; shift: number; note?: string }[] = [
    { label: 'Exact match (no modification)', shift: 0 },
    { label: 'Sodium adduct (+Na −H)', shift: f({ Na: 1, H: -1 }, kind) },
    { label: 'Potassium adduct (+K −H)', shift: f({ K: 1, H: -1 }, kind) },
    { label: 'Oxidation (+O)', shift: f({ O: 1 }, kind), note: has('M') || has('W') || has('C') ? undefined : 'No Met, Trp or Cys in sequence; less likely' },
    { label: 'Double oxidation (+2O)', shift: f({ O: 2 }, kind), note: has('M') || has('W') || has('C') ? undefined : 'No Met, Trp or Cys in sequence; less likely' },
    { label: 'Deamidation (N/Q → D/E)', shift: f({ N: -1, H: -1, O: 1 }, kind), note: has('N') || has('Q') ? undefined : 'No Asn or Gln in sequence; less likely' },
    { label: 'Water loss (−H2O)', shift: f({ H: -2, O: -1 }, kind) },
  ];
  if (input.amidated) {
    cands.push({ label: 'Missing C-terminal amidation (free acid)', shift: -f(MOD_DELTAS.amidation, kind) });
  }
  for (const code of [...new Set(tokens)]) {
    const r = RESIDUES[code];
    cands.push({ label: r.standard ? `Deletion of one ${r.three} (${code})` : `Deletion of one ${r.three}`, shift: -residueMass(code, kind) });
  }

  const explanations = cands
    .map((c) => {
      const residual = Math.abs(delta - c.shift);
      return { ...c, residual, withinTolerance: residual <= tolerance };
    })
    .sort((a, b) => a.residual - b.residual);

  return { expected, reported, kind, delta, explanations };
}
