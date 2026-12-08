import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { checkDataset } from '../../src/lib/integrity';

const load = (slug: string) => parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8'));
const seed = () => ['glp-1', 'semaglutide', 'bpc-157'].map((slug) => ({ slug, data: load(slug) }));
const mutate = (slug: string, fn: (d: any) => void) => {
  const all = seed();
  fn(all.find((x) => x.slug === slug)!.data);
  return checkDataset(all);
};
const msgs = (r: ReturnType<typeof checkDataset>) => r.errors.map((e) => e.message).join('\n');

describe('seed data', () => {
  it('passes with no errors or warnings', () => {
    const r = checkDataset(seed());
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });
});

describe('integrity rules fail the build', () => {
  it('unknown key', () => expect(msgs(mutate('glp-1', (d) => (d.dose = 'x')))).toMatch(/Unrecognized key/));
  it('unknown nested key', () => expect(msgs(mutate('glp-1', (d) => (d.structure.extra = 1)))).toMatch(/Unrecognized key/));
  it('missing sequence citation', () => expect(msgs(mutate('glp-1', (d) => delete d.sequenceCitation))).toMatch(/sequenceCitation/));
  it('missing modification citation', () => expect(msgs(mutate('semaglutide', (d) => delete d.modifications[0].citation))).toMatch(/modifications\.0\.citation/));
  it('missing structure citation', () => expect(msgs(mutate('glp-1', (d) => delete d.structure.citation))).toMatch(/structure\.citation/));
  it('pdb without id', () => expect(msgs(mutate('glp-1', (d) => delete d.structure.id))).toMatch(/structure\.id/));
  it('nonexistent parent', () => expect(msgs(mutate('semaglutide', (d) => (d.parent = 'nope')))).toMatch(/parent "nope" does not exist/));
  it('position out of range', () => expect(msgs(mutate('semaglutide', (d) => (d.modifications[1].position = 99)))).toMatch(/outside 7-37/));
  it('substitution "from" disagrees with parent', () => expect(msgs(mutate('semaglutide', (d) => (d.modifications[0].from = 'G')))).toMatch(/parent residue at 8 is A/));
  it('cited formula mismatch', () => expect(msgs(mutate('bpc-157', (d) => (d.formula.value = 'C62H98N16O21')))).toMatch(/computed C62H98N16O22/));
  it('invalid sequence', () => expect(msgs(mutate('bpc-157', (d) => (d.sequence = 'GEPXPG')))).toMatch(/sequence/));
});

describe('mass deviation warns, does not fail', () => {
  it('warns above 0.05%', () => {
    const r = mutate('bpc-157', (d) => (d.citedMasses[0].value = 1421));
    expect(r.errors).toEqual([]);
    expect(r.warnings[0].message).toMatch(/average mass/);
  });
});
