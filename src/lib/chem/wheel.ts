import { tokenize } from './parse';
import { RESIDUES } from './residues';

export interface WheelPoint {
  index: number; // 0-based position in the sequence
  residue: string;
  angleDeg: number; // clockwise from 12 o'clock
  x: number;
  y: number;
  hydropathy: number | null;
}

/**
 * Helical wheel projection: residue i is placed at i × 100° (3.6 residues per turn).
 * Coordinates are relative to centre (0,0), SVG convention (y increases downward).
 */
export function helicalWheelLayout(seq: string | string[], radius = 100, stepDeg = 100): WheelPoint[] {
  const t = Array.isArray(seq) ? seq : tokenize(seq);
  return t.map((residue, index) => {
    const angleDeg = (index * stepDeg) % 360;
    const a = (angleDeg * Math.PI) / 180;
    return { index, residue, angleDeg, x: radius * Math.sin(a), y: -radius * Math.cos(a), hydropathy: RESIDUES[residue].hydropathy };
  });
}

/** Eisenberg hydrophobic moment (Kyte-Doolittle scale), normalised per residue. */
export function hydrophobicMoment(seq: string | string[], stepDeg = 100): number {
  const t = Array.isArray(seq) ? seq : tokenize(seq);
  let sx = 0, sy = 0, n = 0;
  t.forEach((aa, i) => {
    const h = RESIDUES[aa].hydropathy;
    if (h === null) return;
    const a = (i * stepDeg * Math.PI) / 180;
    sx += h * Math.cos(a); sy += h * Math.sin(a); n++;
  });
  return n ? Math.hypot(sx, sy) / n : 0;
}
