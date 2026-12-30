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
