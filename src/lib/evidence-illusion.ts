import { literature } from './literature';
import releases from './pdb-releases.json';

// RCSB entry pages, Literature section, checked 31 December 2026.
// A deposit DOI identifies the structure. Never substitute it for a paper DOI.
export const checks = [
  { id: '2D2P', subject: 'Micelle-bound peptide', deposit: '10.2210/pdb2D2P/pdb' },
  { id: '4APD', subject: 'Liraglutide', deposit: '10.2210/pdb4APD/pdb' },
  { id: '9N0E', subject: 'Oxyntomodulin with GCGR and Gs', deposit: '10.2210/pdb9N0E/pdb' },
];

export function evidenceMap() {
  const papers = literature().sort((a, b) => b.ids.length - a.ids.length);
  const gaps = releases.filter(r => !r.publication);
  const ids = [...papers.flatMap(p => p.ids), ...gaps.map(g => g.id)];
  if (new Set(ids).size !== releases.length || ids.length !== releases.length) {
    throw new Error('Each atlas PDB entry must appear exactly once in the evidence map');
  }
  for (const check of checks) {
    if (!gaps.some(g => g.id === check.id)) throw new Error('Refresh publication check for ' + check.id);
  }
  for (const pair of [['7F53', '7F55'], ['8E3X', '8E3Z']]) {
    if (!papers.some(p => pair.every(id => p.ids.includes(id)))) {
      throw new Error('Review shared citation for ' + pair.join(' and '));
    }
  }
  return { papers, gaps, total: ids.length, linked: ids.length - gaps.length };
}
