import { expect, it } from 'vitest';
import { timelineEntries, type TimelineMember } from '../../src/lib/timeline';
import releases from '../../src/lib/pdb-releases.json';

const entry = releases.find(row => row.id === '4ZGM')!;
const member = { slug: 'semaglutide', name: 'Semaglutide', pdb: { id: entry.id, group: 'xray' } } as TimelineMember;

it('groups matching records and rejects missing, orphaned and duplicate releases', () => {
  expect(timelineEntries([member, member], [entry])[0].members).toHaveLength(2);
  expect(() => timelineEntries([member], [])).toThrow('semaglutide/4ZGM');
  expect(() => timelineEntries([], [entry])).toThrow('No atlas record');
  expect(() => timelineEntries([member], [entry, entry])).toThrow('Duplicate');
});

it('rejects malformed citation metadata while preserving an unlisted primary paper', () => {
  expect(() => timelineEntries([member], [{ ...entry, release: 'invalid' }])).toThrow();
  expect(() => timelineEntries([member], [{ ...entry, publication: { year: 2015, doi: '' } }])).toThrow();
  expect(timelineEntries([member], [{ ...entry, publication: null }])[0].publication).toBeNull();
});

it('identifies a conflicting structure citation by record and entry', () => {
  expect(() => timelineEntries([{ ...member, doi: entry.publication!.doi }], [{ ...entry, publication: null }]))
    .toThrow('semaglutide · PDB 4ZGM');
});

it('keeps archive release dates distinct from journal publication years', () => {
  for (const id of ['8F7W', '7XWO']) {
    const row = releases.find(candidate => candidate.id === id)!;
    const record = { ...member, slug: id.toLowerCase(), pdb: { ...member.pdb, id: row.id } };
    expect(Number(row.release.slice(0, 4))).not.toBe(row.publication!.year);
    const [timeline] = timelineEntries([record], [row]);
    expect(timeline.release).toBe(row.release);
    expect(timeline.publication?.year).toBe(row.publication!.year);
  }
});

it('keeps separate PDB records linked to the same primary paper', () => {
  const rows = releases.filter(row => row.id === '7F53' || row.id === '7F55');
  expect(rows).toHaveLength(2);
  expect(rows[0].publication!.doi).toBe(rows[1].publication!.doi);
  const members = rows.map(row => ({
    ...member,
    slug: row.id.toLowerCase(),
    pdb: { ...member.pdb, id: row.id },
  }));
  const entries = timelineEntries(members, rows);
  expect(entries.map(row => row.id)).toEqual(['7F53', '7F55']);
  expect(entries.map(row => row.publication!.doi)).toEqual([rows[0].publication!.doi, rows[0].publication!.doi]);
});
