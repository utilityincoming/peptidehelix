/**
 * Prose guard: reads the wording in compound records and page templates against ruo.rules.json.
 *
 *   node scripts/check-prose.ts                      report only, always exits 0
 *   node scripts/check-prose.ts --mode=block         exits 1 on any error
 *   ... --gh                                         GitHub annotations
 *   ... --summary=FILE                               also write a Markdown summary
 *
 * This adds to scripts/scope-lint.ts and never replaces it: that check has no pragmas, and it
 * blocks `npm run build`. An entry in scope-allowlist.json is honoured here too.
 *
 * Pragmas, in a comment, with the reason on the same line:
 *   ruo:ignore-next-line -- reason
 *   ruo:allow rule-id, rule-id -- reason           whole file
 *
 * No dependencies and no build step, so CI can run it without `npm ci`.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export type Severity = 'error' | 'warn' | 'info';
export interface Rule {
  id: string;
  scope: string;
  severity: Severity;
  pattern: string;
  /** Passes when this matches in the same record entry (YAML) or line and its neighbours. */
  requireNear?: string;
  /** The pattern must be present in this one file. */
  requireIn?: string;
  message: string;
  fix: string;
}
export interface Config { scopes: Record<string, string[]>; rules: Rule[] }
export interface Allow { file: string; term: string; match: string }
export interface Hit { file: string; line: number; col: number; severity: Severity; ruleId: string; message: string; fix: string; span: string }

const isYaml = (rel: string) => /\.ya?ml$/.test(rel);

export function scopeOf(rel: string, scopes: Config['scopes']): string {
  for (const [scope, globs] of Object.entries(scopes)) {
    if (globs.some((g) => (g.includes('*') ? rel.startsWith(g.slice(0, g.indexOf('*'))) : rel === g))) return scope;
  }
  return 'global';
}

/** Lines to read. Astro frontmatter, scripts, styles and commerce regions are not reference prose. */
function lineKinds(rel: string, lines: string[]): { read: boolean; commerce: boolean }[] {
  let fences = 0, code = false, region = false, commerceIndent = -1;
  return lines.map((line) => {
    if (isYaml(rel)) {
      const indent = line.search(/\S/);
      if (commerceIndent >= 0 && indent >= 0 && indent <= commerceIndent) commerceIndent = -1;
      if (/^\s*commerce:\s*$/.test(line)) commerceIndent = indent;
      return { read: true, commerce: commerceIndent >= 0 };
    }
    if (rel.endsWith('.astro') && fences < 2 && line.trim() === '---') { fences++; return { read: false, commerce: false }; }
    if (/<(script|style)\b/.test(line)) code = true;
    if (/commerce:start/.test(line)) region = true;
    const kind = { read: fences !== 1 && !code, commerce: region };
    if (/<\/(script|style)>/.test(line)) code = false;
    if (/commerce:end/.test(line)) region = false;
    return kind;
  });
}

/** The text a citation may sit in: the enclosing YAML entry, or the line and its neighbours. */
function neighbourhood(rel: string, lines: string[], i: number): string {
  if (!isYaml(rel)) return lines.slice(Math.max(0, i - 1), i + 2).join('\n');
  const keyIndent = (l: string) => /^\s*(?:- )?/.exec(l)![0].length;
  const starts = (l: string) => /^\s*- /.test(l);
  const own = keyIndent(lines[i]);
  if (own === 0) return lines[i];
  let a = i, b = i;
  while (!starts(lines[a]) && a > 0 && (!lines[a - 1].trim() || keyIndent(lines[a - 1]) >= own)) a--;
  while (b + 1 < lines.length && (!lines[b + 1].trim() || lines[b + 1].search(/\S/) >= own)) b++;
  return lines.slice(a, b + 1).join('\n');
}

