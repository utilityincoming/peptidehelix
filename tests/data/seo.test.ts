import { describe, expect, it } from 'vitest';
import { sitemapXml } from '../../src/lib/seo/sitemap';
import { breadcrumbNode, graph, organizationNode, serializeJsonLd, webPageNode, websiteNode } from '../../src/lib/seo/jsonld';
import { ORG_ID, WEBSITE_ID } from '../../src/lib/seo/site';
import { lastModified } from '../../src/lib/seo/lastmod';

describe('sitemapXml', () => {
  it('escapes URLs and omits lastmod when no real date is known', () => {
    const xml = sitemapXml([{ loc: 'https://peptidehelix.com/a?b=1&c=2' }, { loc: 'https://peptidehelix.com/x', lastmod: '2026-01-02T00:00:00.000Z' }]);
    expect(xml).toContain('<loc>https://peptidehelix.com/a?b=1&amp;c=2</loc>');
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
    expect(xml).toContain('<lastmod>2026-01-02T00:00:00Z</lastmod>');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });
});

describe('JSON-LD graph', () => {
  const url = 'https://peptidehelix.com/compounds/x';
  const g = graph([
    organizationNode(),
    websiteNode(),
    webPageNode({ type: 'WebPage', url, name: 'X', description: 'd', image: 'https://peptidehelix.com/og/x.png', hasBreadcrumb: true }),
    breadcrumbNode(url, [{ name: 'Home', path: '/' }, { name: 'X', path: '/compounds/x' }]),
  ]) as { '@graph': Record<string, unknown>[] };

  it('links nodes by stable @id', () => {
    const ids = g['@graph'].map((n) => n['@id']);
    expect(ids).toEqual([ORG_ID, WEBSITE_ID, url, `${url}#breadcrumb`]);
    expect(g['@graph'][2].isPartOf).toEqual({ '@id': WEBSITE_ID });
    expect(g['@graph'][1].publisher).toEqual({ '@id': ORG_ID });
  });

  it('publishes no sameAs until real profiles are configured', () => {
    expect(organizationNode()).not.toHaveProperty('sameAs');
  });

  it('cannot break out of the script element', () => {
    const s = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(s).not.toContain('<');
    expect(JSON.parse(s).name).toBe('</script><script>alert(1)</script>');
  });
});

describe('lastModified', () => {
  it('returns null rather than a made-up date for files with no history', () => {
    expect(lastModified(['does/not/exist.yaml'])).toBeNull();
    expect(lastModified([])).toBeNull();
  });
});
