import { expect, it } from 'vitest';
import { anchored, project, survey } from '../../src/lib/observer';
import { ensemble } from '../../src/lib/ensemble';
import coordinates from '../../src/lib/4apd.json';

const { frames, votes, pairwise, best, scale } = survey();

it('preserves the original study and reproduces every reference choice', () => {
  expect(frames[0]).toEqual(ensemble());
  expect(votes).toEqual([1, 1, 0, 0, 0, 0, 3, 12, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  expect(frames[5].central).toBe(1);
  expect(frames[5].sites[0].spread).toBeCloseTo(7.33, 2);
  expect(best).toBe(7);
  expect(pairwise[best]).toBeCloseTo(4.365635, 5);
  expect(() => anchored(20)).toThrow();
  expect(() => anchored(-1)).toThrow();
});

it('preserves scores under camera rotation and fits every trace inside one scale', () => {
  frames.forEach((f, i) => {
    const raw = ensemble(coordinates[i]);
    raw.scores.forEach((s, j) => expect(f.scores[j]).toBeCloseTo(s, 7));
    for (const m of f.models) {
      expect(project(m, scale).every(([x, y]) => x >= 30 && x <= 690 && y >= 18 && y <= 282)).toBe(true);
    }
  });
});

it('gives symmetric distances for independent pair fits', () => {
  const distance = (i: number, j: number) => {
    const m = frames[i].models;
    const fixed = m[i].flat();
    return Math.sqrt(m[j].flat().reduce((s, x, k) => s + (x - fixed[k]) ** 2, 0) / m[i].length);
  };
  frames.forEach((_, i) => {
    const distances = frames.map((_, j) => distance(i, j));
    distances.forEach((d, j) => expect(d).toBeCloseTo(distance(j, i), 7));
    expect(pairwise[i]).toBeCloseTo(distances.reduce((a, b) => a + b) / (frames.length - 1), 7);
  });
});
