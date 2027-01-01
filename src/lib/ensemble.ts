import coordinates from './4apd.json';

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const center = (points: number[][]) => points[0].map((_, k) => mean(points.map(p => p[k])));
const subtract = (p: number[], q: number[]) => p.map((v, i) => v - q[i]);
const squared = (p: number[], q: number[]) => subtract(p, q).reduce((s, v) => s + v * v, 0);
const centered = (points: number[][]) => {
  const origin = center(points);
  return points.map(p => subtract(p, origin));
};

// Cyclic least squares. Each plane rotation maximises the dot product
// with the fixed reference. Only translations and proper rotations.
export function fit(points: number[][], reference: number[][]) {
  const moving = centered(points);
  const target = centered(reference);
  for (let pass = 0; pass < 500; pass++) {
    let change = 0;
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
      let dot = 0, cross = 0;
      moving.forEach((p, k) => {
        dot += p[i] * target[k][i] + p[j] * target[k][j];
        cross += p[i] * target[k][j] - p[j] * target[k][i];
      });
      const angle = Math.atan2(cross, dot);
      change = Math.max(change, Math.abs(angle));
      const c = Math.cos(angle), s = Math.sin(angle);
      for (const p of moving) {
        const x = p[i], y = p[j];
        p[i] = c * x - s * y;
        p[j] = s * x + c * y;
      }
    }
    if (change < 1e-10) return moving;
  }
  throw new Error('4APD fit did not converge');
}

export function ensemble(reference = coordinates[0]) {
  const models = coordinates.map(m => fit(m, reference));
  const sites = models[0].map((_, i) => {
    const points = models.map(m => m[i]);
    const average = center(points);
    const distances = points.map(p => Math.sqrt(squared(p, average)));
    return { position: i + 7, distances, spread: Math.sqrt(mean(distances.map(d => d * d))) };
  });
  // In this shared frame, no second pairwise fit.
  const scores = models.map((m, i) => mean(models.filter((_, j) => j !== i)
    .map(other => Math.sqrt(mean(m.map((p, j) => squared(p, other[j])))))));
  const central = scores.indexOf(Math.min(...scores));
  return { models, sites, scores, central };
}
