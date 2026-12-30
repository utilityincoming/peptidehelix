import { expect, it } from 'vitest';
import { parseWorkspace } from '../../src/lib/workspace';

it('keeps valid ordered selections and drops corrupt collections without replacing the reference', () => {
  const catalog = new Set(['glp-1', 'semaglutide']);
  const active = { name: 'Study', ids: ['glp-1', 'semaglutide'], site: 'r0026' };
  expect(parseWorkspace(null, catalog)).toEqual({ saved: [], collections: [] });
  expect(parseWorkspace({
    saved: ['semaglutide', null, 'semaglutide', 'unknown'],
    collections: [null, {}, { ...active, name: ' Study ' }, active,
      { name: 'Old', ids: ['unknown', 'semaglutide'] }, { name: 'Bad', ids: ['glp-1', 'glp-1'] }],
  }, catalog)).toEqual({ saved: ['semaglutide'], collections: [active] });
});
