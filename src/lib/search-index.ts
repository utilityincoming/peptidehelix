import { collectCitations } from './citations';
import { tokenize } from './chem/parse';
import { methods, pdbEvidence } from './pdb-evidence';
import releases from './pdb-releases.json';
import type { Compound } from './schema';

const REF = { uniprot: '', pubchem: '', drugbank: '', 'fda-label': '', pdb: 'PDB ', doi: 'DOI ', pmid: 'PMID ', other: '' } as const;
const papers = new Map(releases.map(row => [row.id, row.publication?.doi]));

/** Build only. No coordinate files or chemistry code are loaded by the search dialog. */
export function searchRecord(id: string, data: Compound) {
  const length = tokenize(data.sequence).length;
  const pdb = pdbEvidence(data, length);
  const refs = new Set(collectCitations(data).map(({ citation }) => REF[citation.source] + citation.id));
  if (pdb) {
    refs.add('PDB ' + pdb.id);
    const doi = papers.get(pdb.id);
    if (doi) refs.add('DOI ' + doi);
  }
  return {
    id, name: data.name, names: [data.name, ...data.aliases, id].join('|'),
    sequence: data.sequence, start: data.numbering.start, length,
    targets: data.receptorProfile?.targets.join('|') ?? '', refs: [...refs].join('|'),
    pdb: pdb?.id,
    context: pdb ? 'PDB ' + pdb.id + ' · ' + methods[pdb.group] + ' · ' +
      pdb.positions.length + '/' + length + ' Cα · ' + pdb.coverage : undefined,
  };
}
