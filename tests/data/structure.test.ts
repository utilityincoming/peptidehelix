import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { expect, it } from 'vitest';
import { checkStructure } from '../../scripts/check-structure';
import { compoundSchema } from '../../src/lib/schema';
import { facetsOf } from '../../src/lib/facets';
import { label, structureLabel } from '../../src/lib/structure';

const fixture = compoundSchema.parse({
  ...parse(readFileSync('src/content/compounds/bpc-157.yaml', 'utf8')),
  structure: {
    source: 'predicted', file: '/structures/fixture.pdb', model: 'AlphaFold', confidence: 'pLDDT 91',
    citation: { source: 'other', id: 'fixture', url: 'https://example.org/fixture' },
  },
});

it('uses the prediction and its confidence for the fixture record', () => {
  expect(facetsOf({ id: 'fixture', data: fixture, collection: 'compounds' }).structure).toBe('predicted');
  expect(structureLabel(fixture.structure)).toBe('Predicted (AlphaFold, pLDDT 91)');
  expect(label('experimental', { pdb: '4ZGM' })).toBe('Experimental (PDB 4ZGM)');
  expect(label('sequence')).toBe('Sequence only');
  expect(label('none')).toBe('No structure available');
  expect(() => label('experimental')).toThrow(/pdb/);
  expect(() => label('predicted')).toThrow(/model/);
  expect(() => label('predicted', { model: 'test', confidence: ' ' })).toThrow(/confidence/);
});

it.each([
  '<span class="badge">PDB 4ZGM</span>', '<span class="structure-label">Unknown</span>', '<span data-structure>',
  'deposited', '<div data-structure="other">', '<span class="structure-tag">',
  '<span>● Experimental (PDB 1ABC)</span>', '<StructureBadge state="experimental" size="sm" />',
])('rejects %s', markup => expect(checkStructure('test.astro', markup).length).toBeGreaterThan(0));

it('checks the rendered PDB value even for spread props', () => {
  expect(checkStructure('record.html', '<span class="structure-badge" data-structure="experimental">').join()).toMatch(/pdb/);
});
