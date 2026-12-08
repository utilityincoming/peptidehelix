/**
 * Build, serve dist/ with the vercel.json headers, and save full-page
 * screenshots of every page in PAGES at each width in WIDTHS into screenshots/
 * (gitignored). Usage: npx tsx scripts/screenshots.ts [--no-build]
 *
 * Not run in CI; needs Playwright (resolved by scripts/visual-util.ts).
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { build, serveDist, loadChromium, PAGES, WIDTHS } from './visual-util';

const slug = (p: string) => (p === '/' ? 'home' : p.replace(/^\//, '').replace(/\//g, '-'));

async function main() {
  if (!process.argv.includes('--no-build')) await build();
  const outDir = join(process.cwd(), 'screenshots');
  mkdirSync(outDir, { recursive: true });

  const { server, base } = await serveDist();
  const chromium = await loadChromium();
  const browser = await chromium.launch();
  try {
    for (const width of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      for (const path of PAGES) {
        const res = await page.goto(base + path, { waitUntil: 'networkidle' });
        if (!res || !res.ok()) throw new Error(`${path} returned ${res ? res.status() : 'no response'}`);
        const file = join(outDir, `${slug(path)}-${width}.png`);
        await page.screenshot({ path: file, fullPage: true });
        console.log(`${path} @ ${width} → ${file}`);
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
