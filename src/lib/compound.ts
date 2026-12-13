import { addFormulas, formatFormula, parseFormula, type Formula } from './chem/elements';
import { averageMass, molecularFormula, monoisotopicMass, MOD_DELTAS } from './chem/mass';
import { tokenize } from './chem/parse';
import type { ChargeOptions } from './chem/charge';
import type { Compound } from './schema';

/** Everything the site computes from a compound record, in one place. */
export interface Derived {
  tokens: string[];
  /** Residue numbers in the compound's own numbering, parallel to tokens. */
  numbers: number[];
  modFormulas: Formula[];
  formula: Formula;
  formulaString: string;
  average: number;
  monoisotopic: number;
  charge: ChargeOptions;
  amidated: boolean;
}

export function indexOfPosition(c: Pick<Compound, 'numbering'>, position: number): number {
  return position - c.numbering.start;
}

export function derive(c: Compound): Derived {
  const tokens = tokenize(c.sequence);
  const numbers = tokens.map((_, i) => i + c.numbering.start);
  const modFormulas: Formula[] = [];
  let amidated = false;
  let nTermBlocked = false;
  const blocked: number[] = [];
  for (const m of c.modifications) {
    if (m.formulaDelta) modFormulas.push(parseFormula(m.formulaDelta));
    else if (m.type === 'amidation') modFormulas.push(MOD_DELTAS.amidation);
    if (m.type === 'amidation') amidated = true;
    if (m.blocksSideChain && m.position !== null) blocked.push(indexOfPosition(c, m.position));
    if (m.blocksNTerm) nTermBlocked = true;
  }
  const formula = molecularFormula(tokens, modFormulas);
  return {
    tokens, numbers, modFormulas, formula,
    formulaString: formatFormula(formula),
    average: averageMass(tokens, modFormulas),
    monoisotopic: monoisotopicMass(tokens, modFormulas),
    charge: { cTermAmidated: amidated, nTermBlocked, blockedSideChains: blocked },
    amidated,
  };
}

export { addFormulas };

export function structureLabel(s: Compound['structure']): string {
  if (s.source === 'pdb') return `Experimental (PDB ${s.id})`;
  if (s.source === 'predicted') return `Predicted (${s.model}, ${s.confidence})`;
  return s.sequenceOnly ? 'Sequence only' : 'No structure available';
}

/** Served path of the structure file for a compound, or null. */
export function structureFile(s: Compound['structure']): string | null {
  if (s.source === 'pdb') return `/structures/${s.id.toLowerCase()}${s.chain ? '-' + s.chain : ''}.pdb`;
  if (s.source === 'predicted') return s.file;
  return null;
}

