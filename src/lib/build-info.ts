import { execFileSync } from 'node:child_process';
import { historyAvailable } from './seo/lastmod';

/** When and from which commit this build was made. Null when it cannot be known; never invented. */
export const builtAt = new Date().toISOString();

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch {
    return null;
  }
}

export const buildCommit: string | null = process.env.VERCEL_GIT_COMMIT_SHA || git(['rev-parse', 'HEAD']);

export type ChangeType = 'added' | 'changed' | 'removed';
export interface RecordChange { hash: string; date: string; records: { collection: 'compounds' | 'families'; slug: string; type: ChangeType }[] }

/** Parse `git log --name-status --format=@%H|%cI` output for the data directories. */
export function parseHistory(log: string): RecordChange[] {
  const out: RecordChange[] = [];
  for (const line of log.split('\n')) {
    if (line.startsWith('@')) {
      const [hash, date] = line.slice(1).split('|');
      out.push({ hash, date, records: [] });
      continue;
    }
    const m = line.match(/^([AMD])\tsrc\/content\/(compounds|families)\/([a-z0-9-]+)\.yaml$/);
    if (m) out.at(-1)?.records.push({ collection: m[2] as 'compounds' | 'families', slug: m[3], type: m[1] === 'A' ? 'added' : m[1] === 'D' ? 'removed' : 'changed' });
  }
  return out.filter((c) => c.records.length > 0);
}

/**
 * Commits that touched a data record, newest first. Commit messages are not published: they are
 * written for maintainers and are not checked against the site's scope rules.
 */
export function recordHistory(limit: number): RecordChange[] | null {
  if (!historyAvailable()) return null;
  const log = git(['log', `-${limit}`, '--no-renames', '--format=@%H|%cI', '--name-status', '--', 'src/content']);
  return log === null ? null : parseHistory(log);
}
