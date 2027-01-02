import { expect, it } from 'vitest';
import { auditCitations } from '../../src/lib/citation-audit';
import snapshot from '../../src/lib/pdb-citations.json';
import recorded from '../../src/lib/citation-discrepancies.json';
import papers from '../../src/lib/publications.json';
import releases from '../../src/lib/pdb-releases.json';

type Primary = { title: string; journal: string; authors: string[]; year: number | null; doi: string | null; pmid: string | null };
const archive = (id: string, change: Partial<Primary>) => ({
  ...snapshot, entries: snapshot.entries.map(e => e.id === id ? { ...e, primary: { ...e.primary, ...change } } : e),
});

it('covers every PDB entry and keeps depositions apart from papers', () => {
  const { results, discrepancies } = auditCitations();
  expect(results.map(r => r.id)).toEqual(releases.map(r => r.id));
  expect(results.filter(r => r.kind === 'deposition').map(r => r.id)).toEqual(releases.filter(r => !r.publication).map(r => r.id));
  expect(discrepancies).toHaveLength(recorded.length);
});

it.each([
  ['DOI', { doi: '10.1016/other' }], ['PMID', { pmid: '1' }], ['PMID', { pmid: null }], ['title', { title: 'Other' }],
  ['journal', { journal: 'Other' }], ['year', { year: 1999 }], ['authors', { authors: ['Other, A.'] }],
])('rejects an unrecorded %s difference', (field, change) => {
  expect(() => auditCitations({ snapshot: archive('6X18', change) })).toThrow('PDB 6X18 · unrecorded ' + field + ' difference');
});

it('ignores letter case in DOIs only', () => {
  const primary = snapshot.entries.find(e => e.id === '6X18')!.primary;
  expect(() => auditCitations({ snapshot: archive('6X18', { doi: primary.doi!.toUpperCase() }) })).not.toThrow();
  expect(() => auditCitations({ snapshot: archive('6X18', { title: primary.title.toUpperCase() }) })).toThrow(/title/);
});

it('reports an entry that changes between unpublished and published', () => {
  expect(() => auditCitations({ snapshot: archive('9N0E', { journal: 'Nature', year: 2026, doi: '10.1038/x' }) }))
    .toThrow(/9N0E · unrecorded publication status/);
  expect(() => auditCitations({ snapshot: archive('6X18', { journal: 'To Be Published', year: null, doi: null, pmid: null }) }))
    .toThrow(/6X18 · unrecorded publication status/);
  expect(() => auditCitations({ snapshot: archive('9N0E', { doi: '10.1038/x' }) })).toThrow(/"To be published" but gives/);
});

it('rejects missing, outdated, altered and repeated discrepancy records', () => {
  expect(() => auditCitations({ recorded: recorded.slice(1) })).toThrow(/1PLW · unrecorded DOI/);
  const { doi } = papers.find(p => p.pmid === '14990485')!;
  expect(() => auditCitations({ snapshot: archive('1PLW', { doi }) })).toThrow(/1PLW · recorded DOI discrepancy no longer matches/);
  expect(() => auditCitations({ recorded: recorded.map(r => ({ ...r, rcsb: 'Other' })) })).toThrow(/unrecorded/);
  expect(() => auditCitations({ recorded: [...recorded, recorded[0]] })).toThrow(/recorded twice/);
});

it('rejects stored metadata that does not cover exactly the atlas entries', () => {
  expect(() => auditCitations({ snapshot: { ...snapshot, entries: snapshot.entries.slice(1) } })).toThrow(/no stored RCSB metadata/);
  expect(() => auditCitations({ rows: releases.slice(1) as never })).toThrow(/without an atlas entry: 1C98/);
});
