/**
 * Post-build SEO consistency check over dist/ (run by `npm run build` via postbuild).
 *  - sitemap.xml lists exactly the built pages that are indexable, by their canonical URL
 *  - noindex pages are absent from the sitemap; indexable pages have a self-referencing canonical
 *  - every JSON-LD block parses, has unique @ids, and its breadcrumbs, formula and dateModified
 *    match visible page content
 *  - no page metadata, robots.txt, sitemap, feed or manifest uses storefront wording
 *  - the home page and /atlas publish the Dataset node with its licence
 *  - robots.txt points at the sitemap and blocks nothing; llms.txt links only to sitemap URLs
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { DATA_LICENSE } from '../src/lib/seo/site';

const SITE = 'https://peptidehelix.com';
const dist = join(process.cwd(), 'dist');
const errors: string[] = [];
const fail = (m: string) => errors.push(m);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const text = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');

// Sitemap
const sitemapPath = join(dist, 'sitemap.xml');
if (!existsSync(sitemapPath)) { console.error('dist/sitemap.xml missing'); process.exit(1); }
const sitemap = readFileSync(sitemapPath, 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (new Set(locs).size !== locs.length) fail('sitemap.xml has duplicate <loc> entries');
for (const m of sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
  if (Number.isNaN(Date.parse(m[1]))) fail(`sitemap.xml: invalid lastmod ${m[1]}`);
  if (Date.parse(m[1]) > Date.now() + 60_000) fail(`sitemap.xml: lastmod in the future ${m[1]}`);
}
const inSitemap = new Set(locs);

/** Storefront wording that must never describe this site to a crawler or a link preview. */
const STOREFRONT = /\b(buy|shop|store|order now|add to cart|for sale|discount|free shipping|high[\s-]quality|premium|lowest|cheap|wholesale)\b/i;
const storefront = (where: string, value: string) => {
  const hit = value.match(STOREFRONT)?.[0];
  if (hit) fail(`${where}: storefront wording "${hit}" in "${value.slice(0, 120)}"`);
};
for (const name of ['robots.txt', 'sitemap.xml', 'feed.xml', 'site.webmanifest', 'llms.txt']) storefront(name, readFileSync(join(dist, name), 'utf8'));
const descriptions = new Map<string, string>();

