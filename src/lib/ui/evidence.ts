import type { PdbEvidence } from '../pdb-evidence';
import releases from '../pdb-releases.json';

export function evidence(pdb: PdbEvidence, start: number) {
  const entry = releases.find(r => r.id === pdb.id);
  if (!entry) throw new Error('Missing PDB release for ' + pdb.id);
  const positions = new Set(pdb.positions);
  const cells = Array.from({ length: pdb.length }, (_, i) => ({
    position: start + i, present: positions.has(start + i + pdb.offset),
  }));
  const runs: { first: number; last: number; present: boolean }[] = [];
  for (const { position, present } of cells) {
    const previous = runs.at(-1);
    if (previous?.present === present) previous.last = position;
    else runs.push({ first: position, last: position, present });
  }
  const ranges = runs.map(({ first, last, present }) =>
    (first === last ? String(first) : first + '–' + last) + (present ? ' present' : ' missing')).join(' · ');
  const paper = entry.publication;
  const record = { label: 'PDB ' + pdb.id, url: pdb.url };
  const article = paper ? { label: 'DOI ' + paper.doi, url: 'https://doi.org/' + paper.doi } : null;
  const dates = 'Released ' + entry.release + (paper ? ' · Published ' + paper.year : ' · Publication year unlisted');
  return { cells, ranges, record, article, dates, entry };
}
