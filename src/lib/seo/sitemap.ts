export interface SitemapEntry { loc: string; lastmod?: string | null }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** W3C datetime at second precision (drops the meaningless .000 milliseconds). */
const w3c = (iso: string) => iso.replace(/\.\d+Z$/, 'Z');

/** A compact urlset sitemap. <lastmod> is written only when a real date is known. */
export function sitemapXml(entries: SitemapEntry[]): string {
  const urls = entries.map((e) => `<url><loc>${esc(e.loc)}</loc>${e.lastmod ? `<lastmod>${esc(w3c(e.lastmod))}</lastmod>` : ''}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
