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
  const thr = plate.atoms.filter(a => a.position === 13);
  const ser = plate.atoms.filter(a => a.position === 14);
  expect(thr.every(a => a.alt !== '')).toBe(true);
  expect(ser.filter(a => a.alt).map(a => a.name)).toEqual(['H', 'H']);
  expect(ser.find(a => a.name === 'CA')?.occupancy).toBe(1);
  for (const pair of [thr.filter(a => a.name === 'CA'), ser.filter(a => a.name === 'H')]) {
    expect(pair.map(a => [a.alt, a.occupancy]).sort()).toEqual([['A', 0.3], ['B', 0.7]]);
  }
  expect(plate.atoms.find(a => a.position === 26 && a.name === 'NZ')?.xyz).toEqual([1.735, 46.134, 20.985]);
});
