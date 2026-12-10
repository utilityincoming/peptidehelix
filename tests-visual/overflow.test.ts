/**
 * Fails if any page scrolls horizontally (documentElement.scrollWidth >
 * window.innerWidth) at each configured viewport width. Needs a built dist/ and
 * Playwright, so it is kept out of the default `npm test` glob and CI; run it
 * with `npm run test:visual` (which builds first).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { serveDist, loadChromium, PAGES, WIDTHS } from '../scripts/visual-util';

let server: Server;
let base: string;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let browser: any;

beforeAll(async () => {
  ({ server, base } = await serveDist());
  browser = await (await loadChromium()).launch({ executablePath: process.env.CHROME_PATH });
}, 120_000);

afterAll(async () => {
  await browser?.close();
  server?.close();
});

describe('no horizontal overflow', () => {
  for (const width of WIDTHS) {
    for (const path of PAGES) {
      it(`${path} @ ${width}px`, async () => {
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        try {
          const res = await page.goto(base + path, { waitUntil: 'networkidle' });
          expect(res?.ok(), `${path} returned ${res?.status()}`).toBe(true);
          const { scrollWidth, innerWidth } = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          }));
          expect(scrollWidth, `${path} @ ${width}: scrollWidth ${scrollWidth} > innerWidth ${innerWidth}`).toBeLessThanOrEqual(innerWidth);
        } finally {
          await ctx.close();
        }
      }, 60_000);
    }
  }
});

it('keeps family selection, the inspector and keyboard focus synchronized', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/analogs/ghrh');
    const node = page.locator('.lineage svg [data-peptide="cjc-1295"]');
    await node.focus();
    await page.keyboard.press('Enter');
    expect(await page.locator('#inspector[open] h2').first().textContent()).toBe('CJC-1295');
    expect(await page.locator('.msa tr.selected').getAttribute('data-row')).toBe('cjc-1295');
    expect(await page.locator('[data-edge~="cjc-1295"].connected').count()).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    expect(await page.locator(':focus').getAttribute('data-peptide')).toBe('cjc-1295');
    await page.locator('[data-toggle] input').check();
    expect(await page.locator('ph-alignment.highlight .residue[data-modified]').first().textContent()).toContain('D-Ala');
  } finally {
    await page.close();
  }
});
