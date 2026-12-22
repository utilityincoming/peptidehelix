import { parseCompareIds } from './query';

/** The compare selection, kept for this browser tab so it survives moving between pages. */
const KEY = 'ph-compare';

export function readSelection(known?: { has(id: string): boolean }): string[] {
  try { return parseCompareIds(sessionStorage.getItem(KEY), known); } catch { return []; }
}

export function writeSelection(ids: string[]): void {
  try { sessionStorage.setItem(KEY, ids.join(',')); } catch { /* Storage may be disabled. */ }
}
