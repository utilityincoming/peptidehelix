import { expect, it } from 'vitest';
import { applyDerivation, checkDerivation } from '../../src/lib/lineage';
import { compoundSchema } from '../../src/lib/schema';

const cite = { source: 'other' as const, id: 'test', url: 'https://example.org/' };
const mk = (sequence: string, mods: object[] = [], start = 1) =>
  compoundSchema.parse({
    lastUpdated: '2025-01-01', changes: [{ date: '2025-01-01', note: 'Test sequence.' }],
    name: 'x', title: 'x', description: 'x', class: 'x', sequence, sequenceCitation: cite, numbering: { start }, modifications: mods,
    structure: { source: 'none' }, helix: { relevant: false, note: 'x' }, references: [cite], summary: 'x',
    prose: { references: 1, why: 'x', modifications: [{ position: null, heading: 'x', text: 'x' }], status: 'x' },
  });

it('deletion + C-terminal extension (lixisenatide-style)', () => {
  const parent = mk('HGSDP');
  const child = mk('HGSDKKK', [
    { position: 5, type: 'deletion', from: 'P', description: 'x', citation: cite },
    { position: 5, type: 'extension', residues: 'KKK', description: 'x', citation: cite },
  ]);
  expect(checkDerivation(parent, child)).toEqual([]);
});
it('N-terminal extension', () => {
  expect(checkDerivation(mk('GSD', [], 2), mk('HGSD', [{ position: 1, type: 'extension', residues: 'H', description: 'x', citation: cite }], 1))).toEqual([]);
});
it('identical sequence with no modifications (exenatide-style)', () => {
  expect(checkDerivation(mk('HGEG'), mk('HGEG'))).toEqual([]);
});
it('cited internal deletion leaves a gap in the shared numbering (des-Pro38 style)', () => {
  const r = applyDerivation(mk('HGSDP'), mk('HGDP', [{ position: 3, type: 'deletion', from: 'S', description: 'x', citation: cite }]));
  expect(r.ok && r.tokens.map((x) => x.n)).toEqual([1, 2, 4, 5]);
});
it('substitution after an internal deletion reads the child residue at the shared number', () => {
  const child = mk('HGDA', [
    { position: 3, type: 'deletion', from: 'S', description: 'x', citation: cite },
    { position: 5, type: 'substitution', from: 'P', description: 'x', citation: cite },
  ]);
  expect(checkDerivation(mk('HGSDP'), child)).toEqual([]);
});
it('N-terminal truncation renumbered onto the parent (melanotan-II style)', () => {
  // The child keeps the parent's numbers 2-4, so a substitution at 2 must read the child's first residue.
  const child = mk('KSD', [
    { position: 1, type: 'deletion', from: 'H', description: 'x', citation: cite },
    { position: 2, type: 'substitution', from: 'G', description: 'x', citation: cite },
    { position: 5, type: 'deletion', from: 'P', description: 'x', citation: cite },
  ], 2);
  expect(checkDerivation(mk('HGSDP'), child)).toEqual([]);
});
it('rejects a substitution whose parent residue does not match after an N-terminal truncation', () => {
  const child = mk('KSD', [
    { position: 1, type: 'deletion', from: 'H', description: 'x', citation: cite },
    { position: 2, type: 'substitution', from: 'S', description: 'x', citation: cite },
    { position: 5, type: 'deletion', from: 'P', description: 'x', citation: cite },
  ], 2);
  expect(applyDerivation(mk('HGSDP'), child).ok).toBe(false);
});
it('rejects a deletion whose residue does not match', () => {
  const r = applyDerivation(mk('HGSDP'), mk('HGDP', [{ position: 3, type: 'deletion', from: 'G', description: 'x', citation: cite }]));
  expect(r.ok).toBe(false);
});
it('rejects an extension that is not at a terminus', () => {
  const r = applyDerivation(mk('HGSDP'), mk('HGKSDP', [{ position: 3, type: 'extension', residues: 'K', description: 'x', citation: cite }]));
  expect(r.ok).toBe(false);
});
