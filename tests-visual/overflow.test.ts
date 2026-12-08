/**
 * Fails if any page scrolls horizontally (documentElement.scrollWidth >
 * window.innerWidth) at 390, 768 or 1280 px. Needs a built dist/ and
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
  browser = await (await loadChromium()).launch();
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
