/** Pure scanner behind scope-lint.ts; tested against lint/scope/fixtures/. */
import { BANNED, COMMERCE } from './scope-terms';

export interface Allow { file: string; term: string; match: string; justification: string }

/** True on template and content lines. Frontmatter and TypeScript are not prose. */
function proseLine(rel: string, lines: string[]): boolean[] {
  if (/\.(ts|tsx|mjs|js)$/.test(rel)) return lines.map(() => false);
  if (!rel.endsWith('.astro')) return lines.map(() => true);
  let fences = 0;
  return lines.map((line) => {
    if (fences < 2 && line.trim() === '---') { fences++; return false; }
    return fences !== 1;
  });
}

/** Drop template expressions so property names are not read as prose. */
function visibleProse(line: string): string {
  let out = '';
  let depth = 0;
  for (const ch of line) {
    if (ch === '{') { depth++; continue; }
    if (ch === '}' && depth > 0) { depth--; continue; }
    if (depth === 0) out += ch;
  }
  return out;
}

/** Per-line flag: true where a marked commerce region permits commerce words. */
export function commerceMask(rel: string, lines: string[]): boolean[] {
  const mask: boolean[] = [];
  let region = false;
  let yamlIndent = -1;
  for (const line of lines) {
    if (/commerce:start/.test(line)) region = true;
    const indent = line.search(/\S/);
    if (yamlIndent >= 0 && indent >= 0 && indent <= yamlIndent) yamlIndent = -1;
    if (/\.ya?ml$/.test(rel) && /^\s*commerce:\s*$/.test(line)) yamlIndent = indent;
    mask.push(region || yamlIndent >= 0);
    if (/commerce:end/.test(line)) region = false;
  }
  return mask;
}

export function scan(rel: string, text: string, allow: Allow[] = [], used = new Set<Allow>()): string[] {
  const lines = text.split(/\r?\n/);
  const mask = commerceMask(rel, lines);
  const prose = proseLine(rel, lines);
  const isLesson = /^(?:src\/(?:content\/lessons|pages\/learn|components\/lesson)\/|dist\/learn[./])/.test(rel);
  const hits: string[] = [];
  lines.forEach((line, i) => {
    const commerceHere = prose[i] && (isLesson || !mask[i]);
    const terms = commerceHere ? [...BANNED, ...COMMERCE] : BANNED;
    const scanned = commerceHere ? visibleProse(line) : line;
    if (isLesson && /\bstock\b|\bUSD\b|\$\s?\d/i.test(scanned)) {
      hits.push(`${rel}:${i + 1}: lessons must stay in reference scope`);
    }
    for (const { term, re } of terms) {
      for (const m of scanned.matchAll(re)) {
        const ok = allow.find((a) => a.file === rel && a.term === term && line.includes(a.match));
        if (ok) { used.add(ok); continue; }
        hits.push(`${rel}:${i + 1}: banned term "${term}" ("${m[0]}") in: ${line.trim().slice(0, 140)}`);
      }
    }
  });
  return hits;
}
