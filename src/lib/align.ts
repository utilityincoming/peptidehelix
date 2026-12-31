import type { Compound } from './schema';
import { tokenize } from './chem/parse';

/**
 * Family alignment against one reference compound.
 *
 * - Members whose derivedFrom chain reaches the reference share its numbering
 *   (derivations keep the parent's numbering), so they are placed by residue number.
 * - Every other member is aligned to the reference with a global pairwise
 *   alignment (Needleman–Wunsch, Needleman & Wunsch, J Mol Biol 1970;48:443-453,
 *   doi:10.1016/0022-2836(70)90057-4) using deliberately simple scoring, stated on the page.
 * Residues with no reference counterpart become insertion columns.
 */
export const NW_SCORING = { match: 2, mismatch: -1, gap: -2 } as const;
export const NW_LABEL = `global alignment (Needleman–Wunsch; match +${NW_SCORING.match}, mismatch ${NW_SCORING.mismatch}, gap ${NW_SCORING.gap})`;

/** Global alignment of a to b. Returns pairs of indices (null = gap). Ties prefer diagonal, then gap in b. */
export function needlemanWunsch(a: string[], b: string[]): [number | null, number | null][] {
  const { match, mismatch, gap } = NW_SCORING;
  const n = a.length, m = b.length;
  const S = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) S[i][0] = i * gap;
  for (let j = 1; j <= m; j++) S[0][j] = j * gap;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      S[i][j] = Math.max(S[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch), S[i - 1][j] + gap, S[i][j - 1] + gap);
    }
  }
  const out: [number | null, number | null][] = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && S[i][j] === S[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch)) { out.push([i - 1, j - 1]); i--; j--; }
    else if (i > 0 && S[i][j] === S[i - 1][j] + gap) { out.push([i - 1, null]); i--; }
    else { out.push([null, j - 1]); j--; }
  }
  return out.reverse();
}

export type CellKind = 'same' | 'substitution' | 'gap' | 'insertion';
export interface Column { key: string; label: string; refNumber: number | null }
export interface Cell { residue: string | null; number: number | null; kind: CellKind; mods: string[] }
export interface AlignedRow { slug: string; name: string; method: 'numbering' | 'pairwise'; identity: number; cells: Cell[] }
export interface Alignment { columns: Column[]; rows: AlignedRow[] }

export interface Member {
  slug: string;
  sharesNumbering: boolean;
  data: Pick<Compound, 'name' | 'sequence'> & {
    numbering: Pick<Compound['numbering'], 'start'>;
    modifications: Pick<Compound['modifications'][number], 'position' | 'type' | 'description' | 'residueLabel' | 'blocksNTerm'>[];
  };
}

/** Column key for a reference position, or for the k-th residue inserted after reference position n. */
export const refKey = (n: number) => `r${String(n).padStart(4, '0')}`;
const insKey = (after: number, k: number) => `r${String(after).padStart(4, '0')}i${String(k).padStart(3, '0')}`;

export function alignFamily(reference: Member, members: Member[]): Alignment {
  const refTokens = tokenize(reference.data.sequence);
  const refStart = reference.data.numbering.start;
  const refNums = refTokens.map((_, i) => i + refStart);
  const refAt = new Map(refNums.map((n, i) => [n, refTokens[i]]));
  const firstRef = refNums[0], lastRef = refNums.at(-1)!;

  // For each member: map column key -> token index.
  const placements = members.map((m) => {
    const toks = tokenize(m.data.sequence);
    const place = new Map<string, number>();
    if (m.sharesNumbering) {
      toks.forEach((_, i) => {
        const n = i + m.data.numbering.start;
        if (n >= firstRef && n <= lastRef) place.set(refKey(n), i);
        else if (n > lastRef) place.set(insKey(lastRef, n - lastRef), i);
        else place.set(insKey(firstRef - 1, n - (firstRef - 1) + 1000), i); // before the reference start
      });
    } else {
      let lastSeen = firstRef - 1, k = 0;
      for (const [ri, mi] of needlemanWunsch(refTokens, toks)) {
        if (ri !== null) { lastSeen = refNums[ri]; k = 0; if (mi !== null) place.set(refKey(lastSeen), mi); }
        else if (mi !== null) place.set(insKey(lastSeen, ++k), mi);
      }
    }
    return { m, toks, place };
  });

  const keys = new Set<string>(refNums.map(refKey));
  for (const p of placements) for (const k of p.place.keys()) keys.add(k);
  const columns: Column[] = [...keys].sort().map((key) => {
    const ins = key.includes('i');
    const n = Number(key.slice(1, 5));
    return { key, label: ins ? '' : String(n), refNumber: ins ? null : n };
  });

  const rows: AlignedRow[] = placements.map(({ m, toks, place }) => {
    let same = 0, aligned = 0;
    const cells = columns.map((col): Cell => {
      const idx = place.get(col.key);
      if (idx === undefined) return { residue: null, number: null, kind: 'gap', mods: [] };
      const residue = toks[idx];
      const number = idx + m.data.numbering.start;
      const mods = m.data.modifications
        .filter((x) => x.position === number && !['substitution', 'deletion', 'extension'].includes(x.type))
        .map((x) => x.type);
      if (col.refNumber === null) return { residue, number, kind: 'insertion', mods };
      aligned++;
      const isSame = refAt.get(col.refNumber) === residue;
      if (isSame) same++;
      return { residue, number, kind: isSame ? 'same' : 'substitution', mods };
    });
    return { slug: m.slug, name: m.data.name, method: m.sharesNumbering ? 'numbering' : 'pairwise', identity: aligned ? same / refTokens.length : 0, cells };
  });
  return { columns, rows };
}