export function scanFile(rel: string, text: string, cfg: Config, allowlist: Allow[] = []): Hit[] {
  const lines = text.split(/\r?\n/);
  const scope = scopeOf(rel, cfg.scopes);
  const allowed = new Set<string>();
  for (const m of text.matchAll(/ruo:allow\s+([a-z-]+(?:\s*,\s*[a-z-]+)*)\s+--\s*[^\s>]/g)) m[1].split(',').forEach((id) => allowed.add(id.trim()));

  const kinds = lineKinds(rel, lines);
  const hits: Hit[] = [];
  const add = (rule: Rule, line: number, col: number, span: string) =>
    hits.push({ file: rel, line, col, severity: rule.severity, ruleId: rule.id, message: rule.message, fix: rule.fix, span });

  for (const rule of cfg.rules) {
    if (rule.requireIn) {
      if (rule.requireIn === rel && !new RegExp(rule.pattern).test(text)) add(rule, 1, 1, 'absent');
      continue;
    }
    if (allowed.has(rule.id) || (rule.scope !== 'global' && rule.scope !== scope)) continue;
    lines.forEach((line, i) => {
      if (!kinds[i].read || (kinds[i].commerce && rule.scope !== 'global')) return;
      if (i > 0 && /ruo:ignore-next-line\s+--\s*[^\s>]/.test(lines[i - 1])) return;
      if (allowlist.some((a) => a.file === rel && a.term === rule.id && line.includes(a.match))) return;
      // Links are only prose to the affiliate rule, which reads their parameters.
      const prose = rule.id === 'affiliate' ? line : line.replace(/https?:\/\/[^\s"'<>]+/g, (u) => ' '.repeat(u.length));
      for (const m of prose.matchAll(new RegExp(rule.pattern, 'gi'))) {
        if (rule.requireNear && new RegExp(rule.requireNear).test(neighbourhood(rel, lines, i))) continue;
        add(rule, i + 1, m.index + 1, m[0]);
      }
    });
  }
  return hits.sort((a, b) => a.line - b.line || a.col - b.col);
}

const count = (hits: Hit[], s: Severity) => hits.filter((h) => h.severity === s).length;

export function summary(hits: Hit[], mode: string): string {
  const table = (head: string, key: 'ruleId' | 'file') => {
    const n = new Map<string, number>();
    for (const h of hits) n.set(h[key], (n.get(h[key]) ?? 0) + 1);
    return [`| ${head} | Hits |`, '| --- | --- |', ...[...n].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, c]) => `| \`${k}\` | ${c} |`)].join('\n');
  };
  const [e, w, i] = [count(hits, 'error'), count(hits, 'warn'), count(hits, 'info')];
  const effect = mode === 'block' ? (e ? 'The gate failed.' : 'The gate passed.') : 'This report does not block. Errors fail the prose gate on `main`.';
  return [
    '<!-- ruo-report -->',
    `### Prose guard${mode === 'block' ? '' : ' (report only)'}`,
    '',
    hits.length ? `${e} error(s), ${w} warning(s), ${i} note(s). ${effect}` : `No hits. ${effect}`,
    ...(hits.length ? ['', table('Rule', 'ruleId'), '', '<details><summary>Files</summary>', '', table('File', 'file'), '', '</details>'] : []),
    '',
    'For a false positive, add `ruo:ignore-next-line -- reason` in a comment above the line. Rules: `ruo.rules.json`.',
    '',
  ].join('\n');
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(astro|ya?ml|md|mdx)$/.test(e.name) ? [p] : [];
  });
}

function main() {
  const root = process.cwd();
  const args = process.argv.slice(2);
  const value = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const mode = value('mode') ?? 'report';
  if (mode !== 'report' && mode !== 'block') throw new Error(`unknown --mode=${mode}; use report or block`);

  const cfg: Config = JSON.parse(readFileSync(join(root, 'ruo.rules.json'), 'utf8'));
  const allowlist: Allow[] = JSON.parse(readFileSync(join(root, 'scope-allowlist.json'), 'utf8'));
  for (const r of cfg.rules) if (r.requireIn && !existsSync(join(root, r.requireIn))) throw new Error(`${r.id}: ${r.requireIn} does not exist`);
  const files = walk(join(root, 'src'));
  const hits = files.flatMap((f) => scanFile(relative(root, f).replace(/\\/g, '/'), readFileSync(f, 'utf8'), cfg, allowlist));

  const esc = (s: string) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const escProp = (s: string) => esc(s).replace(/:/g, '%3A').replace(/,/g, '%2C');
  const level = { error: 'error', warn: 'warning', info: 'notice' };
  for (const h of hits) {
    const msg = `${h.ruleId}: ${h.message} ${h.fix} [${h.span}]`;
    console.log(args.includes('--gh')
      ? `::${level[h.severity]} file=${escProp(h.file)},line=${h.line},col=${h.col}::${esc(msg)}`
      : `${h.severity.padEnd(5)} ${h.file}:${h.line}:${h.col}  ${msg}`);
  }
  const out = value('summary');
  if (out) writeFileSync(out, summary(hits, mode));
  console.log(`Prose guard: ${files.length} files, ${count(hits, 'error')} error(s), ${count(hits, 'warn')} warning(s), ${count(hits, 'info')} note(s), mode=${mode}.`);
  if (mode === 'block' && count(hits, 'error')) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
