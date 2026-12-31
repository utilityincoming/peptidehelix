import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

// Use the same local redirects, compression and headers as the Lighthouse job.
export async function checkPerformance(base: string) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] });
  try {
    for (const width of [1280, 390]) {
      for (const path of ['/compounds', '/compounds/semaglutide', '/literature']) {
        const page = await browser.newPage({ viewport: { width, height: 850 }, deviceScaleFactor: width === 390 ? 2 : 1 });
        const session = await page.context().newCDPSession(page);
        await session.send('Network.enable');
        await session.send('Network.emulateNetworkConditions', {
          offline: false, connectionType: 'cellular4g', latency: 150,
          downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8,
        });
        const requests: string[] = [];
        page.on('request', request => requests.push(request.url()));
        const response = await page.goto(base + path, { waitUntil: 'networkidle' });
        assert(response?.ok(), path + ' failed to load');
        const cls = await page.evaluate(async () => {
          await document.fonts.ready;
          const observer = new PerformanceObserver(() => {});
          observer.observe({ type: 'layout-shift', buffered: true });
          const entries = observer.takeRecords() as (PerformanceEntry & { hadRecentInput: boolean; value: number })[];
          observer.disconnect();
          // CLS is the largest session window, with at most 1s between shifts and 5s total.
          let start = 0, previous = 0, total = 0, worst = 0;
          for (const { hadRecentInput, value, startTime } of entries) {
            if (hadRecentInput) continue;
            if (!total || startTime - start >= 5000 || startTime - previous >= 1000) {
              start = startTime;
              total = 0;
            }
            total += value;
            previous = startTime;
            worst = Math.max(worst, total);
          }
          return worst;
        });
        const name = `${path} at ${width}px`;
        console.log(`${name}: ${requests.length} requests, CLS ${cls.toFixed(5)}`);
        assert(cls <= 0.02, name + ' exceeds CLS 0.02');
        assert(!requests.some(url => /cloudflareinsights|\/cdn-cgi\/rum|\/stamps\//i.test(url)), name + ' loaded a beacon or external stamp');
        if (path === '/compounds') {
          assert(requests.length <= 60, name + ' exceeds 60 requests');
          const stamps = await page.locator('.plate-stamp use').count();
          assert(stamps > 0 && stamps === await page.locator('symbol[id^="stamp-"]').count(), 'Missing atlas stamp symbols');
        }
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
