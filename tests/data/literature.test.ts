import { expect, it } from 'vitest';
import { literature } from '../../src/lib/literature';
import publications from '../../src/lib/publications.json';
import releases from '../../src/lib/pdb-releases.json';
import { bibliography } from '../../src/lib/ui/bibliography';

it('joins every primary citation exactly once and excludes unlisted publications', () => {
  expect(literature().flatMap(p => p.ids).sort()).toEqual(releases.filter(r => r.publication).map(r => r.id).sort());
  expect(() => literature(publications.slice(1))).toThrow(/1C98/);
  expect(() => literature([...publications, publications[0]])).toThrow(/Duplicate/);
  expect(() => literature([...publications, { ...publications[0], doi: '' }])).toThrow();
});

it('exports one record per DOI with both related structures and ordered authors', () => {
  const paper = literature().find(p => p.ids.includes('8E3X'))!;
  const papers = [paper, { ...paper, doi: paper.doi.toUpperCase() }];
  expect(bibliography(papers, 'bib').match(/@article/g)).toHaveLength(1);
  expect(bibliography(papers, 'ris').match(/AU {2}- /g)).toHaveLength(paper.authors.length);
  expect(bibliography(papers, 'csv')).toContain('"8E3X; 8E3Z"');
});
