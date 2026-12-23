import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { checkDataset } from '../../src/lib/integrity';

const load = (slug: string) => parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8'));
const seed = () => ['glp-1', 'semaglutide', 'bpc-157'].map((slug) => ({ slug, data: load(slug) }));
const families = () => [{ slug: 'glp-1', data: parse(readFileSync('src/content/families/glp-1.yaml', 'utf8')) }];
const mutate = (slug: string, fn: (d: any) => void) => {
  const all = seed();
  fn(all.find((x) => x.slug === slug)!.data);
  return checkDataset(all, families());
};
const msgs = (r: ReturnType<typeof checkDataset>) => r.errors.map((e) => e.message).join('\n');

describe('seed data', () => {
  it('passes with no errors or warnings', () => {
    const r = checkDataset(seed(), families());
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
  it('nonexistent derivedFrom', () => expect(msgs(mutate('semaglutide', (d) => (d.derivedFrom.slug = 'nope')))).toMatch(/derivedFrom "nope" does not exist/));
  it('nonexistent comparedTo', () => expect(msgs(mutate('bpc-157', (d) => (d.comparedTo = [{ slug: 'nope', reason: 'x', citation: d.sequenceCitation }])))).toMatch(/comparedTo "nope" does not exist/));
  it('nonexistent family', () => expect(msgs(mutate('bpc-157', (d) => (d.family = 'ghost')))).toMatch(/family "ghost" does not exist/));
  it('circular derivedFrom', () => expect(msgs(mutate('glp-1', (d) => (d.derivedFrom = { slug: 'semaglutide', citation: d.sequenceCitation })))).toMatch(/circular derivedFrom chain/));
  it('uncited sequence difference', () => expect(msgs(mutate('semaglutide', (d) => d.modifications.splice(2, 1)))).toMatch(/first difference at residue 34/));
  it('extra residue without extension', () => expect(msgs(mutate('semaglutide', (d) => (d.sequence += 'G')))).toMatch(/every sequence difference needs a cited modification/));
  it('substitution without a parent', () => expect(msgs(mutate('semaglutide', (d) => (d.derivedFrom = null)))).toMatch(/need a derivedFrom parent/));
  it('both derivedFrom and comparedTo', () => expect(msgs(mutate('semaglutide', (d) => (d.comparedTo = [{ slug: 'glp-1', reason: 'x', citation: d.sequenceCitation }])))).toMatch(/both derivedFrom and comparedTo/));
  it('position out of range', () => expect(msgs(mutate('semaglutide', (d) => (d.modifications[1].position = 99)))).toMatch(/outside 7-37/));
  it('substitution "from" disagrees with parent', () => expect(msgs(mutate('semaglutide', (d) => (d.modifications[0].from = 'G')))).toMatch(/parent residue is A, not G/));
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

describe('record history', () => {
  it.each([
    ['changes', undefined], ['changes', []], ['changes', [{ date: '2025-02-29', note: 'Invalid day.' }]],
    ['changes', [{ date: '2025-02-28', note: 'x'.repeat(121) }]],
    ['lastUpdated', undefined], ['lastUpdated', '2999-01-01'], ['lastUpdated', '2025-02-29'],
  ])('rejects invalid %s (%j)', (key, value) => {
    expect(msgs(mutate('glp-1', d => { d[key] = value; }))).toContain(key);
  });
  it('keeps the fact-check date independent and no later than the update', () => {
    const withDate = (factChecked: string) => mutate('glp-1', d => Object.assign(d, { factChecked, lastUpdated: '2025-01-01' }));
    expect(msgs(withDate('2025-01-02'))).toContain('factChecked');
    expect(withDate('2025-01-01').errors).toEqual([]);
  });
});
