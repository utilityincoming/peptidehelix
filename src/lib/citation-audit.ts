import { z } from 'zod';
import citations from './pdb-citations.json';
import notes from './citation-discrepancies.json';
import publications from './publications.json';
import releases from './pdb-releases.json';

/**
 * Compares the atlas's publication and deposition records with a stored copy of RCSB's metadata
 * (pdb-citations.json, written by scripts/fetch-pdb-citations.ts). Differences are never corrected
 * here: each one must be recorded in citation-discrepancies.json with both values and a source,
 * and a recorded one that no longer matches the data fails too.
 */
const text = z.string().trim().min(1);
const pdbId = z.string().regex(/^[0-9][A-Z0-9]{3}$/);

export const snapshotSchema = z.strictObject({
  source: z.url(),
  checked: z.iso.date(),
  entries: z.array(z.strictObject({
    id: pdbId, release: z.iso.date(), title: text, depositors: z.array(text).min(1),
    // As RCSB gives it. An unpublished entry still has a primary citation, with the journal "To be published".
    primary: z.strictObject({
      title: text, journal: text, authors: z.array(text).min(1),
      year: z.number().int().nullable(), doi: text.nullable(), pmid: text.nullable(),
    }),
  })),
});

export const FIELDS = {
  status: 'publication status', doi: 'DOI', pmid: 'PMID', title: 'title', journal: 'journal', year: 'year', authors: 'authors',
  release: 'release date', depositionTitle: 'deposition title', depositors: 'depositor list',
} as const;
type Field = keyof typeof FIELDS;
const fields = Object.keys(FIELDS) as [Field, ...Field[]];

const discrepancySchema = z.strictObject({
  id: pdbId, field: z.enum(fields), atlas: text.nullable(), rcsb: text.nullable(),
  finding: text, source: z.url().startsWith('https://'),
});
export type Discrepancy = z.infer<typeof discrepancySchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;

interface Publication { doi: string; title: string; journal: string; authors: string[]; pmid: string | null }
interface Release {
  id: string; release: string; publication: { year: number; doi: string } | null;
  deposition?: { title: string; authors: string[] };
}
interface Inputs { snapshot?: unknown; recorded?: unknown; papers?: Publication[]; rows?: Release[] }

/** "Steensgaard, D.B." as the deposition records write it: "D.B. Steensgaard". */
const given = (name: string) => name.split(', ').reverse().join(' ');

export function isPublished({ id, primary }: Snapshot['entries'][number]): boolean {
  if (!/^to be published$/i.test(primary.journal)) return true;
  if (primary.doi || primary.pmid || primary.year) {
    throw new Error('PDB ' + id + ' · RCSB reads "To be published" but gives a DOI, PMID or year');
  }
  return false;
}

export function auditCitations({
  snapshot = citations, recorded = notes, papers = publications, rows = releases as Release[],
}: Inputs = {}) {
  const { checked, entries } = snapshotSchema.parse(snapshot);
  const known = z.array(discrepancySchema).parse(recorded);
  const keys = new Set<string>();
  for (const k of known) {
    const key = k.id + ' ' + k.field;
    if (keys.has(key)) throw new Error('PDB ' + k.id + ' · ' + FIELDS[k.field] + ' discrepancy is recorded twice');
    keys.add(key);
  }
  const byId = new Map(entries.map(e => [e.id, e]));
  if (byId.size !== entries.length) throw new Error('RCSB metadata lists an entry twice');
  const extra = entries.filter(e => !rows.some(r => r.id === e.id));
  if (extra.length) throw new Error('RCSB metadata without an atlas entry: ' + extra.map(e => e.id).join(', '));

  const used = new Set<Discrepancy>();
  const results = rows.map(row => {
    const rcsb = byId.get(row.id);
    if (!rcsb) throw new Error('PDB ' + row.id + ' · no stored RCSB metadata; run scripts/fetch-pdb-citations.ts');
    const published = isPublished(rcsb);
    const differences: { field: Field; atlas: string | null; rcsb: string | null }[] = [];
    const compare = (field: Field, atlas: string | null, archive: string | null) => {
      // DOI names are case-insensitive. Everything else is compared exactly.
      const same = field === 'doi' ? atlas?.toLowerCase() === archive?.toLowerCase() : atlas === archive;
      if (!same) differences.push({ field, atlas, rcsb: archive });
    };
    compare('release', row.release, rcsb.release);
    compare('status', row.publication ? 'published' : 'unpublished', published ? 'published' : 'unpublished');
    if (row.publication && published) {
      const { doi, year } = row.publication;
      const paper = papers.find(p => p.doi.toLowerCase() === doi.toLowerCase());
      if (!paper) throw new Error('PDB ' + row.id + ' · no publication record for ' + doi);
      const { primary } = rcsb;
      compare('doi', paper.doi, primary.doi);
      compare('pmid', paper.pmid, primary.pmid);
      compare('title', paper.title, primary.title);
      compare('journal', paper.journal, primary.journal);
      compare('year', String(year), primary.year === null ? null : String(primary.year));
      compare('authors', paper.authors.join('; '), primary.authors.join('; '));
    }
    if (!row.publication) {
      if (!row.deposition) throw new Error('PDB ' + row.id + ' · needs a publication or a deposition record');
      compare('depositionTitle', row.deposition.title, rcsb.title);
      compare('depositors', row.deposition.authors.join('; '), rcsb.depositors.map(given).join('; '));
    }
    const discrepancies = differences.map(d => {
      const match = known.find(k => k.id === row.id && k.field === d.field && k.atlas === d.atlas && k.rcsb === d.rcsb);
      if (!match) {
        throw new Error('PDB ' + row.id + ' · unrecorded ' + FIELDS[d.field] + ' difference: atlas '
          + JSON.stringify(d.atlas) + ', RCSB ' + JSON.stringify(d.rcsb));
      }
      used.add(match);
      return match;
    });
    return { id: row.id, kind: row.publication ? 'paper' as const : 'deposition' as const, discrepancies };
  });
  const stale = known.find(k => !used.has(k));
  if (stale) throw new Error('PDB ' + stale.id + ' · recorded ' + FIELDS[stale.field] + ' discrepancy no longer matches the data');
  return { checked, results, discrepancies: results.flatMap(r => r.discrepancies) };
}
