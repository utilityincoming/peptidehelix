import { allCompounds } from '../compounds';
import { abs } from './site';
import { lastModified } from './lastmod';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** RSS of compound records from version-history dates. Dates are omitted when history is unavailable. */
export async function feedXml(): Promise<string> {
  const all = await allCompounds();
  const items = all.map((c) => {
    const when = lastModified([`src/content/compounds/${c.id}.yaml`]);
    return { name: c.data.name, path: `/compounds/${c.id}`, when, blurb: c.data.class };
  });
  const body = items.map((item) => `  <item>
    <title>${esc(item.name)}</title>
    <link>${esc(abs(item.path))}</link>
    <guid>${esc(abs(item.path))}</guid>
    <description>${esc(item.blurb)}</description>
    ${item.when ? `<pubDate>${esc(new Date(item.when).toUTCString())}</pubDate>` : ''}
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>PeptideHelix records</title>
  <link>${esc(abs('/'))}</link>
  <description>Compound records in the citation-enforced peptide atlas, with version-history dates.</description>
${body}
</channel>
</rss>
`;
}
