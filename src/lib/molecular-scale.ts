import type { Vec3 } from './backbone';

export interface Chain {
  positions: number[];
  view: Vec3[];
}

/** Greatest separation of two recorded Cα atoms, in angstroms. */
export function span(points: Vec3[]) {
  let max = 0;
  points.forEach(([x, y, z], i) => {
    for (let j = 0; j < i; j++) {
      const [u, v, w] = points[j];
      max = Math.max(max, Math.hypot(x - u, y - v, z - w));
    }
  });
  return max;
}

function bounds(values: number[]) {
  const low = Math.min(...values), high = Math.max(...values);
  return { mid: (low + high) / 2, size: high - low };
}

/** Fixed for a full turn around the vertical axis. No zoom as the chain turns. */
export function fittedScale(points: Vec3[]) {
  const height = bounds(points.map(p => p[1])).size;
  return Math.min(436 / span(points), 174 / height);
}

export function turn(points: Vec3[], degrees: number): Vec3[] {
  const angle = degrees * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  return points.map(([x, y, z]) => [x * c + z * s, y, z * c - x * s]);
}

export function project(chain: Chain, degrees: number, scale: number) {
  const view = turn(chain.view, degrees);
  const horizontal = bounds(view.map(p => p[0]));
  const vertical = bounds(view.map(p => p[1]));
  const depth = bounds(view.map(p => p[2]));
  const points = view.map(([x, y, z], i) => ({
    position: chain.positions[i],
    x: 240 + (x - horizontal.mid) * scale,
    y: 106 - (y - vertical.mid) * scale,
    shade: 0.65 + 0.7 * (z - depth.mid) / (depth.size || 1),
  }));
  const links = points.slice(1).flatMap((b, i) => {
    const a = points[i];
    return b.position === a.position + 1 ? [{ a, b, shade: (a.shade + b.shade) / 2 }] : [];
  }).sort((a, b) => a.shade - b.shade);
  const projected = span(view.map(([x, y]) => [x, y, 0]));
  return { points, links, projected, ruler: 5 * scale };
}
