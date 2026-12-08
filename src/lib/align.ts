import type { Compound } from './schema';
import { tokenize } from './chem/parse';

export type CellKind = 'same' | 'substitution' | 'absent';
export interface Cell {
  number: number;
  residue: string | null;
  kind: CellKind;
  /** Modification types recorded at this position (e.g. lipidation). */
  mods: string[];
}
export interface AlignedRow { slug: string; name: string; depth: number; cells: Cell[]; terminalMods: string[] }

/**
 * Position-wise alignment by each compound's own residue numbering
 * (e.g. GLP-1 7-37). Valid for analog series that share a numbering scheme
 * with their parent, which the data check enforces for substitutions.
 */
export function alignLineage(rows: { slug: string; data: Compound; depth: number }[]): { numbers: number[]; rows: AlignedRow[] } {
  if (rows.length === 0) return { numbers: [], rows: [] };
  const maps = rows.map(({ data }) => {
    const m = new Map<number, string>();
    tokenize(data.sequence).forEach((t, i) => m.set(i + data.numbering.start, t));
    return m;
  });
  const numbers = [...new Set(maps.flatMap((m) => [...m.keys()]))].sort((a, b) => a - b);
  const root = maps[0];
  return {
    numbers,
    rows: rows.map(({ slug, data, depth }, r) => ({
      slug,
      name: data.name,
      depth,
      terminalMods: data.modifications.filter((m) => m.position === null).map((m) => m.type),
      cells: numbers.map((n) => {
        const residue = maps[r].get(n) ?? null;
        const kind: CellKind = residue === null ? 'absent' : residue === root.get(n) ? 'same' : 'substitution';
        const mods = data.modifications.filter((m) => m.position === n && m.type !== 'substitution').map((m) => m.type);
        return { number: n, residue, kind, mods };
      }),
    })),
  };
}
