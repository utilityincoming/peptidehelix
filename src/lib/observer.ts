import { ensemble } from './ensemble';

// Keep each anchor in its model-1 orientation for a stable camera.
// Each call still fits the original coordinates, never the previous view.
export const baseline = ensemble();

export function anchored(index: number) {
  if (!Number.isInteger(index) || !baseline.models[index]) throw new Error('Unknown model');
  return index === 0 ? baseline : ensemble(baseline.models[index]);
}

export function survey() {
  const frames = baseline.models.map((_, i) => anchored(i));
  // Row i already contains every model independently fitted to i.
  // Its diagonal score is i's mean pairwise RMSD.
  const pairwise = frames.map((frame, i) => frame.scores[i]);
  const best = pairwise.indexOf(Math.min(...pairwise));
  const votes = frames.map((_, i) => frames.filter(f => f.central === i).length);
  const radius = (k: number) => Math.max(...frames.map(f =>
    Math.max(...f.models.flatMap(m => m.map(p => Math.abs(p[k]))))));
  const scale = Math.min(330 / radius(0), 132 / radius(1));
  return { frames, pairwise, best, votes, scale };
}

export function project(model: number[][], scale: number) {
  return model.map(([x, y]) => [+(360 + x * scale).toFixed(2), +(150 - y * scale).toFixed(2)]);
}
