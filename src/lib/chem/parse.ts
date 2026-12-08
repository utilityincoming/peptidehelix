import { RESIDUES } from './residues';
import { ELEMENTS, type Element, type Formula } from './elements';

/**
 * The single shared validator for every sequence and mass input on the site
 * (forms, URL params, and content data).
 */

export const MAX_SEQUENCE_LENGTH = 200;
export const MAX_MASS_DA = 50_000;

const STANDARD = new Set('ACDEFGHIKLMNPQRSTVWY');
/** Supported bracketed tokens, matched case-insensitively, mapped to canonical form. */
const BRACKET_TOKENS = new Map(
  Object.keys(RESIDUES)
    .filter((k) => k.startsWith('['))
    .map((k) => [k.toUpperCase(), k]),
);

export type ParseResult = { ok: true; tokens: string[] } | { ok: false; error: string };

function describeChar(ch: string): string {
  const cp = ch.codePointAt(0)!;
  const printable = cp > 0x20 && cp !== 0x7f && !/\p{C}/u.test(ch);
  const hex = 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
  return printable ? `"${ch}" (${hex})` : hex;
}

/**
 * Parse user or data input into residue tokens.
 * Upper-cases, strips whitespace and digits; allows only the 20 standard
 * one-letter codes and the supported bracketed tokens (e.g. [Aib]).
 * Errors name the offending character and its 1-based position in the original input.
 */
export function parseSequence(input: unknown): ParseResult {
  if (typeof input !== 'string') return { ok: false, error: 'Sequence must be text.' };
  const tokens: string[] = [];
  const chars = Array.from(input); // code points, so positions match what the user sees
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (/^[\s0-9]$/.test(ch)) continue;
    if (ch === '[') {
      const close = chars.indexOf(']', i);
      if (close === -1) return { ok: false, error: `Unclosed "[" at position ${i + 1}.` };
      const raw = chars.slice(i, close + 1).join('');
      const canonical = BRACKET_TOKENS.get(raw.toUpperCase());
      if (!canonical) {
        const supported = [...BRACKET_TOKENS.values()].join(', ');
        return { ok: false, error: `Unsupported modification token ${raw} at position ${i + 1}. Supported: ${supported}.` };
      }
      tokens.push(canonical);
      i = close;
      continue;
    }
    // Only ASCII letters are upper-cased; lookalikes (e.g. Cyrillic "А") stay distinct and are rejected.
    const up = /^[a-z]$/.test(ch) ? ch.toUpperCase() : ch;
    if (!STANDARD.has(up)) {
      return { ok: false, error: `Invalid character ${describeChar(ch)} at position ${i + 1}. Use the 20 standard one-letter codes.` };
    }
    tokens.push(up);
  }
  if (tokens.length === 0) return { ok: false, error: 'Enter a sequence.' };
  if (tokens.length > MAX_SEQUENCE_LENGTH) {
    return { ok: false, error: `Sequence has ${tokens.length} residues; the maximum is ${MAX_SEQUENCE_LENGTH}.` };
  }
  return { ok: true, tokens };
}

/** Strict parse; throws with the validator's message. For trusted data and tests. */
export function tokenize(seq: string): string[] {
  const r = parseSequence(seq);
  if (!r.ok) throw new Error(r.error);
  return r.tokens;
}

export type MassResult = { ok: true; value: number } | { ok: false; error: string };

/**
 * Parse a reported mass. Accepts plain decimal notation only (e.g. "3355.7"):
 * no exponents, signs, hex, separators, NaN or Infinity. 0 < mass < 50,000 Da.
 */
export function parseMass(input: unknown): MassResult {
  if (typeof input !== 'string' && typeof input !== 'number') return { ok: false, error: 'Mass must be a number.' };
  const s = String(input).trim();
  if (s === '') return { ok: false, error: 'Enter a reported mass.' };
  if (!/^\d{1,6}(\.\d{1,6})?$/.test(s)) {
    return { ok: false, error: 'Mass must be a plain decimal number in Da, e.g. 3355.7.' };
  }
  const value = Number(s);
  if (!Number.isFinite(value) || value <= 0) return { ok: false, error: 'Mass must be greater than 0.' };
  if (value >= MAX_MASS_DA) return { ok: false, error: `Mass must be under ${MAX_MASS_DA.toLocaleString('en-US')} Da.` };
  return { ok: true, value };
}

export const MAX_FORMULA_LENGTH = 64;
export type FormulaResult = { ok: true; formula: Formula; text: string } | { ok: false; error: string };

/**
 * Parse an optional modification given as a change in elemental composition,
 * e.g. "C35H61N3O12" or "H-2". Only C, H, N, O, S, Na, K; counts up to ±9999.
 * Empty input is valid and means "no extra modification".
 */
export function parseFormulaDelta(input: unknown): FormulaResult {
  if (typeof input !== 'string') return { ok: false, error: 'Modification must be text.' };
  const s = input.replace(/\s+/g, '');
  if (s === '') return { ok: true, formula: {}, text: '' };
  if (s.length > MAX_FORMULA_LENGTH) return { ok: false, error: `Modification formula is longer than ${MAX_FORMULA_LENGTH} characters.` };
  const formula: Formula = {};
  let pos = 0;
  const re = /([A-Z][a-z]?)(-?\d{0,4})/y;
  while (pos < s.length) {
    re.lastIndex = pos;
    const m = re.exec(s);
    if (!m || !(m[1] in ELEMENTS)) {
      const ch = Array.from(s.slice(pos))[0];
      return { ok: false, error: `Unexpected ${describeChar(ch)} at position ${pos + 1} of the formula. Use elements C, H, N, O, S, Na, K with counts, e.g. C2H2O.` };
    }
    if (m[2] === '-') return { ok: false, error: `Missing count after "-" at position ${pos + m[1].length + 1}.` };
    const el = m[1] as Element;
    formula[el] = (formula[el] ?? 0) + (m[2] === '' ? 1 : Number(m[2]));
    pos = re.lastIndex;
  }
  return { ok: true, formula, text: s };
}
