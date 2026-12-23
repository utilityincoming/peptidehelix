import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { expect, it } from 'vitest';
import { alignFamily, needlemanWunsch } from '../../src/lib/align';
import { compoundSchema } from '../../src/lib/schema';
import { structureFile } from '../../src/lib/compound';

const load = (s: string) => compoundSchema.parse(parse(readFileSync(`src/content/compounds/${s}.yaml`, 'utf8')));
const cite = { source: 'other' as const, id: 't', url: 'https://example.org/' };
const mk = (sequence: string, start = 1) => compoundSchema.parse({
  lastUpdated: '2025-01-01', changes: [{ date: '2025-01-01', note: 'Test sequence.' }],
  name: sequence, title: 'x', description: 'x', class: 'x', sequence, sequenceCitation: cite, numbering: { start },
  structure: { source: 'none' }, helix: { relevant: false, note: 'x' }, references: [cite], summary: 'x',
    prose: { references: 1, why: 'x', modifications: [{ position: null, heading: 'x', text: 'x' }], status: 'x' },
});

it('aligns semaglutide to GLP-1 by 7-37 numbering', () => {
  const glp = { slug: 'glp-1', data: load('glp-1'), sharesNumbering: true };
  const { columns, rows } = alignFamily(glp, [glp, { slug: 'semaglutide', data: load('semaglutide'), sharesNumbering: true }]);
  expect(columns[0].label).toBe('7');
  expect(columns.at(-1)!.label).toBe('37');
  const subs = rows[1].cells.map((c, i) => [c, columns[i]] as const).filter(([c]) => c.kind === 'substitution').map(([c, col]) => `${col.label}${c.residue}`);
  expect(subs).toEqual(['8[Aib]', '34R']);
  expect(rows[1].cells[columns.findIndex((c) => c.label === '26')].mods).toEqual(['lipidation']);
  expect(rows[0].cells.every((c) => c.kind === 'same')).toBe(true);
});

it('needlemanWunsch: identical, gap in middle, terminal overhang', () => {
  expect(needlemanWunsch([...'ABC'], [...'ABC'])).toEqual([[0, 0], [1, 1], [2, 2]]);
  expect(needlemanWunsch([...'ABCD'], [...'ABD'])).toEqual([[0, 0], [1, 1], [2, null], [3, 2]]);
  expect(needlemanWunsch([...'ABC'], [...'ABCEE'])).toEqual([[0, 0], [1, 1], [2, 2], [null, 3], [null, 4]]);
});

it('pairwise rows get gaps and insertion columns for different lengths', () => {
  const ref = { slug: 'r', data: mk('HGEGTF', 7), sharesNumbering: true };
  const other = { slug: 'o', data: mk('HGEGTFPSSK', 1), sharesNumbering: false };
  const { columns, rows } = alignFamily(ref, [ref, other]);
  expect(columns.filter((c) => c.refNumber === null)).toHaveLength(4);
  expect(rows[1].method).toBe('pairwise');
  expect(rows[0].cells.slice(-4).every((c) => c.kind === 'gap')).toBe(true);
  expect(rows[1].cells.slice(-4).every((c) => c.kind === 'insertion')).toBe(true);
  expect(rows[1].identity).toBe(1);
});

it('numbering rows place C-terminal extensions after the reference end', () => {
  const ref = { slug: 'r', data: mk('HAEG', 7), sharesNumbering: true };
  const ext = { slug: 'e', data: mk('HAEGKK', 7), sharesNumbering: true };
  const { columns, rows } = alignFamily(ref, [ref, ext]);
  expect(columns.map((c) => c.label)).toEqual(['7', '8', '9', '10', '', '']);
  expect(rows[1].cells.slice(4).map((c) => c.kind)).toEqual(['insertion', 'insertion']);
});

it('maps structures to served files', () => {
  expect(structureFile(load('glp-1').structure)).toBe('/structures/6x18-P.pdb');
  expect(structureFile(load('semaglutide').structure)).toBe('/structures/4zgm-B.pdb');
  expect(structureFile(load('bpc-157').structure)).toBeNull();
});
