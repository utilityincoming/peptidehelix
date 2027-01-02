import { citationErrors } from './citations';
import { z } from 'zod';
import publications from './publications.json';
import releases from './pdb-releases.json';

// Compared with RCSB's primary citations by citation-audit.ts.
// Keep years and PDB associations in the timeline's single release table.
const field = z.string().trim().min(1);
const article = z.strictObject({
  doi: field, title: field, journal: field, authors: z.array(field).min(1),
  pmid: z.string().regex(/^[1-9]\d{0,7}$/).nullable(),
});

type ReleaseRow = { id: string; publication: { year: number; doi: string } | null };

export function literature(source: unknown = publications, rows: ReleaseRow[] = releases) {
  const seen = new Set<string>();
  const pmids = new Map<string, string>();
  const papers = z.array(article).parse(source).map(paper => {
    const key = paper.doi.toLowerCase();
    const errors = citationErrors({ source: 'doi', id: paper.doi, url: 'https://doi.org/' + paper.doi });
    if (errors.length) throw new Error(paper.doi + ' · ' + errors.join(', '));
    if (paper.pmid) {
      const previous = pmids.get(paper.pmid);
      if (previous) throw new Error('Duplicate PMID ' + paper.pmid + ' · ' + previous + ' and ' + key);
      pmids.set(paper.pmid, key);
    }
    if (seen.has(key)) throw new Error('Duplicate publication ' + key);
    seen.add(key);
    const entries = rows.filter(r => r.publication?.doi.toLowerCase() === key);
    const year = entries[0]?.publication?.year;
    if (!year) throw new Error('No PDB entry for ' + key);
    if (entries.some(r => r.publication?.year !== year)) throw new Error('Conflicting years for ' + key);
    return { ...paper, year, ids: entries.map(r => r.id) };
  });
  for (const { id, publication } of rows) {
    if (publication && !seen.has(publication.doi.toLowerCase())) {
      throw new Error('Missing publication for ' + id + ' · ' + publication.doi);
    }
  }
  return papers.sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
}

let papers: ReturnType<typeof literature> | undefined;
export function paperForPdb(id: string) {
  papers ??= literature();
  return papers.find(p => p.ids.includes(id));
}

export type Paper = ReturnType<typeof literature>[number];
