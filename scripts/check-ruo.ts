/**
 * The research-use sentence is one constant, shown on the product panels only.
 * Source files must not invent a second phrasing.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'yaml';
import { RUO_LABEL } from '../src/lib/ruo';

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
const records = join(root, 'src/content/compounds');
for (const name of readdirSync(records).filter((f) => f.endsWith('.yaml'))) {
  const file = `compounds/${name.replace(/\.yaml$/, '.html')}`;
  const html = readFileSync(join(dist, file), 'utf8');
  const { commerce } = parse(readFileSync(join(records, name), 'utf8')) as { commerce?: unknown };
  if (!commerce) {
    if (/data-commerce|data-ruo="panel"|\/api\/checkout/.test(html)) fail(`${file} shows a product panel but its record has no commerce block`);
    continue;
  }
  if (!html.includes('data-ruo="panel"') || !html.includes(RUO_LABEL)) fail(`${file} is missing the research-use label on its product panel`);
  for (const match of html.matchAll(/research use only/gi)) {
    const start = (match.index ?? 0) - 'For laboratory '.length;
    if (!html.startsWith(RUO_LABEL, start)) fail(`${file}: research-use phrasing is not the canonical label`);
  }
}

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