// Pages
const pages = walk(dist).filter((f) => f.endsWith('.html'));
const builtUrls = new Set<string>();
for (const file of pages) {
  const rel = relative(dist, file).split(sep).join('/').replace(/\.html$/, '');
  const url = rel === 'index' ? `${SITE}/` : `${SITE}/${rel}`;
  const html = readFileSync(file, 'utf8');
  const history = rel.startsWith('compounds/') ? 'record-history' : ['index', 'about'].includes(rel) ? 'site-history' : null;
  if (history) {
    const blocks = [...html.matchAll(/<details\b[^>]*>/g)].filter(([tag]) => tag.includes(`id="${history}"`));
    // The home page shows its history block without an "updated" line linking to it.
    const linked = rel === 'index' || html.includes(`href="#${history}"`);
    if (!linked || blocks.length !== 1 || /\sopen\b/.test(blocks[0][0])) {
      fail(`${rel}: expected a local link to one collapsed #${history} block`);
    }
  }
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(html);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  builtUrls.add(url);
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  const metas = [...html.matchAll(/<meta (?:name|property)="(?:description|og:[a-z:]+|twitter:[a-z:]+)" content="([^"]*)"/g)].map((m) => m[1]);
  for (const value of [title, ...metas]) storefront(rel, value);
  if (!noindex) {
    if (!title.includes('PeptideHelix')) fail(`${rel}: <title> does not name PeptideHelix`);
    const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
    if (description.length < 40) fail(`${rel}: meta description is missing or under 40 characters`);
    if (descriptions.has(description)) fail(`${rel}: meta description repeats ${descriptions.get(description)}`);
    descriptions.set(description, rel);
  }
  if (['index', 'atlas'].includes(rel) && !html.includes('"@type":"Dataset"')) fail(`${rel}: no Dataset JSON-LD`);
  if (['index', 'atlas'].includes(rel) && !html.includes(`"license":"${DATA_LICENSE.url}"`)) fail(`${rel}: Dataset JSON-LD has no licence`);
  if (noindex) {
    if (inSitemap.has(url)) fail(`${rel}: noindex page is listed in sitemap.xml`);
    if (canonical && canonical !== url) fail(`${rel}: noindex page has a cross-page canonical (${canonical})`);
  } else {
    if (!inSitemap.has(url)) fail(`${rel}: indexable page missing from sitemap.xml (add it to src/lib/seo/routes.ts or mark it noindex)`);
    if (canonical !== url) fail(`${rel}: canonical ${canonical ?? '(none)'} is not ${url}`);
    if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) fail(`${rel}: expected exactly one <h1>`);
    if (!/<main[\s>]/.test(html)) fail(`${rel}: no <main> element`);
  }

  // Cloudflare rewrites a mail address outside these comments into a link that needs JavaScript.
  if (html.replace(/<!--email_off-->[\s\S]*?<!--\/email_off-->/g, '').includes('mailto:')) fail(`${rel}: mail link outside an email_off region`);

  const visible = text(html);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let data: { '@graph'?: Record<string, unknown>[] };
    try { data = JSON.parse(m[1]); } catch { fail(`${rel}: JSON-LD does not parse`); continue; }
    const nodes = data['@graph'] ?? [data as Record<string, unknown>];
    const ids = nodes.map((n) => n['@id']).filter(Boolean);
    if (new Set(ids).size !== ids.length) fail(`${rel}: duplicate @id in JSON-LD graph`);
    for (const n of nodes) {
      const type = n['@type'];
      if (['AggregateRating', 'Review', 'FAQPage', 'MedicalWebPage', 'Product', 'Offer'].includes(String(type))) fail(`${rel}: ${type} JSON-LD is not part of this reference`);
      if (type === 'BreadcrumbList') {
        const nav = html.match(/<nav aria-label="Breadcrumb"[\s\S]*?<\/nav>/)?.[0];
        if (!nav) { fail(`${rel}: BreadcrumbList without a visible breadcrumb`); continue; }
        for (const it of n.itemListElement as { name: string }[]) if (!text(nav).includes(it.name)) fail(`${rel}: breadcrumb "${it.name}" not visible`);
      }
      if (type === 'MolecularEntity') {
        const f = String(n.molecularFormula);
        if (!visible.includes(f)) fail(`${rel}: molecularFormula ${f} not shown on the page`);
      }
      if (typeof n.dateModified === 'string' && !html.includes(`datetime="${n.dateModified}"`)) fail(`${rel}: dateModified not shown on the page`);
    }
  }
}
for (const loc of locs) if (!builtUrls.has(loc)) fail(`sitemap.xml lists ${loc}, which was not built`);

// robots.txt
const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) fail('robots.txt does not reference /sitemap.xml');
if (/^Disallow:\s*\/\s*$/m.test(robots)) fail('robots.txt disallows the whole site for some crawler');

// llms.txt
for (const name of ['llms.txt', 'llms-full.txt']) {
  const p = join(dist, name);
  if (!existsSync(p)) { fail(`dist/${name} missing`); continue; }
  const md = readFileSync(p, 'utf8');
  if (!md.startsWith('# PeptideHelix')) fail(`${name}: must start with "# PeptideHelix"`);
  if (name === 'llms.txt') {
    for (const m of md.matchAll(/\]\((https:\/\/peptidehelix\.com[^)]*)\)/g)) {
      const u = m[1];
      if (!inSitemap.has(u) && !u.endsWith('/llms-full.txt') && !u.endsWith('/sitemap.xml')) fail(`llms.txt links to ${u}, which is not an indexable page`);
    }
  }
}

if (errors.length) {
  for (const e of errors) console.error(`ERROR ${e}`);
  console.error(`\nSEO check failed with ${errors.length} error(s).`);
  process.exit(1);
}
console.log(`SEO check passed (${locs.length} sitemap URLs, ${pages.length} HTML pages).`);
