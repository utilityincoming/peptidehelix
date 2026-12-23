/**
 * Title and description check over dist/ (run by `npm run build` via postbuild, and by the gate
 * workflow on main). The rules are in checkMeta(), tested by tests/data/meta.test.ts.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chars, DESCRIPTION_MAX, DESCRIPTION_MIN, TITLE_MAX } from '../src/lib/seo/meta';

export interface PageMeta { page: string; html: string }

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s: string) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
  hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : NAMED[name] ?? all);

/** Every value a page gives for one slot; a page should give exactly one. */
const metaValues = (head: string, key: string) =>
  [...head.matchAll(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`, 'g'))].map((m) => decode(m[1]).trim());

export function checkMeta(pages: PageMeta[]): string[] {
  const errors: string[] = [];
  const seen = { title: new Map<string, string>(), description: new Map<string, string>() };
  for (const { page, html } of pages) {
    const fail = (m: string) => errors.push(`${page}: ${m}`);
    const head = html.split('</head>')[0];
    const titles = [...head.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => decode(m[1]).trim());
    const descriptions = metaValues(head, 'description');
    if (titles.length > 1) fail('more than one <title>');
    if (descriptions.length > 1) fail('more than one meta description');
    const title = titles[0] ?? '', description = descriptions[0] ?? '';
    if (!title) fail('title is missing');
    if (!description) fail('description is missing');
    if (chars(title) > TITLE_MAX) fail(`title is ${chars(title)} characters, over ${TITLE_MAX}: "${title}"`);
    if (description && (chars(description) < DESCRIPTION_MIN || chars(description) > DESCRIPTION_MAX)) {
      fail(`description is ${chars(description)} characters, outside ${DESCRIPTION_MIN}–${DESCRIPTION_MAX}: "${description}"`);
    }
    if (title && title === description) fail('description repeats the title');
    for (const [field, value] of [['title', title], ['description', description]] as const) {
      if (/build fails/i.test(value)) fail(`${field} contains "build fails"`);
      if (!value) continue;
      const other = seen[field].get(value);
      if (other) fail(`${field} is the same as on ${other}`);
      else seen[field].set(value, page);
    }
    for (const [key, expected] of [
      ['og:title', title], ['twitter:title', title], ['og:description', description], ['twitter:description', description],
    ]) {
      if (metaValues(head, key).join('\n') !== expected) fail(`${key} differs from the page's own ${key.split(':')[1]}`);
    }
    if (!metaValues(head, 'og:image:alt')[0]) fail('og:image:alt is missing');
  }
  return errors;
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dist = join(process.cwd(), 'dist');
  const files = existsSync(dist) ? walk(dist).filter((f) => f.endsWith('.html')) : [];
  if (!files.length) { console.error('No built pages in dist/. Run `npm run build` first.'); process.exit(1); }
  const errors = checkMeta(files.map((f) => ({ page: relative(dist, f).split(sep).join('/').replace(/\.html$/, ''), html: readFileSync(f, 'utf8') })));
  for (const e of errors) console.error(`ERROR ${e}`);
  if (errors.length) { console.error(`\nMeta check failed with ${errors.length} error(s).`); process.exit(1); }
  console.log(`Meta check passed (${files.length} pages, every title and description distinct).`);
}
