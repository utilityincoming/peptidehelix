import { ensemble } from './ensemble';

const { models, central, sites } = ensemble();
export const total = models.length;
export const representative = central + 1;
const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;
const distance = (m: number[][], i: number) =>
  Math.hypot(...m[i].map((x, j) => x - m[i + 1][j]));

export const project = (m: number[][]) =>
  m.map(([x, y]) => [+(360 + x * 10).toFixed(2), +(130 - y * 10).toFixed(2)]);
export const traces = models.map(project);
export const points = (trace: number[][]) => trace.map(p => p.join(',')).join(' ');

export function average(count: number) {
  if (!Number.isInteger(count) || count < 1 || count > total) throw new Error('Invalid model count');
  const selected = models.slice(0, count);
  const coordinates = sites.map((_, i) =>
    [0, 1, 2].map(k => mean(selected.map(m => m[i][k]))));
  const pairs = sites.slice(0, -1).map(({ position }, i) => {
    const lengths = selected.map(m => distance(m, i));
    const length = distance(coordinates, i);
    const typical = mean(lengths);
    const min = Math.min(...lengths);
    return {
      position, typical, length, min, max: Math.max(...lengths),
      actual: distance(models[central], i),
      loss: typical - length,
      below: length < min - 1e-9,
    };
  });
  return { trace: project(coordinates), pairs, below: pairs.filter(p => p.below).length };
}

export const full = average(total);
export const shortest = full.pairs.reduce((a, b) => a.length < b.length ? a : b);
