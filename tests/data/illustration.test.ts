import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { expect, it } from 'vitest';
import { compoundSchema } from '../../src/lib/schema';
import { illustration } from '../../src/lib/illustration';
import { orientedChain } from '../../src/lib/featured-trace';

const record = compoundSchema.parse(parse(readFileSync('src/content/compounds/semaglutide.yaml', 'utf8')));
const plate = illustration(record);

it('matches the atlas backbone and leaves unresolved positions empty', () => {
  expect(plate.trace.map(a => a.position)).toEqual(orientedChain(record).positions);
  expect(plate.missing.map(s => s.label)).toEqual(['His7', 'Aib8', 'Glu9']);
  expect(plate.counts).toEqual({ trace: 28, heavy: 216, all: 423 });
  expect(plate.atoms.every(a => a.position >= 10 && a.position <= 37)).toBe(true);
});

it('keeps both alternate locations and preserves the original lysine coordinates', () => {
  expect(plate.alternatives.map(s => s.label)).toEqual(['Thr13', 'Ser14']);
  for (const site of plate.alternatives) {
    const ca = plate.atoms.filter(a => a.name === 'CA' && a.position === site.position);
    expect(ca.map(a => a.occupancy).sort()).toEqual([0.3, 0.7]);
    expect(new Set(ca.map(a => a.alt))).toEqual(new Set(['A', 'B']));
  }
  expect(plate.atoms.find(a => a.position === 26 && a.name === 'NZ')?.xyz).toEqual([1.735, 46.134, 20.985]);
});
