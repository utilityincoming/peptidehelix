import { globSync, statSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const fonts = globSync('dist/**/*.{woff,woff2,ttf,otf}');
assert(fonts.length && fonts.every(file => file.endsWith('.woff2')), 'Only WOFF2 should ship');
const bytes = fonts.reduce((sum, file) => sum + statSync(file).size, 0);
console.log(`Fonts: ${bytes} bytes`);
assert(bytes <= 120_000, 'Font budget exceeded');
for (const format of ['avif', 'webp']) {
  const file = `dist/hero/ribbon-1200.${format}`;
  assert(statSync(file).size <= 90_000, file + ' exceeds 90 KB');
}
for (const file of globSync('dist/**/*.html')) {
  const html = readFileSync(file, 'utf8');
  const hints = [...html.matchAll(/<link\b[^>]*rel="preload"[^>]*as="font"[^>]*>/g)].map(([tag]) => tag.match(/href="([^"]+)"/)?.[1]);
  const preloaded = /^dist\/(?:(?:index|atlas|atlas\/(?:timeline|evidence)|learn|compare)\.html|(?:compounds|learn|compare|analogs)\/)/.test(file);
  assert.deepEqual(hints.sort(), preloaded ? ['/fonts/inter.woff2', '/fonts/serif.woff2'] : [], file);
  assert(!/cloudflareinsights|data-cf-beacon/i.test(html), 'Unexpected analytics on ' + file);
  assert((html.match(/\/_vercel\/insights\/script\.js/g) ?? []).length <= 1, 'Multiple analytics scripts on ' + file);
}
