import { readFileSync } from 'node:fs';
import { projectedView, type Vec3 } from './backbone';
import { tokenize } from './chem/parse';
import { RESIDUES } from './chem/residues';
import { structureFile } from './compound';
import { alphaCarbons } from './pdb-evidence';
import type { Compound } from './schema';

/** Validate and orient the experimental chain before any screen scaling or rounding. */
export function orientedChain(c: Compound) {
  const s = c.structure;
  if (s.source !== 'pdb') throw new Error('Featured trace requires an experimental chain');
  const tokens = tokenize(c.sequence);
  const file = readFileSync('public' + structureFile(s), 'utf8');
  const coordinates = new Map<number, Vec3>();
  for (const { number, line } of alphaCarbons(c, tokens.length, file)) {
    const position = number - (s.numberOffset ?? 0);
    if (coordinates.has(position)) continue;
    const xyz = [30, 38, 46].map(i => Number.parseFloat(line.slice(i, i + 8))) as Vec3;
    const residue = RESIDUES[tokens[position - c.numbering.start]];
    const dPhe = tokens[position - c.numbering.start] === 'F' &&
      c.modifications.some(m => m.position === position && m.residueLabel === 'D-Phe');
    const expected = dPhe ? 'DPN' : residue.three.toUpperCase();
    if (!xyz.every(Number.isFinite) || expected !== line.slice(17, 20).trim()) {
      throw new Error(s.id + ' · check featured chain at ' + position);
    }
    coordinates.set(position, xyz);
  }
  const positions = [...coordinates.keys()].sort((a, b) => a - b);
  if (positions.length < 2) throw new Error('Insufficient Cα coordinates for ' + s.id);
  const { view } = projectedView(positions.map(n => coordinates.get(n)!));
  return { tokens, positions, view };
}

/** Static projection of the featured chain. The client only moves a selection ring. */
export function featuredTrace(c: Compound) {
  const { tokens, positions, view } = orientedChain(c);
  const range = (axis: number) => {
    const values = view.map(p => p[axis]);
    const min = Math.min(...values), max = Math.max(...values);
    return { mid: (min + max) / 2, span: Math.max(max - min, 0.001) };
  };
  const x = range(0), y = range(1), z = range(2);
  const scale = Math.min(456 / x.span, 136 / y.span);
  const points = view.map(([u, v, w], i) => ({
    position: positions[i], x: Math.round(250 + (u - x.mid) * scale),
    y: Math.round(90 - (v - y.mid) * scale), depth: (w - z.mid) / z.span + 0.5,
  }));
  // Cubic interpolation passes through each measured Cα and stops at gaps.
  const segments = points.slice(1).flatMap((b, i) => {
    const a = points[i];
    if (b.position !== a.position + 1) return [];
    const prev = points[i - 1]?.position === a.position - 1 ? points[i - 1] : a;
    const next = points[i + 2]?.position === b.position + 1 ? points[i + 2] : b;
    const control = (axis: 'x' | 'y') => [Math.round(a[axis] + (b[axis] - prev[axis]) / 6),
      Math.round(b[axis] - (next[axis] - a[axis]) / 6)];
    const [x1, x2] = control('x'), [y1, y2] = control('y');
    return [{ path: `M${a.x} ${a.y}C${x1} ${y1} ${x2} ${y2} ${b.x} ${b.y}`, depth: (a.depth + b.depth) / 2 }];
  }).sort((a, b) => a.depth - b.depth);
  const sites = tokens.map((token, i) => {
    const position = i + c.numbering.start;
    const point = points.find(p => p.position === position);
    const modification = c.modifications.find(m => m.position === position);
    const label = (modification?.residueLabel ?? RESIDUES[token].three) + position;
    return { position, point, modification, label, code: token.startsWith('[') ? RESIDUES[token].three : token };
  });
  return { points, segments, sites };
}
