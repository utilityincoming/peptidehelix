import { bestAngle, principalFrame, rotateAboutPC1, type Vec3 } from '../backbone';

export interface TracePoint {
  resi: number;
  x: number;
  y: number;
}

/**
 * 2D Cα projection of a deposited chain. Principal axes, then the rotation about
 * the first axis that keeps the most of the chain in the plane. Y is flipped into
 * SVG coordinates. Only atoms present in the file are returned.
 */
/** Retrieval date recorded in a PeptideHelix PDB extract, or null when the remark is absent. */
export function retrievalDate(pdb: string): string | null {
  return pdb.match(/^REMARK\s+\d+\s+RETRIEVED\s+(\d{4}-\d{2}-\d{2})/m)?.[1] ?? null;
}

export function projectCa(pdb: string, width = 300, height = 200, pad = 18): TracePoint[] {
  const raw: { resi: number; p: Vec3 }[] = [];
  for (const line of pdb.split(/\r?\n/)) {
    if (!line.startsWith('ATOM') && !line.startsWith('HETATM')) continue;
    if (line.slice(12, 16).trim() !== 'CA') continue;
    raw.push({
      resi: Number(line.slice(22, 26)),
      p: [Number(line.slice(30, 38)), Number(line.slice(38, 46)), Number(line.slice(46, 54))],
    });
  }
  if (raw.length < 2) return [];
  const frame = principalFrame(raw.map((r) => r.p));
  const view = rotateAboutPC1(frame, bestAngle(frame).angle);
  const xs = view.map((p) => p[0]);
  const ys = view.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const s = Math.min((width - 2 * pad) / (maxX - minX || 1), (height - 2 * pad) / (maxY - minY || 1));
  const ox = (width - (maxX - minX) * s) / 2;
  const oy = (height - (maxY - minY) * s) / 2;
  return view.map((p, i) => ({
    resi: raw[i].resi,
    x: +(ox + (p[0] - minX) * s).toFixed(1),
    y: +(oy + (maxY - p[1]) * s).toFixed(1),
  }));
}
