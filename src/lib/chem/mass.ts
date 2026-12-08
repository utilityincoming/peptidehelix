import { addFormulas, formulaMass, scaleFormula, type Formula } from './elements';
import { RESIDUES, WATER } from './residues';
import { tokenize } from './parse';

/** A whole-molecule modification expressed as a change in elemental composition. */
export interface FormulaDelta { formula: Formula }

/** Common modification deltas (compositions are exact; masses derive from elements.ts). */
export const MOD_DELTAS = {
  /** C-terminal amidation: -OH → -NH2 */
  amidation: { N: 1, H: 1, O: -1 } as Formula,
  /** Disulfide bond formation: loss of 2 H */
  disulfide: { H: -2 } as Formula,
  /** Head-to-tail cyclization: loss of H2O */
  cyclization: { H: -2, O: -1 } as Formula,
};

export function molecularFormula(seq: string | string[], mods: Formula[] = []): Formula {
  const tokens = Array.isArray(seq) ? seq : tokenize(seq);
  const parts = tokens.map((t) => RESIDUES[t].formula);
  return addFormulas(...parts, WATER, ...mods);
}

export function averageMass(seq: string | string[], mods: Formula[] = []): number {
  return formulaMass(molecularFormula(seq, mods), 'avg');
}

export function monoisotopicMass(seq: string | string[], mods: Formula[] = []): number {
  return formulaMass(molecularFormula(seq, mods), 'mono');
}

export function residueMass(code: string, kind: 'mono' | 'avg'): number {
  return formulaMass(RESIDUES[code].formula, kind);
}

export { scaleFormula };
