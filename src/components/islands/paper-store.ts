import { track } from './events';

export const PAPER_KEY = 'ph-bibliography-v1';

function decode() {
  const value: unknown = JSON.parse(localStorage.getItem(PAPER_KEY) ?? '[]');
  if (!Array.isArray(value)) throw new Error('Invalid bibliography');
  return new Set(value.filter((doi): doi is string => typeof doi === 'string'));
}

export function readPapers() {
  try { return decode(); }
  catch { return new Set<string>(); }
}

export function togglePaper(doi: string) {
  try {
    const next = decode();
    const removing = next.delete(doi);
    if (!removing) next.add(doi);
    localStorage.setItem(PAPER_KEY, JSON.stringify([...next]));
    track(removing ? 'paper_remove' : 'paper_save');
    return true;
  } catch { return false; }
}
