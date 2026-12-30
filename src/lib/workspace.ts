import { parseCompareIds, parseQuery } from './query';

export const KEY = 'ph-workspace-v1';
type Catalog = { has(id: string): boolean };
export interface Collection { name: string; ids: string[]; site: string | null }
interface Workspace { saved: string[]; collections: Collection[] }

export function parseWorkspace(value: unknown, catalog: Catalog): Workspace {
  const state: Workspace = { saved: [], collections: [] };
  if (!value || typeof value !== 'object') return state;
  if ('saved' in value && Array.isArray(value.saved)) {
    state.saved = [...new Set(value.saved.filter(id => typeof id === 'string' && catalog.has(id)))];
  }
  if ('collections' in value && Array.isArray(value.collections)) {
    for (const item of value.collections) {
      if (!item || !Array.isArray(item.ids) || !item.ids.every((id: unknown) => typeof id === 'string')) continue;
      const name = parseQuery(item.name);
      const ids = parseCompareIds(item.ids.join(','), catalog);
      // Never silently substitute a new reference for a missing record.
      if (!name || !ids.length || ids.length !== item.ids.length || ids.some((id, i) => id !== item.ids[i])) continue;
      if (state.collections.some(c => c.name === name)) continue;
      state.collections.push({ name, ids, site: ids.length > 1 ? parseQuery(item.site) || null : null });
    }
  }
  return state;
}

export function readWorkspace(catalog: Catalog) {
  try { return parseWorkspace(JSON.parse(localStorage.getItem(KEY) ?? '{}'), catalog); }
  catch { return parseWorkspace(null, catalog); }
}

export function saveWorkspace(state: Workspace) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}
