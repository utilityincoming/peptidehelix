/** Pure scanner behind scope-lint.ts; tested against lint/scope/fixtures/. */
import { BANNED, COMMERCE } from './scope-terms';

export interface Allow { file: string; term: string; match: string; justification: string }

const COMMERCE_FILES = [
  /(^|\/)CommercePanel\.astro$/,
  /(^|\/)SaleStatus\.astro$/,
  /(^|\/)RuoTable\.astro$/,
  /(^|\/)cart\.astro$/,
  /(^|\/)src\/lib\/payments\//,
  /(^|\/)src\/pages\/explore\.csv\.ts$/,
];

/** Per-line flag: true where commerce terms are permitted. */
export function commerceMask(rel: string, lines: string[]): boolean[] {
  if (COMMERCE_FILES.some((r) => r.test(rel))) return lines.map(() => true);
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
  const hits: string[] = [];
  lines.forEach((line, i) => {
    const terms = mask[i] ? BANNED : [...BANNED, ...COMMERCE];
    for (const { term, re } of terms) {
      for (const m of line.matchAll(re)) {
        const ok = allow.find((a) => a.file === rel && a.term === term && line.includes(a.match));
        if (ok) { used.add(ok); continue; }
        hits.push(`${rel}:${i + 1}: banned term "${term}" ("${m[0]}") in: ${line.trim().slice(0, 140)}`);
      }
    }
  });
  return hits;
}
