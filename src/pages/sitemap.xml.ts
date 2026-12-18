import type { APIRoute } from 'astro';
import { indexableRoutes, routeLastModified } from '../lib/seo/routes';
import { sitemapXml } from '../lib/seo/sitemap';
import { abs } from '../lib/seo/site';

/** /sitemap.xml: canonical, indexable pages only, with lastmod from version history when known. */
export const GET: APIRoute = async () => {
  const routes = await indexableRoutes();
  const seen = new Set<string>();
  const unique = routes.filter((r) => (seen.has(r.path) ? false : (seen.add(r.path), true)));
  const xml = sitemapXml(unique.map((r) => ({ loc: abs(r.path), lastmod: routeLastModified(r) })));
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
