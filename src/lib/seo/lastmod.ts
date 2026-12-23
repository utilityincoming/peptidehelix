import { execFileSync } from 'node:child_process';

/**
 * Last-modified dates from version history: the committer date of the newest commit that touched
 * any of the given source files. Used for sitemap <lastmod> and stale lastUpdated warnings.
 *
 * Returns null (and callers then omit the date) when history is unavailable or incomplete: no git,
 * a shallow clone (its oldest commit would wrongly claim to touch every file), or files with no
 * commits yet. A date is never invented. On Vercel, set VERCEL_DEEP_CLONE=true for full history.
 */
let shallow: boolean | null | undefined;
const cache = new Map<string, string | null>();

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

export function historyAvailable(): boolean {
  if (shallow === undefined) {
    const r = git(['rev-parse', '--is-shallow-repository']);
    shallow = r === null ? null : r === 'true';
  }
  return shallow === false;
}

/** ISO 8601 committer date (e.g. 2026-12-09T00:41:12+00:00), or null. */
export function lastModified(paths: string[]): string | null {
  if (!historyAvailable() || paths.length === 0) return null;
  const key = [...new Set(paths)].sort().join('\n');
  if (!cache.has(key)) {
    const out = git(['log', '-1', '--format=%cI', '--', ...key.split('\n')]);
    cache.set(key, out ? new Date(out).toISOString() : null);
  }
  return cache.get(key)!;
}

/** YYYY-MM-DD for display. */
export const dateOnly = (iso: string): string => iso.slice(0, 10);
