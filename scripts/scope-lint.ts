/**
 * Compliance guard: fails if any banned term (scripts/scope-terms.ts) appears in
 * content, page copy, components, or (after a build) generated HTML incl. meta tags.
 *
 * Legitimate scientific uses go in scope-allowlist.json, each with a one-line
 * justification: { "file": "...", "term": "...", "match": "exact text", "justification": "..." }.
 *
 * Usage: tsx scripts/scope-lint.ts            (source)
 *        tsx scripts/scope-lint.ts --dist     (source + dist/ HTML)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BANNED } from './scope-terms';

interface Allow { file: string; term: string; match: string; justification: string }
const root = process.cwd();
const allow: Allow[] = JSON.parse(readFileSync(join(root, 'scope-allowlist.json'), 'utf8'));
for (const a of allow) {
  if (!a.justification || a.justification.trim().length < 10) {
    console.error(`scope-allowlist.json: entry for "${a.term}" in ${a.file} needs a one-line justification`);
    process.exit(1);
  }
}

const EXT = /\.(astro|ts|tsx|js|mjs|md|mdx|yaml|yml|json|html|txt|xml|svg|css)$/;
function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (EXT.test(name)) out.push(p);
  }
  return out;
}

const targets = [...walk(join(root, 'src')), ...walk(join(root, 'public'))];
if (process.argv.includes('--dist')) targets.push(...walk(join(root, 'dist')).filter((f) => /\.(html|xml|txt|json)$/.test(f)));
// Structure coordinate files are data, not copy.
const files = targets.filter((f) => !/public[\\/]structures[\\/]/.test(f) && !/dist[\\/]structures[\\/]/.test(f) && !/dist[\\/]_astro[\\/]/.test(f));

const hits: string[] = [];
const used = new Set<Allow>();
for (const file of files) {
  const rel = relative(root, file).replace(/\\/g, '/');
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const { term, re } of BANNED) {
      for (const m of line.matchAll(re)) {
        const ok = allow.find((a) => a.file === rel && a.term === term && line.includes(a.match));
        if (ok) { used.add(ok); continue; }
        hits.push(`${rel}:${i + 1}: banned term "${term}" ("${m[0]}") in: ${line.trim().slice(0, 140)}`);
      }
    }
  });
}
for (const a of allow) if (!used.has(a)) console.warn(`scope-allowlist.json: unused entry "${a.term}" in ${a.file}`);
if (hits.length) {
  console.error(hits.join('\n'));
  console.error(`\nScope lint failed: ${hits.length} hit(s). Remove the term or add a justified entry to scope-allowlist.json.`);
  process.exit(1);
}
console.log(`Scope lint passed (${files.length} files).`);
