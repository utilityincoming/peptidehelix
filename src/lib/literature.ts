import { z } from 'zod';
import publications from './publications.json';
import releases from './pdb-releases.json';

// RCSB entry pages → Literature, checked 30 December 2026.
// Keep years and PDB associations in the timeline's single release table.
const field = z.string().trim().min(1);
const article = z.strictObject({
  doi: field, title: field, journal: field, authors: z.array(field).min(1),
  pmid: z.string().regex(/^[1-9]\d{0,7}$/).nullable(),
});

export function literature(source: unknown = publications, rows = releases) {
  const seen = new Set<string>();
  const papers = z.array(article).parse(source).map(paper => {
    const key = paper.doi.toLowerCase();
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

const papers = literature();
export function paperForPdb(id: string) {
  return papers.find(p => p.ids.includes(id));
}

export type Paper = ReturnType<typeof literature>[number];
