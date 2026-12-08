import { parseFormulaDelta, parseMass, parseSequence } from './chem/parse';

/** Total query-string length we will read or write. Anything longer is ignored. */
export const MAX_URL_STATE = 1024;

export interface MassCheckState {
  seq: string; // raw (validated) sequence text, '' if absent/invalid
  mass: string; // raw (validated) mass text, '' if absent/invalid
  kind: 'avg' | 'mono';
  tol: string;
  amidated: boolean;
  mod: string; // extra composition delta, '' if none
}

export const DEFAULT_MASS_CHECK: MassCheckState = { seq: '', mass: '', kind: 'avg', tol: '0.5', amidated: false, mod: '' };

/**
 * Read mass-check state from a query string. Every param goes through the same
 * validator as form input; invalid params fall back to defaults. Never throws.
 */
export function readMassCheckState(search: unknown): MassCheckState {
  const out = { ...DEFAULT_MASS_CHECK };
  try {
    if (typeof search !== 'string' || search.length > MAX_URL_STATE) return out;
    const p = new URLSearchParams(search);
    const seq = p.get('seq');
    if (seq !== null && parseSequence(seq).ok) out.seq = seq;
    const mass = p.get('mass');
    if (mass !== null && parseMass(mass).ok) out.mass = mass;
    const kind = p.get('kind');
    if (kind === 'avg' || kind === 'mono') out.kind = kind;
    const tol = p.get('tol');
    if (tol !== null) {
      const t = parseMass(tol);
      if (t.ok && t.value <= 100) out.tol = tol;
    }
    out.amidated = p.get('amide') === '1';
    const mod = p.get('mod');
    if (mod !== null) {
      const m = parseFormulaDelta(mod);
      if (m.ok) out.mod = m.text;
    }
  } catch {
    return { ...DEFAULT_MASS_CHECK };
  }
  return out;
}

/** Serialise state to a query string (without "?"). Returns '' if it would exceed the cap. */
export function writeMassCheckState(s: MassCheckState): string {
  const p = new URLSearchParams();
  if (s.seq) p.set('seq', s.seq.replace(/\s+/g, ''));
  if (s.mass) p.set('mass', s.mass.trim());
  if (s.kind !== DEFAULT_MASS_CHECK.kind) p.set('kind', s.kind);
  if (s.tol && s.tol !== DEFAULT_MASS_CHECK.tol) p.set('tol', s.tol.trim());
  if (s.amidated) p.set('amide', '1');
  if (s.mod) p.set('mod', s.mod.replace(/\s+/g, ''));
  const q = p.toString();
  return q.length > MAX_URL_STATE ? '' : q;
}
