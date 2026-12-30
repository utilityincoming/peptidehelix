import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { derive } from '../../src/lib/compound';
import { numberReferences, citationDownloads } from '../../src/lib/references';
import { compoundJsonLd } from '../../src/lib/seo/jsonld';
import { abs } from '../../src/lib/seo/site';
import { citationErrors } from '../../src/lib/citations';
import { claimsOf, coverageOf } from '../../src/lib/coverage';
import { checkDataset } from '../../src/lib/integrity';
import { RULES } from '../../src/lib/rules';
import { demonstrate } from '../../src/lib/rules-demo';
import { compoundSchema, familySchema, type Citation } from '../../src/lib/schema';

const load = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.yaml'))
  .map((f) => ({ slug: basename(f, '.yaml'), data: parse(readFileSync(`${dir}/${f}`, 'utf8')) }));
const records = load('src/content/compounds');
const families = load('src/content/families');

describe('published rules', () => {
  it('the unbroken dataset passes', () => expect(checkDataset(records, families).errors).toEqual([]));
  for (const rule of RULES) {
    it(`${rule.id} fails the build`, () => expect(demonstrate(rule, records, families).length).toBeGreaterThan(0));
  }
});

describe('citation format', () => {
  const doi = (id: string, url = `https://doi.org/${id}`): Citation => ({ source: 'doi', id, url });
  it('accepts registry formats', () => {
    const ok: Citation[] = [
      doi('10.1021/acs.jmedchem.5b00726'),
      doi('10.1016/0928-4257(93)90038-u'),
      { source: 'pmid', id: '14499707', url: 'https://pubmed.ncbi.nlm.nih.gov/14499707/' },
      { source: 'pdb', id: '4ZGM', url: 'https://www.rcsb.org/structure/4ZGM' },
      { source: 'uniprot', id: 'Q9HCQ7', url: 'https://www.uniprot.org/uniprotkb/Q9HCQ7/entry' },
      { source: 'pubchem', id: 'CID 73587 (GHK peptide)', url: 'https://pubchem.ncbi.nlm.nih.gov/compound/73587' },
    ];
    for (const c of ok) expect(citationErrors(c), c.id).toEqual([]);
  });
  it('binds ChEMBL accessions and DOI types to their registry URLs', () => {
    const source = records.find(r => r.slug === 'retatrutide')!.data.sequenceCitation;
    expect(citationErrors(source)).toEqual([]);
    expect(citationErrors({ ...source, url: source.url.replace('CHEMBL5095485', 'CHEMBL3735690') })).toHaveLength(1);
    expect(citationErrors({ ...doi('10.1021/acs.jmedchem.5b00726'), source: 'other' })).toHaveLength(1);
  });
  it('rejects broken DOIs', () => {
    for (const id of ['10.1021', '10.1021/', '11.1021/abc', 'doi:10.1021/abc', 'https://doi.org/10.1021/abc', '10.1021/abc.', '10.1021/a b']) {
      expect(citationErrors(doi(id, 'https://doi.org/x')).join(), id).toMatch(/malformed DOI/);
    }
  });
  it('rejects links that open something else', () => {
    expect(citationErrors(doi('10.1021/abc', 'https://doi.org/10.1021/abcd')).join()).toMatch(/does not open/);
    expect(citationErrors({ source: 'pdb', id: '4ZGM', url: 'https://www.rcsb.org/structure/6X18' }).join()).toMatch(/does not open/);
    expect(citationErrors({ source: 'fda-label', id: 'Label', url: 'https://dailymed.nlm.nih.gov/dailymed/' }).join()).toMatch(/no DailyMed set ID/);
  });
});

describe('record provenance', () => {
  const slug = 'semaglutide';
  const c = compoundSchema.parse(records.find(r => r.slug === slug)!.data);
  const url = abs('/compounds/' + slug);
  const refs = numberReferences(c).list;
  it('marks up only visible sources and identifies journal citations conservatively', () => {
    const node = compoundJsonLd(c, derive(c), url, c.summary);
    const works = node.subjectOf as { url: string; '@type': string }[];
    expect(works.map(w => w.url)).toEqual(refs.map(r => r.citation.url));
    if (c.structure.source !== 'pdb') throw new Error('Expected a PDB record');
    const paper = c.structure.citation.url;
    expect(works.find(w => w.url === paper)?.['@type']).toBe('ScholarlyArticle');
    expect(works.find(w => w.url === c.sequenceCitation.url)?.['@type']).toBe('CreativeWork');
  });
  it('keeps the record URL and source numbering in downloads', () => {
    const [bib, ris, csv] = citationDownloads(slug, c.name, url, refs);
    expect(bib.value).toContain(url);
    expect(ris.value).toContain('UR  - ' + url);
    for (const ref of refs) expect(csv.value.split('\r\n')[ref.n]).toContain(ref.citation.url);
  });
});

describe('coverage', () => {
  const compounds = records.map((r) => compoundSchema.parse(r.data));
  const fams = families.map((f) => familySchema.parse(f.data));
  it('counts the published dataset', () => {
    const c = coverageOf(compounds, fams);
    expect(c.compounds).toBe(records.length);
    expect(c.families).toBe(families.length);
    expect(c.uncited).toBe(0);
    expect(c.byKind.reduce((n, k) => n + k.claims, 0)).toBe(c.claims);
    expect(c.sources).toBeLessThan(c.citations);
  });
  it('counts a missing citation instead of assuming zero', () => {
    const broken = structuredClone(compounds.find((c) => c.name === 'Semaglutide')!);
    delete broken.numbering.citation;
    expect(claimsOf(broken).filter((x) => !x.citation)).toHaveLength(1);
    expect(coverageOf([broken], fams).uncited).toBe(1);
  });
});
