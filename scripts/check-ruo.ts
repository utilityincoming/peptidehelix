/**
 * The research-use sentence is one constant, rendered in five places, with no second phrasing.
 * The site-wide footer alone renders the short form (RUO_LABEL_SHORT); every point-of-sale
 * surface (product panel, cart, checkout line item, confirmation) carries the full RUO_LABEL.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { RUO_LABEL, RUO_LABEL_SHORT } from '../src/lib/ruo';
import { confirmationText, lineItemDescription } from '../src/lib/payments/copy';
import type { Order } from '../src/lib/payments/types';

const root = process.cwd();
const fail = (m: string) => { console.error(m); process.exitCode = 1; };

const phrase = /research use only|not for human/i;
function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === '.astro') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

for (const file of [...walk(join(root, 'src')), ...walk(join(root, 'api'))]) {
  const rel = relative(root, file).replace(/\\/g, '/');
  if (rel === 'src/lib/ruo.ts') continue;
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    if (phrase.test(line)) fail(`${rel}:${i + 1}: research-use phrasing must come from RUO_LABEL`);
  });
}

const dist = join(root, 'dist');
const footerTag = `<p data-ruo="footer">${RUO_LABEL_SHORT}</p>`;
const surfaces: [string, string, string][] = [
  ['index.html', 'data-ruo="footer"', footerTag],
  ['cart.html', 'data-ruo="cart"', `<p data-ruo="cart">${RUO_LABEL}</p>`],
  ['compounds/bpc-157.html', 'data-ruo="panel"', RUO_LABEL],
];
for (const [file, marker, expectedText] of surfaces) {
  const html = readFileSync(join(dist, file), 'utf8');
  if (!html.includes(marker) || !html.includes(expectedText)) fail(`${file} is missing the research-use label at ${marker}`);
  if (!html.includes(footerTag)) fail(`${file}: footer is missing the short research-use label`);
  for (const match of html.matchAll(/research use only/gi)) {
    const start = (match.index ?? 0) - 'For laboratory '.length;
    const full = html.startsWith(RUO_LABEL, start);
    const footer = html.startsWith(footerTag, start - '<p data-ruo="footer">'.length);
    if (!full && !footer) fail(`${file}: research-use phrasing is not the canonical label`);
  }
}

if (!lineItemDescription('Example', '5 mg').includes(RUO_LABEL)) fail('checkout line item description is missing the label');
const order: Order = {
  sessionId: 'man_check',
  railId: 'manual',
  status: 'awaiting_payment',
  items: [{ sku: 'X', name: 'Example (5 mg)', quantity: 1, unitAmount: 100, currency: 'usd', description: lineItemDescription('Example', '5 mg') }],
  customer: { email: 'a@b.co', name: 'A' },
  currency: 'usd',
  total: 100,
  instructions: 'Awaiting payment.',
};
if (!confirmationText(order).includes(RUO_LABEL)) fail('confirmation email is missing the label');

const feed = readFileSync(join(dist, 'feed.xml'), 'utf8');
if (!feed.includes('<rss version="2.0">') || !feed.includes('<item>') || !feed.includes('</rss>')) fail('feed.xml is not an RSS document');
if (feed.includes('<title></title>')) fail('feed.xml has an empty title');

const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
const agents = [...robots.matchAll(/^User-agent:\s*(\S+)\s*$/gm)].map((m) => m[1]);
const expected = ['Googlebot', 'Googlebot-Image', 'Bingbot', 'Applebot', 'DuckDuckBot', 'YandexBot', 'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'DuckAssistBot', 'MistralAI-User', 'GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Amazonbot', 'Meta-ExternalAgent', '*'];
for (const name of expected) if (!agents.includes(name)) fail(`robots.txt does not name ${name}`);
if (!robots.includes('# Training-crawler block')) fail('robots.txt is missing the training-crawler block label');

if (process.exitCode) process.exit(process.exitCode);
console.log('RUO label, feed and robots checks passed.');
