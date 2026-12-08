import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { expect, it } from 'vitest';
import { alignLineage } from '../../src/lib/align';
import { compoundSchema } from '../../src/lib/schema';

const load = (s: string) => compoundSchema.parse(parse(readFileSync(`src/content/compounds/${s}.yaml`, 'utf8')));

it('aligns semaglutide to GLP-1 by 7-37 numbering', () => {
  const { numbers, rows } = alignLineage([
    { slug: 'glp-1', data: load('glp-1'), depth: 0 },
    { slug: 'semaglutide', data: load('semaglutide'), depth: 1 },
  ]);
  expect(numbers[0]).toBe(7);
  expect(numbers.at(-1)).toBe(37);
  const sema = rows[1].cells;
  const subs = sema.filter((c) => c.kind === 'substitution').map((c) => `${c.number}${c.residue}`);
  expect(subs).toEqual(['8[Aib]', '34R']);
  expect(sema.find((c) => c.number === 26)!.mods).toEqual(['lipidation']);
  expect(rows[0].cells.every((c) => c.kind === 'same')).toBe(true);
});

import { structureFile } from '../../src/lib/compound';
it('maps structures to served files', () => {
  expect(structureFile(load('glp-1').structure)).toBe('/structures/6x18-P.pdb');
  expect(structureFile(load('semaglutide').structure)).toBe('/structures/4zgm-B.pdb');
  expect(structureFile(load('bpc-157').structure)).toBeNull();
});
