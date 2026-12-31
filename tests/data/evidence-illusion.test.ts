import { expect, it } from 'vitest';
import { checks, evidenceMap } from '../../src/lib/evidence-illusion';
import releases from '../../src/lib/pdb-releases.json';

it('partitions atlas accessions by primary paper and preserves unlinked deposits', () => {
  const { papers, gaps, linked, total } = evidenceMap();
  const ids = papers.flatMap(p => p.ids);
  expect([...ids, ...gaps.map(g => g.id)].sort()).toEqual(releases.map(r => r.id).sort());
  expect(new Set(ids).size).toBe(linked);
  expect(total).toBe(linked + gaps.length);
  expect(gaps.map(g => g.id).sort()).toEqual(checks.map(c => c.id).sort());
  for (const c of checks) expect(c.deposit).toBe('10.2210/pdb' + c.id + '/pdb');
});

it('keeps related structures outside the atlas out of the totals', () => {
  const { papers } = evidenceMap();
  expect(papers.find(p => p.ids.includes('7F53'))?.ids).toEqual(['7F53', '7F55']);
  expect(papers.find(p => p.ids.includes('8E3X'))?.ids).toEqual(['8E3X', '8E3Z']);
});
