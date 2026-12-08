/**
 * Atomic masses used for every mass computation on the site.
 *
 * Monoisotopic masses: most abundant isotope, from NIST "Atomic Weights and
 * Isotopic Compositions" (https://www.nist.gov/pml/atomic-weights-and-isotopic-compositions-relative-atomic-masses).
 * Average masses: IUPAC/CIAAW standard atomic weights (conventional values,
 * https://ciaaw.org/atomic-weights.htm), the same convention used by
 * Expasy ProtParam/FindMod.
 */
export const ELEMENTS = {
  C: { mono: 12.0, avg: 12.0107 },
  H: { mono: 1.00782503207, avg: 1.00794 },
  N: { mono: 14.0030740048, avg: 14.0067 },
  O: { mono: 15.99491461956, avg: 15.9994 },
  S: { mono: 31.97207100, avg: 32.065 },
  Na: { mono: 22.9897692809, avg: 22.98976928 },
  K: { mono: 38.96370668, avg: 39.0983 },
  Cu: { mono: 62.9295977, avg: 63.546 },
} as const;

export type Element = keyof typeof ELEMENTS;
/** An elemental composition, e.g. { C: 3, H: 5, N: 1, O: 1 }. Counts may be negative (for deltas). */
export type Formula = Partial<Record<Element, number>>;

export function addFormulas(...fs: Formula[]): Formula {
  const out: Formula = {};
  for (const f of fs) for (const [el, n] of Object.entries(f) as [Element, number][]) out[el] = (out[el] ?? 0) + n;
  return out;
}

export function scaleFormula(f: Formula, k: number): Formula {
  const out: Formula = {};
  for (const [el, n] of Object.entries(f) as [Element, number][]) out[el] = n * k;
  return out;
}

export function formulaMass(f: Formula, kind: 'mono' | 'avg'): number {
  let m = 0;
  for (const [el, n] of Object.entries(f) as [Element, number][]) m += ELEMENTS[el][kind] * n;
  return m;
}

/** Hill-order string, e.g. "C149H226N40O45". Zero counts are dropped. */
export function formatFormula(f: Formula): string {
  const els = Object.keys(f).filter((e) => (f as Record<string, number>)[e] !== 0) as Element[];
  const order = (e: string) => (e === 'C' ? '0' : e === 'H' ? '1' : '2' + e);
  els.sort((a, b) => order(a).localeCompare(order(b)));
  return els.map((e) => e + (f[e] === 1 ? '' : f[e])).join('');
}

const FORMULA_RE = /([A-Z][a-z]?)(-?\d*)/g;
export function parseFormula(s: string): Formula {
  const out: Formula = {};
  for (const m of s.replace(/\s+/g, '').matchAll(FORMULA_RE)) {
    const el = m[1] as Element;
    if (!(el in ELEMENTS)) throw new Error(`Unknown element ${el}`);
    out[el] = (out[el] ?? 0) + (m[2] === '' ? 1 : Number(m[2]));
  }
  return out;
}
