import type { APIRoute } from 'astro';
import { abs } from '../lib/seo/site';

// All public assets are crawlable. Non-indexable pages carry a robots meta tag.
export const GET: APIRoute = () => new Response(`# Search engines
User-agent: Googlebot
User-agent: Googlebot-Image
User-agent: Bingbot
User-agent: Applebot
User-agent: DuckDuckBot
User-agent: YandexBot
Allow: /

# AI search and answer engines (retrieval for answers that cite and link sources)
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: DuckAssistBot
User-agent: MistralAI-User
Allow: /

# AI model-training crawlers and opt-out tokens. Allowed by choice; change Allow to Disallow
# here to opt out of training without affecting search or answer-engine retrieval above.
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: Amazonbot
User-agent: Meta-ExternalAgent
Allow: /

# Everyone else
User-agent: *
Allow: /

Sitemap: ${abs('/sitemap.xml')}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
