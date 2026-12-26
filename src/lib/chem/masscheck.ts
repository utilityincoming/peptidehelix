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
  /** 1 = single event, 2 = a pair of single events. Pairs rank below singles at equal residual. */
  order: 1 | 2;
}

/** Mass of a proton (H+), Da. CODATA via NIST. */
export const PROTON = 1.007276466879;
/** Mass of a sodium cation (Na+ = Na − electron), Da. */
export const NA_CATION = 22.98976928 - 0.000548579909;

export type Adduct = 'H' | 'Na';

/**
 * Neutral mass implied by an observed m/z at a given charge for a [M+zH]^z+ or
 * [M+zNa]^z+ ion. Returns NaN for a non-positive charge.
 */
export function neutralMassFromMz(mz: number, z: number, adduct: Adduct): number {
  if (!(z > 0)) return NaN;
  const carrier = adduct === 'Na' ? NA_CATION : PROTON;
  return z * mz - z * carrier;
}

/** The m/z of a neutral mass at a given charge: the inverse of neutralMassFromMz. */
export function mzFromNeutralMass(mass: number, z: number, adduct: Adduct): number {
  if (!(z > 0)) return NaN;
  return mass / z + (adduct === 'Na' ? NA_CATION : PROTON);
}

export interface ChargeState {
  z: number;
  adduct: Adduct;
  neutralMass: number;
  residual: number; // |neutralMass − expected|
  withinTolerance: boolean;
}

export interface ChargeScanInput {
  expected: number; // expected neutral mass (of the chosen kind)
  mz: number;
  tolerance: number;
  maxCharge?: number; // default 8
  /** When set, only this charge is tested; otherwise z = 1..maxCharge. */
  fixedCharge?: number | null;
  adducts?: Adduct[]; // default ['H', 'Na']
}

/**
 * For an observed m/z, convert to a neutral mass under [M+zH]^z+ and [M+zNa]^z+
 * for each tested charge, and rank the charge states by how closely the implied
 * neutral mass matches the expected mass.
 */
export function chargeStateScan(input: ChargeScanInput): ChargeState[] {
  const maxCharge = input.maxCharge ?? 8;
  const adducts = input.adducts ?? (['H', 'Na'] as Adduct[]);
  const zs = input.fixedCharge != null ? [input.fixedCharge] : Array.from({ length: maxCharge }, (_, i) => i + 1);
  const out: ChargeState[] = [];
  for (const z of zs) {
    if (!(z > 0)) continue;
    for (const adduct of adducts) {
      const neutralMass = neutralMassFromMz(input.mz, z, adduct);
      const residual = Math.abs(neutralMass - input.expected);
      out.push({ z, adduct, neutralMass, residual, withinTolerance: residual <= input.tolerance });
    }
  }
  return out.sort((a, b) => a.residual - b.residual || a.z - b.z || a.adduct.localeCompare(b.adduct));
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

  const singles: Explanation[] = cands.map((c) => {
    const residual = Math.abs(delta - c.shift);
    return { ...c, residual, withinTolerance: residual <= tolerance, order: 1 as const };
  });

  // Pairs of two distinct single events (excluding the no-op exact match). A pair's
  // shift is the sum of its members' shifts; pairs rank below singles at equal residual.
  const events = cands.filter((c) => c.shift !== 0);
  const pairs: Explanation[] = [];
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const shift = events[i].shift + events[j].shift;
      const residual = Math.abs(delta - shift);
      pairs.push({
        label: `${events[i].label} + ${events[j].label}`,
        shift,
        residual,
        withinTolerance: residual <= tolerance,
        order: 2,
      });
    }
  }

  const explanations = [...singles, ...pairs].sort((a, b) => a.residual - b.residual || a.order - b.order);

  return { expected, reported, kind, delta, explanations };
}
