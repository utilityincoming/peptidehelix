import { expect, it } from 'vitest';
import { constellation } from '../../src/lib/constellation';
import releases from '../../src/lib/pdb-releases.json';
import type { TimelineMember } from '../../src/lib/timeline';

const members = releases.map(({ id }) => ({
  slug: id, name: id, pdb: { id, group: 'em' },
} as TimelineMember));

it('draws each deposit once and ends unlisted paths separately', () => {
  const { branches, papers, unlisted } = constellation(members);
  expect(branches.flatMap(b => b.ids).sort()).toEqual(releases.map(r => r.id).sort());
  expect(branches.filter(b => b.paper)).toHaveLength(papers.length);
  expect(branches.filter(b => !b.paper).map(b => b.ids)).toEqual(unlisted.map(e => [e.id]));
  expect(unlisted.map(e => e.id)).toEqual(['2D2P', '4APD', '9N0E']);
  for (const ids of [['7F53', '7F55'], ['8E3X', '8E3Z']]) {
    const branch = branches.find(b => b.ids.includes(ids[0]))!;
    expect(branch.ids).toEqual(ids);
    expect(branch.paper?.doi).toEqual(releases.find(r => r.id === ids[1])!.publication!.doi);
    expect(branch.y).toBeGreaterThan(branch.nodes[0].y);
    expect(branch.y).toBeLessThan(branch.nodes[1].y);
  }
});

it('keeps both records when two map to one PDB and adds no extra paper', () => {
  const { branches, height } = constellation([...members, { ...members[0], slug: 'second' }]);
  const nodes = branches.flatMap(b => b.nodes);
  expect(nodes).toHaveLength(releases.length);
  expect(nodes.find(n => n.id === members[0].slug)?.records).toHaveLength(2);
  const positions = nodes.flatMap(n => n.records.map(r => r.y));
  expect(new Set(positions).size).toBe(members.length + 1);
  expect(Math.max(...positions)).toBeLessThan(height);
});
