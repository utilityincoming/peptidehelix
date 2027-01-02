/**
 * Stores RCSB's primary-citation and deposition metadata for every entry in src/lib/pdb-releases.json.
 * src/lib/citation-audit.ts compares it with the atlas's own records at build time, without a network.
 *
 * Run manually when data changes:  npx tsx scripts/fetch-pdb-citations.ts
 * Report RCSB changes, write nothing:  npx tsx scripts/fetch-pdb-citations.ts --check
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { snapshotSchema } from '../src/lib/citation-audit';
import releases from '../src/lib/pdb-releases.json';

const file = join(process.cwd(), 'src/lib/pdb-citations.json');
const source = 'https://data.rcsb.org/graphql';
const ids = releases.map(r => r.id);
const query = `query($ids: [String!]!) { entries(entry_ids: $ids) {
  rcsb_id struct { title } audit_author { name pdbx_ordinal } rcsb_accession_info { initial_release_date }
  citation { rcsb_is_primary title rcsb_journal_abbrev year pdbx_database_id_DOI pdbx_database_id_PubMed rcsb_authors }
} }`;

const response = z.object({
  data: z.object({ entries: z.array(z.object({
    rcsb_id: z.string(),
    struct: z.object({ title: z.string() }),
    audit_author: z.array(z.object({ name: z.string(), pdbx_ordinal: z.number() })),
    rcsb_accession_info: z.object({ initial_release_date: z.string() }),
    citation: z.array(z.object({
      rcsb_is_primary: z.string().nullable(), title: z.string().nullable(), rcsb_journal_abbrev: z.string().nullable(),
      year: z.number().nullable(), pdbx_database_id_DOI: z.string().nullable(),
      pdbx_database_id_PubMed: z.number().nullable(), rcsb_authors: z.array(z.string()).nullable(),
    })),
  })) }),
});

const res = await fetch(source, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ query, variables: { ids } }), signal: AbortSignal.timeout(30_000),
});
if (!res.ok) throw new Error(`${source}: HTTP ${res.status}`);
const body = await res.json();
if (body.errors) throw new Error(`${source}: ${JSON.stringify(body.errors)}`);
const found = new Map(response.parse(body).data.entries.map(e => [e.rcsb_id, e]));

const snapshot = snapshotSchema.parse({
  source, checked: new Date().toISOString().slice(0, 10),
  entries: ids.map(id => {
    const e = found.get(id);
    if (!e) throw new Error(`PDB ${id}: not returned by RCSB`);
    const primary = e.citation.filter(c => c.rcsb_is_primary === 'Y');
    if (primary.length !== 1) throw new Error(`PDB ${id}: ${primary.length} primary citations`);
    const [c] = primary;
    return {
      id, release: e.rcsb_accession_info.initial_release_date.slice(0, 10), title: e.struct.title,
      depositors: [...e.audit_author].sort((a, b) => a.pdbx_ordinal - b.pdbx_ordinal).map(a => a.name),
      primary: {
        title: c.title, journal: c.rcsb_journal_abbrev, authors: c.rcsb_authors, year: c.year,
        doi: c.pdbx_database_id_DOI, pmid: c.pdbx_database_id_PubMed === null ? null : String(c.pdbx_database_id_PubMed),
      },
    };
  }),
});

const stored = existsSync(file) ? snapshotSchema.parse(JSON.parse(readFileSync(file, 'utf8'))) : undefined;
const before = new Map(stored?.entries.map(e => [e.id, JSON.stringify(e)]));
const changed = snapshot.entries.filter(e => before.get(e.id) !== JSON.stringify(e));
for (const e of changed) console.log(`PDB ${e.id}: RCSB metadata ${before.has(e.id) ? 'changed' : 'is new'}`);
if (process.argv.includes('--check')) {
  console.log(`${changed.length} of ${ids.length} entries differ from the copy stored on ${stored?.checked ?? 'no date'}.`);
  process.exitCode = changed.length ? 1 : 0;
} else {
  writeFileSync(file, JSON.stringify(snapshot, null, 2) + '\n');
  console.log(`${ids.length} entries → src/lib/pdb-citations.json`);
}
