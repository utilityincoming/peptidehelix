import { expect, it } from 'vitest';
import coordinates from '../../src/lib/4apd.json';
import { average, full, representative, shortest, total, traces } from '../../src/lib/average';

it('starts from a single intact trace and rejects invalid subsets', () => {
  expect(average(1).trace).toEqual(traces[0]);
  expect(average(1).pairs.every(p => p.loss === 0 && !p.below)).toBe(true);
  for (const n of [0, -1, 2.5, NaN, total + 1]) expect(() => average(n)).toThrow();
});

it('preserves the original mean lengths and the triangle inequality for every prefix', () => {
  for (let n = 1; n <= total; n++) {
    average(n).pairs.forEach((p, i) => {
      const lengths = coordinates.slice(0, n).map(m =>
        Math.hypot(...m[i].map((x, k) => x - m[i + 1][k])));
      expect(p.typical).toBeCloseTo(lengths.reduce((a, b) => a + b) / n, 9);
      expect(p.length).toBeLessThanOrEqual(p.typical + 1e-9);
      expect(p.max).toBeLessThan(4);
    });
  }
});

it('reproduces the full ensemble and the Ser14–Asp15 example', () => {
  expect(full.below).toBe(30);
  expect(representative).toBe(8);
  expect(shortest.position).toBe(14);
  expect(shortest.typical).toBeCloseTo(3.806755, 5);
  expect(shortest.length).toBeCloseTo(0.571885, 5);
  expect(shortest.actual).toBeCloseTo(3.80381, 5);
});
