import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import coordinates from '../../src/lib/4apd.json';
import { ensemble, fit } from '../../src/lib/ensemble';

it('preserves all 20 traces and matches the atlas reference exactly', () => {
  const atoms = readFileSync('public/structures/4apd-A.pdb', 'utf8').split('\n')
    .filter(l => l.startsWith('ATOM  ') && l.slice(12, 16).trim() === 'CA');
  expect(coordinates[0]).toEqual(atoms.map(l => [30, 38, 46].map(i => Number(l.slice(i, i + 8)))));
  expect(new Set(coordinates.map(m => JSON.stringify(m))).size).toBe(20);
  for (const m of coordinates) {
    expect(m).toHaveLength(31);
    expect(m.flat().every(Number.isFinite)).toBe(true);
  }
});

it('removes translation and rotation without rescaling', () => {
  const ref = coordinates[0];
  const aligned = fit(ref.map(([x, y, z]) => [y + 3, -x, z - 4]), ref);
  const original = fit(ref, ref);
  aligned.flat().forEach((x, i) => expect(x).toBeCloseTo(original.flat()[i], 6));
});

it('reports full 3D spread and common-frame mean RMSD', () => {
  const { sites, scores, central } = ensemble();
  expect(central + 1).toBe(8);
  expect(scores[central]).toBeCloseTo(4.61047, 4);
  expect(sites[0].spread).toBeCloseTo(6.57, 2);
  expect(sites[22].spread).toBeCloseTo(2.17, 2);
});
