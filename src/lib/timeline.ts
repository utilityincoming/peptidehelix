import { z } from 'zod';
import releases from './pdb-releases.json';
import { pdbEvidence, type PdbEvidence } from './pdb-evidence';
import { tokenize } from './chem/parse';
import type { Compound } from './schema';
import { paperForPdb } from './literature';

// Compared with RCSB's metadata by citation-audit.ts. Read "Released" and the primary citation's
// journal year and DOI. Null means the entry lists "To be published".
const release = z.strictObject({
  id: z.string().regex(/^[0-9][A-Z0-9]{3}$/),
  release: z.iso.date(),
  publication: z.strictObject({
    year: z.number().int().min(1900).max(new Date().getUTCFullYear()),
    doi: z.string().regex(/^10\.\d{4,9}\/[^\s?#]+$/),
  }).nullable(),
  deposition: z.strictObject({
    title: z.string().min(1),
    authors: z.array(z.string().min(1)).min(1),
    year: z.number().int().min(1900).max(new Date().getUTCFullYear()),
    doi: z.string().regex(/^10\.\d{4,9}\/[^\s?#]+$/),
  }).optional(),
});

export type TimelineMember = { slug: string; name: string; pdb: PdbEvidence; doi?: string };

export function timelineMembers(records: { slug: string; data: Compound }[]): TimelineMember[] {
  return records.flatMap(({ slug, data }) => {
    if (data.structure.source !== 'pdb') return [];
    const pdb = pdbEvidence(data, tokenize(data.sequence).length)!;
    const ref = data.structure.citation;
    if (ref.source === 'pmid' && paperForPdb(pdb.id)?.pmid !== ref.id) {
      throw new Error(slug + ' · PDB ' + pdb.id + ' · check structure PMID ' + ref.id);
    }
    return [{ slug, name: data.name, pdb, doi: ref.source === 'doi' ? ref.id : undefined }];
  });
}

export function timelineEntries(members: TimelineMember[], source: unknown = releases) {
  const rows = z.array(release).parse(source);
  const seen = new Set<string>();
  const entries = rows.map(row => {
    if (seen.has(row.id)) throw new Error('Duplicate PDB release: ' + row.id);
    if (row.deposition) {
      if (row.publication) {
        throw new Error('PDB ' + row.id + ' · deposition metadata must remain separate from primary publication metadata');
      }
      if (row.deposition.year !== Number(row.release.slice(0, 4))) {
        throw new Error('PDB ' + row.id + ' · deposition year must match the archive release year');
      }
      const expectedDoi = '10.2210/pdb' + row.id.toLowerCase() + '/pdb';
      if (row.deposition.doi.toLowerCase() !== expectedDoi) {
        throw new Error('PDB ' + row.id + ' · deposition DOI must identify this exact PDB entry');
      }
    }
    seen.add(row.id);
    const matches = members.filter(m => m.pdb.id === row.id);
    if (!matches.length) throw new Error('No atlas record for PDB release: ' + row.id);
    for (const { doi, slug } of matches) {
      if (doi && doi.toLowerCase() !== row.publication?.doi.toLowerCase()) {
        throw new Error(slug + ' · PDB ' + row.id + ' · check structure DOI ' + doi + ' against the primary paper');
      }
    }
    const pdb = matches[0].pdb;
    if (matches.some(m => m.pdb.group !== pdb.group)) throw new Error('Conflicting methods for ' + row.id);
    return { ...row, pdb, members: matches };
  });
  const missing = members.filter(m => !seen.has(m.pdb.id));
  if (missing.length) throw new Error('Missing PDB release: ' + missing.map(m => m.slug + '/' + m.pdb.id).join(', '));
  return entries.sort((a, b) => a.release.localeCompare(b.release) || a.id.localeCompare(b.id));
}
