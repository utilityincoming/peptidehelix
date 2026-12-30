import type { AlignedRow, Cell } from '../align';
import { RESIDUES } from '../chem/residues';
import type { Compound } from '../schema';
import { displayCode } from './residue-class';

type Modification = Pick<Compound['modifications'][number], 'position' | 'type' | 'description' | 'residueLabel'>;

/** One difference from the reference row. A run of missing or added residues is a single change. */
export interface Change { label: string; detail: string; positions: number }

const three = (cell: Cell, mods: Modification[]) => {
  const special = mods.find((m) => m.residueLabel && m.position === cell.number)?.residueLabel;
  return special ?? RESIDUES[cell.residue!]?.three ?? displayCode(cell.residue!);
};
const range = (from: number, to: number) => (from === to ? String(from) : `${from}–${to}`);

/**
 * Where `row` differs from `reference`, read from the alignment that is drawn: other residues, missing
 * and added residues, and residues with an annotated modification on one side only. Terminal
 * modifications have no residue position; the matrix lists them under Termini.
 */
export function alignmentChanges(reference: AlignedRow, row: AlignedRow, referenceMods: Modification[], rowMods: Modification[], onDifference?: (index: number) => void): Change[] {
  const changes: Change[] = [];
  let run: { kind: 'missing' | 'added'; from: number; to: number; residues: string[] } | null = null;
  const flush = () => {
    if (!run) return;
    const n = run.residues.length;
    const shown = run.residues.length > 12 ? `${run.residues.slice(0, 12).join('')}…` : run.residues.join('');
    changes.push({ label: `${range(run.from, run.to)} ${run.kind}`, detail: `${n} ${n === 1 ? 'residue' : 'residues'}: ${shown}`, positions: n });
    run = null;
  };
  const extend = (kind: 'missing' | 'added', cell: Cell) => {
    if (run && (run.kind !== kind || cell.number !== run.to + 1)) flush();
    if (!run) run = { kind, from: cell.number!, to: cell.number!, residues: [] };
    run.to = cell.number!;
    run.residues.push(displayCode(cell.residue!));
  };
  reference.cells.forEach((a, i) => {
    const b = row.cells[i];
    if (a.residue === null && b.residue === null) return;
    // Report each aligned position before folding adjacent gaps into summary ranges.
    if (a.residue === null || b.residue === null) onDifference?.(i);
    if (b.residue === null) return extend('missing', a);
    if (a.residue === null) return extend('added', b);
    flush();
    const before = three(a, referenceMods);
    const after = three(b, rowMods);
    const notes = (cell: Cell, mods: Modification[]) => mods.filter((m) => cell.mods.includes(m.type) && m.position === cell.number).map((m) => m.description);
    const [had, has] = [notes(a, referenceMods), notes(b, rowMods)];
    const annotated = had.join() !== has.join();
    if (before === after && a.residue === b.residue && !annotated) return;
    onDifference?.(i);
    const detail = annotated ? has.join('; ') || `Without: ${had.join('; ')}` : 'Different residue';
    changes.push({
      label: before === after ? `${after}${b.number}` : `${before}${a.number} → ${after}${b.number}`,
      detail, positions: 1,
    });
  });
  flush();
  return changes;
}

export const positionsText = (changes: Change[]) => {
  const n = changes.reduce((sum, c) => sum + c.positions, 0);
  return n === 0 ? 'No positions differ' : `${n} ${n === 1 ? 'position differs' : 'positions differ'}`;
};
