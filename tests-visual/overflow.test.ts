/**
 * Fails if any page scrolls horizontally (documentElement.scrollWidth >
 * window.innerWidth) at each configured viewport width. Needs a built dist/ and
 * Playwright, so it is kept out of the default `npm test` glob; run it with
 * `npm run test:visual` (which builds first). CI runs it in the `visual` job.
 */
import { unzipSync, strFromU8 } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { readdirSync, readFileSync } from 'node:fs';
import { serveDist, loadChromium, LESSONS, PAGES, WIDTHS } from '../scripts/visual-util';

let server: Server;
let base: string;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let browser: any;

beforeAll(async () => {
  if (process.env.CHECK_PRODUCTION === '1') base = 'https://peptidehelix.com';
  else ({ server, base } = await serveDist());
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

it('keeps lesson tables whole and readable on phones', async () => {
  const page = await browser.newPage();
  try {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of LESSONS) {
        await page.goto(base + path);
        const found = await page.evaluate(async () => {
          await document.fonts.ready;
          document.querySelectorAll('details').forEach(d => { d.open = true; });
          const split: string[] = [];
          for (const cell of document.querySelectorAll('.learning :is(th, td)')) {
            const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              // A residue run is one long string and may wrap.
              if (node.parentElement!.closest('.residue-run')) continue;
              for (const word of node.textContent!.matchAll(/[A-Za-z0-9.]+/g)) {
                const range = document.createRange();
                range.setStart(node, word.index);
                range.setEnd(node, word.index + word[0].length);
                if (new Set([...range.getClientRects()].map(r => Math.round(r.top))).size > 1) split.push(word[0]);
              }
            }
          }
          // Tables folded inside a dark plate take the plate's own text colour, not the page's.
          const faint = [...document.querySelectorAll('.sequence-plate details :is(th, td)')]
            .filter(cell => getComputedStyle(cell).color !== getComputedStyle(cell.closest('.sequence-plate')!).color).length;
          return { split, faint, spill: document.documentElement.scrollWidth - window.innerWidth };
        });
        expect(found, `${path} @ ${width}px`).toEqual({ split: [], faint: 0, spill: 0 });
      }
    }
  } finally {
    await page.close();
  }
}, 60_000);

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

it('combines atlas filters with search and resets the full catalog', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/atlas');
    const atlas = page.locator('ph-search[data-atlas]');
    const results = atlas.locator('[data-search]:visible');
    const total = await results.count();
    await atlas.getByText('31+ residues', { exact: true }).click();
    await atlas.getByText('With PDB', { exact: true }).click();
    expect(await results.count()).toBeGreaterThan(0);
    expect(await results.evaluateAll((cards: HTMLElement[]) => cards.every(c =>
      c.dataset.length === 'over30' && c.dataset.structure === 'experimental'))).toBe(true);
    await atlas.getByRole('button', { name: 'Reset filters' }).click();
    await atlas.getByText('GHRH', { exact: true }).first().click();
    await atlas.getByText('No structure available', { exact: true }).first().click();
    await atlas.getByText('Non-canonical (D-AA / Aib)', { exact: true }).click();
    await atlas.getByRole('searchbox').fill('GRF');
    expect(await results.count()).toBe(1);
    expect(await results.textContent()).toContain('CJC-1295');
    await atlas.getByRole('searchbox').fill('no-such-plate');
    expect(await results.count()).toBe(0);
    await atlas.getByRole('button', { name: 'Reset filters' }).click();
    expect(await results.count()).toBe(total);
    expect(await atlas.locator('[role="status"], [data-role="status"]').textContent()).toBe(`Showing ${total} of ${total} plates`);
  } finally {
    await page.close();
  }
});

it('shows results first on a phone, with filters behind a button and removable chips', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(base + '/atlas');
    expect((await page.locator('.plate-card').first().boundingBox())!.y).toBeLessThan(600);
    const toggle = page.locator('[data-filters-toggle]');
    const option = page.locator('.atlas-filters').getByText('VIP', { exact: true });
    expect(await option.isVisible()).toBe(false);
    await toggle.click();
    expect(await toggle.getAttribute('aria-expanded')).toBe('true');
    await option.click();
    expect(await page.locator('.plate-card:visible').count()).toBe(3);
    expect(await toggle.textContent()).toBe('Filters 1');
    await page.getByRole('button', { name: 'Remove filter: VIP' }).click();
    expect(await page.locator('.plate-card:visible').count()).toBe(await page.locator('.plate-card').count());
    expect(await page.locator('[data-role="chips"] li').count()).toBe(0);
  } finally {
    await page.close();
  }
});

it('shows the structure on the first screen and loads the 3D viewer only on request', async () => {
  const page = await browser.newPage();
  const requests: string[] = [];
  page.on('request', (r: { url: () => string }) => requests.push(r.url()));
  try {
    await page.goto(base + '/compounds/semaglutide', { waitUntil: 'networkidle' });
    expect((await page.locator('[data-role="stage"]').boundingBox())!.y).toBeLessThan(400);
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(500);
    expect(requests.filter((u) => u.includes('/structures/'))).toEqual([]);
    await page.locator('[data-role="load"]').click();
    await page.waitForFunction(() => document.querySelector('.viewer-host') || !document.querySelector('[data-role="stage"]'));
    await page.goto(base + '/compounds/bpc-157');
    expect(await page.locator('#struct-h').count()).toBe(1);
    expect(await page.locator('ph-viewer').count()).toBe(0);
  } finally {
    await page.close();
  }
});

it('keeps the compare page still while its tool loads, and leaves it out without scripting', async () => {
  for (const [width, query] of [[390, ''], [1280, ''], [390, '?ids=glp-1'], [1280, '?ids=glp-1'], [1280, '?ids=']] as const) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    try {
      // Delay scripts so the page is painted before the tool draws.
      await page.route('**/*.js', async (route: { continue: () => Promise<void> }) => { await new Promise(r => setTimeout(r, 400)); await route.continue(); });
      await page.goto(base + '/compare' + query, { waitUntil: 'networkidle' });
      expect(await page.locator('#comparison').isVisible()).toBe(true);
      const shift = await page.evaluate(() => new Promise<number>(resolve => {
        new PerformanceObserver(list => resolve(list.getEntries().reduce((sum, e) => sum + (e as unknown as { value: number }).value, 0))).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => resolve(0), 500);
      }));
      expect(shift, `${width}px ${query}`).toBeLessThan(0.05);
    } finally {
      await page.close();
    }
  }
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 850 } });
  try {
    const page = await context.newPage();
    await page.goto(base + '/compare');
    expect(await page.locator('#comparison').isVisible()).toBe(false);
    expect((await page.getByRole('heading', { name: 'Cited comparisons' }).boundingBox())!.y).toBeLessThan(500);
  } finally {
    await context.close();
  }
});

it('lists every published lesson, and keeps each figure caption clear of its figure', async () => {
  const built = readdirSync('dist/learn').filter(f => f.endsWith('.html')).map(f => `/learn/${f.replace('.html', '')}`);
  expect([...LESSONS].sort()).toEqual(built.sort());
  for (const width of [320, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      for (const path of LESSONS) {
        await page.goto(base + path, { waitUntil: 'networkidle' });
        const { captions, covered } = await page.evaluate(() => {
          const pairs = [...document.querySelectorAll('.lesson-hero figure > figcaption')]
            .flatMap(c => [...c.parentElement!.children].filter(e => e !== c).map(e => [c, e]));
          const hit = pairs.filter(([c, e]) => {
            const [a, b] = [c.getBoundingClientRect(), e.getBoundingClientRect()];
            return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
          });
          return { captions: pairs.length, covered: hit.map(([c, e]) => `${c.textContent!.trim().slice(0, 30)} over ${e.tagName}`) };
        });
        expect(captions, `${path} has no captioned figure`).toBeGreaterThan(0);
        expect(covered, `${path} @ ${width}px`).toEqual([]);
      }
    } finally {
      await page.close();
    }
  }
}, 60_000);

it('sets text at 12px or more', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 850 } });
  try {
    for (const path of ['/', '/atlas', '/compare', '/mass-check', '/compounds/semaglutide', '/analogs/glp-1', '/classes/amidated', '/about', '/learn', ...LESSONS, '/embed/semaglutide']) {
      await page.goto(base + path, { waitUntil: 'networkidle' });
      const small = await page.evaluate(() => [...document.querySelectorAll('body *')]
        .filter(e => !e.closest('svg, sub, sup, .glyph.long') && e.checkVisibility() && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim()))
        .filter(e => parseFloat(getComputedStyle(e).fontSize) < 12).map(e => `${e.tagName}.${e.className}: ${e.textContent!.trim().slice(0, 40)}`));
      expect(small, path).toEqual([]);
    }
  } finally {
    await page.close();
  }
});

it('groups parent deletions and jumps using published reference numbers', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(base + '/analogs/ghrh');
    for (const id of ['cjc-1295', 'sermorelin']) {
      const labels = page.locator(`[data-card="${id}"] .edit-label`);
      const deletions = labels.filter({ hasText: 'deletion' });
      expect(await deletions.count()).toBe(1);
      expect(await deletions.textContent()).toBe('30–44 deletion');
    }
    await page.locator('[data-card="cjc-1295"] .edit-label').first().hover();
    expect(await page.locator('.msa tr.selected').getAttribute('data-row')).toBe('cjc-1295');
    await page.goto(base + '/analogs/glp-1');
    await page.getByRole('combobox', { name: 'Jump to reference residue number' }).selectOption('37');
    expect(await page.locator('.residue:focus').getAttribute('aria-label')).toContain('Ref. 37');
    expect(await page.locator('.track').evaluate((track: HTMLElement) => track.scrollLeft)).toBeGreaterThan(0);
  } finally {
    await page.close();
  }
});

it('keeps four atlas choices in order across reload and exports a vector comparison', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(base + '/atlas');
    const ids = ['ghrh', 'cjc-1295', 'vip', 'pacap-38'];
    for (const slug of ids) await page.locator(`[data-compare][value="${slug}"]`).check();
    expect(await page.locator('[data-compare]:enabled').count()).toBe(4);
    await page.locator('.compare-tray a').click();
    await page.waitForSelector('#alignment .residue');
    await page.reload();
    await page.waitForSelector('#alignment .residue');
    expect(new URL(page.url()).searchParams.get('ids')).toBe(ids.join(','));
    expect(await page.locator('#alignment tbody tr').count()).toBe(4);
    expect(await page.locator('#alignment [data-modified]').first().textContent()).toContain('D-Ala');
    expect(await page.locator('#charts output').count()).toBe(24);
    expect(await page.locator('#models article').count()).toBe(4);
    const download = page.waitForEvent('download');
    await page.locator('#save-chart').click();
    expect((await download).suggestedFilename()).toBe('peptidehelix-comparison.svg');
    await page.getByLabel('Peptide 4', { exact: true }).selectOption('');
    expect(await page.locator('#alignment tbody tr').count()).toBe(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  } finally {
    await page.close();
  }
});

it('keeps both explorer views and the plate grid in sync with family and text filters', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 840 } });
  try {
    await page.goto(base + '/atlas');
    await page.click('[data-view="plot"]');
    const points = page.locator('.plot-area circle');
    const cards = page.locator('.plate-card:visible');
    expect(await points.count()).toBe(await cards.count());
    await page.getByLabel('X axis').selectOption('3');
    await page.getByLabel('Inspect plate').selectOption('vip');
    expect(await page.locator('.preview-link').getAttribute('href')).toBe('/compounds/vip');
    await page.click('[data-view="network"]');
    expect(await page.locator('[data-edge="glp-1 glp-2"]').count()).toBe(1);
    await page.locator('.family-key button').filter({ hasText: 'VIP' }).click();
    expect(await points.count()).toBe(3);
    await page.fill('#q', 'PHM-27');
    expect(await points.count()).toBe(1);
    expect(await cards.count()).toBe(1);
    expect(await page.locator('.preview-link').getAttribute('href')).toBe('/compounds/phm-27');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.fill('#q', 'unmatched');
    expect(await page.locator('[data-empty]').isVisible()).toBe(true);
    await page.click('[data-reset]');
    expect(await points.count()).toBe(await cards.count());
  } finally {
    await page.close();
  }
});

it('says a peptide has no pI instead of printing the end of the scale', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors: string[] = [];
  page.on('pageerror', (e: Error) => errors.push(e.message));
  try {
    await page.goto(base + '/compounds/neuromedin-b', { waitUntil: 'networkidle' });
    const text = await page.locator('main').innerText();
    expect(text).toContain('None (charge never crosses zero)');
    expect(text).toContain('so there is no pI');
    expect(text).not.toContain('14.00');

    await page.goto(base + '/atlas', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Property map', exact: true }).click();
    const dots = page.locator('.plot-area circle');
    const all = await dots.count();
    const note = page.locator('[data-unplotted]');
    expect(await note.isVisible()).toBe(false);
    await page.getByLabel('Y axis').selectOption({ label: 'Isoelectric point' });
    expect(await dots.count()).toBe(all - 6);
    expect(await note.innerText()).toContain('no isoelectric point');
    // A peptide that is not on the map can still be inspected.
    await page.getByLabel('Inspect plate').selectOption('neuromedin-b');
    expect(await page.locator('.plot-preview dd').nth(2).innerText()).toBe('None');
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
}, 60_000);

it('sends each record section and tool to the lesson that explains it', async () => {
  const page = await browser.newPage();
  const lesson = (n: string) => LESSONS.find(p => p.startsWith(`/learn/${n}-`));
  const target = (scope: string) => page.locator(`${scope} [data-lesson-link] a`).evaluateAll((links: Element[]) => links.map(a => a.getAttribute('href')));
  try {
    await page.goto(base + '/compounds/semaglutide');
    for (const [heading, n] of [['seq-h', '01'], ['mods-h', '02'], ['wheel-h', '03'], ['struct-h', '04'], ['charge-h', '05'], ['gaps-h', '08']]) {
      expect(await target(`section[aria-labelledby="${heading}"]`), heading).toEqual([lesson(n)]);
    }
    for (const [path, n] of [['/mass-check', '06'], ['/compare', '07'], ['/compare/semaglutide-vs-glp-1', '07'], ['/compare/retatrutide-vs-tirzepatide', '07']]) {
      await page.goto(base + path);
      expect(await target('main'), path).toEqual([lesson(n)]);
    }
  } finally {
    await page.close();
  }
});

it('contains the full model residue strip on a narrow compound page', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 844 } });
  try {
    await page.goto(base + '/compounds/pacap-38');
    // Exercise post-load layout even on runners without WebGL.
    await page.locator('.model-inspect').evaluate((el: HTMLElement) => { el.hidden = false; });
    expect(await page.locator('.model-sequence button').count()).toBe(38);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  } finally {
    await page.close();
  }
});

it('searches the command palette by DOI, sequence and keyboard', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/methodology');
    await page.keyboard.press('Control+k');
    const links = page.locator('#global-search li a:visible');
    await page.keyboard.type('10.1021/acs.jmedchem.5b00726');
    await links.first().waitFor();
    expect(await links.first().textContent()).toContain('Cites DOI 10.1021/acs.jmedchem.5b00726');
    await page.locator('#global-search input').fill('GEPPPGK');
    expect(await links.count()).toBe(1);
    expect(await links.first().textContent()).toContain('Sequence match at residue 1');
    await page.keyboard.press('ArrowDown');
    expect(await page.locator(':focus').getAttribute('href')).toBe('/compounds/bpc-157');
    await page.keyboard.press('Enter');
    await page.waitForURL('**/compounds/bpc-157');
  } finally {
    await page.close();
  }
});

it('carries the compare selection from compound pages into the matrix', async () => {
  const page = await browser.newPage();
  try {
    for (const slug of ['glp-1', 'exenatide']) {
      await page.goto(base + '/compounds/' + slug);
      const toggle = page.locator('[data-compare-toggle]');
      await toggle.click();
      expect(await toggle.getAttribute('aria-pressed')).toBe('true');
    }
    await page.locator('.compare-tray a').click();
    await page.waitForSelector('.matrix');
    expect(new URL(page.url()).searchParams.get('ids')).toBe('glp-1,exenatide');
    const length = page.locator('.matrix tbody tr').first();
    expect(await length.locator('.matrix-delta').textContent()).toBe('+8');
    expect(await length.locator('td[data-differs]').count()).toBe(1);
    // Every row that differs is shown; the matching rows are folded, not dropped.
    const differing = await page.locator('#matrix tbody tr').count();
    expect(await page.locator('#matrix tbody tr:has(td[data-differs])').count()).toBe(differing);
    expect(await page.locator('#matrix-h').textContent()).toBe(`${differing} values differ`);
    const matching = page.locator('#matrix-same tbody tr');
    expect(differing + await matching.count()).toBe(13);
    expect(await page.locator('#source-coverage h3').allTextContents()).toEqual(['GLP-1 (7-37)', 'Exenatide']);
    expect(await page.locator('#source-coverage a[href$="#refs-h"]').count()).toBe(2);
    const residues = page.locator('#models .model-sequence button');
    expect(await residues.count()).toBe(70);
    expect(await residues.first().getAttribute('data-position')).toBe('7');
    expect(await residues.last().getAttribute('data-position')).toBe('39');
    expect(await matching.first().isVisible()).toBe(false);
    await page.locator('#matrix-same summary').click();
    expect(await matching.first().isVisible()).toBe(true);
    // The header row stays at the top of the frame while the frame scrolls.
    const gap = await page.locator('#matrix').evaluate((frame: HTMLElement) => {
      frame.scrollTop = frame.scrollHeight;
      return Math.abs(frame.querySelector('thead th')!.getBoundingClientRect().top - frame.getBoundingClientRect().top);
    });
    expect(gap).toBeLessThan(3);
  } finally {
    await page.close();
  }
});

it('keeps record sources and comparison links large enough for touch and keyboard access', async () => {
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    try {
      for (const [path, selector] of [
        ['/compounds/semaglutide', '.specs dl a'],
        ['/compare?ids=glp-1,semaglutide', '#source-coverage a'],
      ]) {
        await page.goto(base + path);
        const links = page.locator(selector);
        await links.first().waitFor();
        const sizes = await links.evaluateAll((nodes: HTMLAnchorElement[]) => nodes.map(link => {
          const { width, height } = link.getBoundingClientRect();
          return Math.min(width, height);
        }));
        expect(sizes.length).toBeGreaterThanOrEqual(4);
        expect(Math.min(...sizes), path + ' @ ' + width).toBeGreaterThanOrEqual(width <= 600 ? 44 : 32);
        await links.first().focus();
        await page.keyboard.press('Tab');
        expect(await links.nth(1).evaluate((a: Element) => document.activeElement === a)).toBe(true);
      }
      expect(await page.getByRole('link', { name: /Known gaps .* for Semaglutide/ }).count()).toBe(1);
    } finally {
      await page.close();
    }
  }
}, 60_000);

it('downloads record citations and emits action names without sequence or URL fields', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/compounds/semaglutide');
    await page.evaluate(() => {
      const events: unknown[] = [];
      Object.assign(window, { va: (type: string, data: unknown) => {
        if (type === 'event') events.push(data);
        document.body.dataset.events = JSON.stringify(events);
      } });
      document.querySelector('.record-key a[href^="https://doi.org/"]')!.addEventListener('click', e => e.preventDefault());
    });
    await page.locator('.record-key a[href^="https://doi.org/"]').first().click();
    await page.locator('[data-wheel] summary').first().click();
    await page.waitForFunction(() => document.body.dataset.events?.includes('wheel_table_open'));
    await page.locator('g[data-position="8"] text').first().click();
    for (const ext of ['bib', 'ris', 'csv']) {
      const download = page.waitForEvent('download');
      await page.locator(`[data-export="${ext}"]`).click();
      expect((await download).suggestedFilename()).toBe(`peptidehelix-semaglutide.${ext}`);
    }
    const events = JSON.parse(await page.locator('body').getAttribute('data-events'));
    expect(events).toEqual(['doi_click', 'wheel_table_open', 'wheel_select', 'export_bibtex', 'export_ris', 'export_csv'].map(name => ({ name })));
  } finally {
    await page.close();
  }
});

it('links inline citations to the reference list and reads out residues', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/compounds/semaglutide');
    const broken = await page.locator('a.cite').evaluateAll((links: HTMLAnchorElement[]) => links.filter((a) => !document.querySelector(a.hash)).length);
    expect(broken).toBe(0);
    await page.locator('[data-track]').focus();
    await page.keyboard.press('ArrowRight');
    expect(await page.locator('[data-readout]').textContent()).toContain('Residue 8 · Aib');
  } finally {
    await page.close();
  }
});

it('links the wheel, sequence and actual modification positions without fetching a model', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 840 } });
  const structures: string[] = [];
  page.on('request', (r: { url: () => string }) => {
    if (r.url().includes('/structures/')) structures.push(r.url());
  });
  try {
    await page.goto(base + '/compounds/semaglutide');
    await page.locator('#residue-8').click();
    expect(await page.locator('g.residue-selected').getAttribute('data-position')).toBe('8');
    expect(await page.locator('tr.residue-selected').count()).toBe(2);
    await page.locator('g[data-position="26"] text').first().click();
    expect(await page.locator('[data-track]').getAttribute('aria-activedescendant')).toBe('residue-26');
    expect(await page.locator('[aria-labelledby="mods-h"] [aria-pressed="true"]').textContent()).toBe('26');
    await page.locator('[aria-labelledby="mods-h"] tr[data-position="34"] button').click();
    expect(await page.locator('[data-wheel-note]').innerText()).toContain('Selected residue 34');
    await page.locator('[data-wheel] summary').click();
    await page.locator('[data-wheel] tr[data-position="9"] button').press('Enter');
    expect(await page.locator('[data-readout]').innerText()).toContain('Residue 9');
    expect(await page.locator('[data-residue-links] a[href="#mods-h"]').isVisible()).toBe(false);
    await page.keyboard.press('Escape');
    expect(await page.locator('.residue-selected, [aria-selected="true"]').count()).toBe(0);
    expect(structures).toEqual([]);

    await page.goto(base + '/compounds/cjc-1295');
    await page.locator('#residue-30').click();
    const rows = page.locator('[aria-labelledby="mods-h"] tr.residue-selected');
    expect(await rows.count()).toBe(3);
    expect(await rows.allTextContents()).not.toContainEqual(expect.stringContaining('Deletion'));
    await page.locator('[data-clear-residue]').click();
    expect(await rows.count()).toBe(0);

    await page.goto(base + '/compounds/bpc-157');
    await page.locator('[data-track]').focus();
    await page.keyboard.press('End');
    expect(await page.locator('[data-readout]').innerText()).toContain('Residue 15');
    expect(await page.locator('[data-residue-links] a[href="#struct-h"]').isVisible()).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await page.close();
  }
}, 30_000);

it('replays selections in the loaded model and clears missing or reset highlights', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/compounds/semaglutide');
    await page.locator('#residue-26').click();
    await page.locator('[data-role="load"]').click();
    await page.waitForSelector('.viewer-host', { timeout: 12_000 });
    expect(await page.locator('.model-note').innerText()).toBe('LYS 26 · PDB 26');
    await page.locator('#residue-8').click();
    expect(await page.locator('.model-note').innerText()).toBe('Residue 8 · no coordinates');
    expect(await page.locator('.model-sequence [aria-pressed="true"]').getAttribute('data-position')).toBe('8');
    await page.locator('.model-sequence [data-position="34"]').click();
    expect(await page.locator('g.residue-selected').getAttribute('data-position')).toBe('34');
    expect(await page.locator('#residue-34').getAttribute('aria-selected')).toBe('true');
    await page.locator('[data-fit]').click();
    expect(await page.locator('[data-selected-position], .residue-selected').count()).toBe(0);

    await page.goto(base + '/compounds/bremelanotide');
    await page.locator('#residue-4').click();
    await page.locator('[data-role="load"]').click();
    await page.waitForSelector('.viewer-host', { timeout: 12_000 });
    expect(await page.locator('.model-note').innerText()).toContain('4 · PDB 1');
  } finally {
    await page.close();
  }
}, 45_000);

it('carries a selection into the 2D fallback when WebGL is unavailable', async () => {
  const page = await browser.newPage();
  try {
    await page.addInitScript(() => Object.defineProperty(window, 'WebGLRenderingContext', { value: undefined }));
    await page.goto(base + '/compounds/semaglutide');
    await page.locator('#residue-8').click();
    await page.locator('[data-role="load"]').click();
    expect(await page.locator('ph-viewer .sequence-token.residue-selected').getAttribute('data-position')).toBe('8');
    expect(await page.locator('g.residue-selected').count()).toBe(2);
    await page.locator('ph-viewer g[data-position="26"] text').first().click();
    expect(await page.locator('#residue-26').getAttribute('aria-selected')).toBe('true');
    expect(await page.locator('[data-residue-links] a[href="#struct-h"]').isVisible()).toBe(false);
  } finally {
    await page.close();
  }
});

it('shares a cited comparison column and restores it on a narrow screen', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 850 } });
  try {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        writeText: async (value: string) => { document.body.dataset.copied = value; },
      } });
    });
    await page.goto(base + '/compare?ids=glp-1,semaglutide');
    const panel = page.locator('#site-inspector');
    await page.locator('#alignment [data-jump] select').selectOption('26');
    expect(await page.locator('#alignment [aria-pressed="true"]').count()).toBe(2);
    expect(await panel.innerText()).toContain('Lysine');
    expect(await panel.innerText()).toContain('C18 fatty diacid');
    expect(await panel.innerText()).toContain('Cα at residue 26');
    expect(await panel.locator('a[href*="pubchem.ncbi.nlm.nih.gov"]').count()).toBeGreaterThan(0);
    await page.locator('#copy-url').click();
    const copied = await page.locator('body').getAttribute('data-copied');
    expect(new URL(copied).searchParams.get('site')).toBe('r0026');
    await page.goto(copied);
    await page.waitForSelector('#site-inspector');
    expect(await panel.innerText()).toContain('Reference residue 26');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.locator('#alignment [data-jump] select').selectOption('8');
    expect(await panel.innerText()).toContain('Aib8');
    expect(await panel.innerText()).toContain('no coordinates');
    await page.keyboard.press('ArrowRight');
    expect(await panel.innerText()).toContain('Reference residue 9');
    await page.keyboard.press('Escape');
    expect(await panel.isVisible()).toBe(false);
    expect(new URL(page.url()).searchParams.has('site')).toBe(false);
  } finally {
    await page.close();
  }
}, 30_000);

it('preserves insertion columns and rejects stale or invalid sites', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/compare?ids=bpc-157,semaglutide&site=invalid');
    await page.waitForSelector('#alignment table');
    expect(new URL(page.url()).searchParams.has('site')).toBe(false);
    await page.locator('#alignment [data-kind="insertion"]').first().focus();
    const url = page.url();
    expect(new URL(url).searchParams.get('site')).toMatch(/i\d+$/);
    await page.goto(url);
    await page.waitForSelector('#site-inspector');
    expect(await page.locator('#site-inspector').innerText()).toContain('Alignment gap');
    expect(await page.locator('#alignment [aria-pressed="true"]').count()).toBe(2);
    await page.getByLabel('Peptide 3', { exact: true }).selectOption('glp-1');
    expect(await page.locator('#site-inspector').isVisible()).toBe(false);
    expect(new URL(page.url()).searchParams.has('site')).toBe(false);
  } finally {
    await page.close();
  }
});

it('replays the shared column in two models and follows model picks and reset', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/compare?ids=glp-1,semaglutide&site=r0026');
    for (const slug of ['glp-1', 'semaglutide']) {
      const model = page.locator('#models ph-viewer[data-slug="' + slug + '"]');
      await model.locator('[data-role="load"]').evaluate((button: HTMLButtonElement) => button.click());
      await model.locator('.viewer-host').waitFor({ timeout: 15_000 });
      expect(await model.locator('.model-note').innerText()).toContain('26 · PDB 26');
    }
    await page.locator('#models [data-slug="semaglutide"] [data-position="8"]').click();
    expect(await page.locator('#site-heading').innerText()).toContain('Reference residue 8');
    expect(await page.locator('#models [aria-pressed="true"][data-position="8"]').count()).toBe(2);
    expect(await page.locator('#models [data-slug="semaglutide"] .model-note').innerText()).toContain('no coordinates');
    await page.locator('#models [data-fit]').first().click();
    expect(await page.locator('#comparison [aria-pressed="true"]').count()).toBe(0);
    expect(await page.locator('#site-inspector').isVisible()).toBe(false);
  } finally {
    await page.close();
  }
}, 45_000);

it('guides differences and returns from the wheel at the newly selected site', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 850 } });
  try {
    await page.goto(base + '/compare?ids=glp-1,semaglutide');
    const next = page.locator('.difference-guide [data-next]');
    const previous = page.locator('.difference-guide [data-previous]');
    const actions = page.locator('#site-inspector .site-actions').last();
    await next.click();
    expect(await page.locator('#site-heading').innerText()).toContain('Reference residue 8');
    expect(await actions.locator('[href$="#struct-h"]').count()).toBe(0);
    await previous.click();
    expect(await page.locator('#site-heading').innerText()).toContain('Reference residue 34');
    await previous.click();
    expect(await page.locator('#site-heading').innerText()).toContain('Reference residue 26');
    expect(await actions.locator('[href$="#struct-h"]').count()).toBe(1);
    expect(await actions.locator('[href$="#mods-h"]').count()).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await actions.locator('[href$="#wheel-h"]').click();
    await page.waitForSelector('#residue-26.active');
    expect(new URL(page.url()).hash).toBe('#wheel-h');
    expect(await page.locator('g.residue-selected').getAttribute('data-position')).toBe('26');
    expect(await page.locator('[aria-labelledby="mods-h"] tr.residue-selected').count()).toBe(1);
    await page.locator('g[data-position="8"] text').first().click();
    await page.locator('[aria-labelledby="wheel-h"] .return-comparison').click();
    await page.waitForSelector('#site-inspector');
    expect(new URL(page.url()).searchParams.get('site')).toBe('r0008');
    expect(await page.locator('#alignment [aria-pressed="true"]').count()).toBe(2);
  } finally {
    await page.close();
  }
}, 35_000);

it('round trips an insertion without assigning a residue to a gap', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/compare?ids=bpc-157,semaglutide');
    await page.locator('#alignment [data-kind="insertion"]').first().focus();
    const key = new URL(page.url()).searchParams.get('site');
    expect(key).toMatch(/i\d+$/);
    expect(await page.locator('#site-inspector .site-actions').count()).toBe(1);
    await page.locator('#site-inspector .site-actions [href$="#seq-h"]').click();
    await page.locator('[aria-labelledby="seq-h"] .return-comparison').click();
    await page.waitForSelector('#site-inspector');
    expect(new URL(page.url()).searchParams.get('site')).toBe(key);
    await page.goto(base + '/compounds/bpc-157?residue=999&ids=other');
    await page.waitForSelector('[data-track][role="listbox"]');
    expect(await page.locator('[data-selected-position], .return-comparison:visible').count()).toBe(0);
    expect(new URL(page.url()).searchParams.has('residue')).toBe(false);
  } finally {
    await page.close();
  }
}, 35_000);

it('exports a selected site to actual figure, table and bibliography files', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 850 } });
  const download = async (format: string, filename: string) => {
    const pending = page.waitForEvent('download', { timeout: 12_000 });
    await page.locator('[data-research="' + format + '"]').click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe('peptidehelix-' + filename);
    return readFileSync(await file.path());
  };
  try {
    await page.goto(base + '/compare?ids=glp-1,semaglutide&site=r0008&unrelated=private-value');
    await page.waitForSelector('#site-inspector');
    const svg = (await download('svg', 'comparison.svg')).toString();
    expect(svg).toContain('data-selected="r0008"');
    expect(svg).toContain('Figure 2.');
    expect(svg).toContain('Cα underlines');
    expect(svg).toContain('stroke-dasharray="4 3"');
    expect(svg).toContain('10.1021/acs.jmedchem.5b00726');
    expect(svg).toContain('28/31 Cα · X-ray, 1.8 Å');
    expect(svg).toContain('Reference residue 8');
    expect(svg).toContain('No coordinates');
    expect(svg).toContain('https://peptidehelix.com/compare?ids=');
    expect(svg).not.toContain('private-value');
    const archive = unzipSync(await download('zip', 'research.zip'));
    const manifest = JSON.parse(strFromU8(archive['manifest.json']));
    expect(manifest.comparison).toContain('site=r0008');
    expect(manifest.comparison).not.toContain('private-value');
    expect(manifest.records[1].referenceCoverage).toContain('missing');
    expect(manifest.records[1].pdb.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(manifest.records[1].file).toBe('structures/4zgm-B.pdb');
    expect(strFromU8(archive[manifest.records[1].file])).toMatch(/^ATOM {2}/m);
    expect(strFromU8(archive['comparison.svg'])).toContain('data-selected="r0008"');
    expect(strFromU8(archive['references.bib'])).toContain('10.1021/acs.jmedchem.5b00726');
    expect(strFromU8(archive['references.ris'])).toContain('4ZGM');
    expect(strFromU8(archive['alignment.csv'])).toContain('semaglutide');
    expect(strFromU8(archive['properties.csv'])).toContain('Average mass');
    const png = await download('png', 'comparison.png');
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(2880);
    expect(png.readUInt32BE(20)).toBeGreaterThan(1000);
    await page.getByText('Research data and citations', { exact: true }).click();
    const alignment = (await download('alignment', 'alignment.csv')).toString();
    expect(alignment).toContain('"semaglutide","2","r0008","1","8","8","Aib"');
    expect(alignment).toContain('"4ZGM","B","","No coordinates"');
    expect(alignment).not.toContain('private-value');
    expect(alignment).toContain('primary_publication_year');
    expect(alignment).toContain('https://doi.org/10.1021/acs.jmedchem.5b00726');
    expect(alignment).toContain('"0","28","31","partial","https://www.rcsb.org/structure/4ZGM"');
    const properties = (await download('properties', 'properties.csv')).toString();
    expect(properties).toContain('"Average mass"');
    expect(properties).toContain('"Computed"');
    expect(properties).toContain('"Cited"');
    const bib = (await download('bib', 'comparison.bib')).toString();
    const ris = (await download('ris', 'comparison.ris')).toString();
    const urls = [...ris.matchAll(/^UR {2}- (.+)$/gm)].map(m => m[1]);
    expect(urls.length).toBeGreaterThan(2);
    expect(new Set(urls).size).toBe(urls.length);
    expect(bib.match(/@misc\{/g)?.length).toBe(urls.length);
    expect(ris.match(/^ER {2}-/gm)?.length).toBe(urls.length);
    for (const url of urls) expect(bib).toContain('url = {' + url + '}');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally {
    await page.close();
  }
}, 60_000);

it('prints four records with local positions, coverage, methods and numbered sources', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/compare?ids=glp-1,semaglutide,bpc-157,exenatide&site=r0026');
    await page.evaluate(() => { window.print = () => { document.body.dataset.printed = 'yes'; }; });
    await page.locator('[data-research="print"]').click();
    await page.waitForSelector('body[data-printed="yes"]');
    await page.emulateMedia({ media: 'print' });
    const report = page.locator('#comparison-report');
    expect(await report.isVisible()).toBe(true);
    expect(await page.locator('#comparison').isVisible()).toBe(false);
    expect(await report.locator('h3').count()).toBe(4);
    expect(await report.locator('.report-sequence strong').count()).toBe(4);
    expect(await report.locator('tbody tr').count()).toBe(13);
    const content = await report.innerText();
    expect(content).toContain('Reference residue 26');
    expect(content).toContain('PDB residue 26');
    expect(content).toContain('28/31 residues with Cα coordinates');
    expect(content).toContain('https://www.rcsb.org/structure/4ZGM');
    expect(content).toContain('Methods and limitations');
    expect(content).toContain('[1]');
    expect(content).not.toContain('undefined');
    const pdf = await page.pdf({ format: 'A4' });
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    expect(await report.count()).toBe(0);
  } finally {
    await page.close();
  }
}, 30_000);

it('filters PDB method and Cα coverage together without treating missing models as partial', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  try {
    await page.goto(base + '/atlas');
    const atlas = page.locator('ph-search[data-atlas]');
    const cards = atlas.locator('[data-plate][data-search]:visible');
    const total = await cards.count();
    const filter = (name: string) => atlas.locator('.atlas-filters').getByText(name, { exact: true }).click();
    await filter('Partial Cα coverage');
    const partial = await cards.count();
    expect(partial).toBeGreaterThan(0);
    await filter('X-ray diffraction');
    expect(await atlas.locator('[data-plate="semaglutide"]').isVisible()).toBe(true);
    expect(await cards.evaluateAll((items: HTMLElement[]) => items.every(item =>
      item.dataset.method === 'xray' && item.dataset.coverage === 'partial'))).toBe(true);
    await atlas.locator('[data-reset]').click();
    await filter('Complete Cα coverage');
    const complete = await cards.count();
    expect(complete).toBeGreaterThan(0);
    await filter('No PDB chain');
    expect(await atlas.locator('[data-plate="bpc-157"]').isVisible()).toBe(true);
    expect(complete + partial + await cards.count()).toBe(total);
  } finally {
    await page.close();
  }
});

it('links coverage to the sequence, wheel and model using compound numbering', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 850 } });
  const requests: string[] = [];
  page.on('request', (r: { url: () => string }) => {
    if (r.url().includes('/structures/')) requests.push(r.url());
  });
  try {
    await page.goto(base + '/compounds/semaglutide');
    const map = page.locator('.coordinate-map');
    const note = page.locator('[data-coordinate-note]');
    expect(await map.locator('[data-present="true"]').count()).toBe(28);
    expect(await map.locator('[data-present="false"]').count()).toBe(3);
    await map.locator('[data-position="8"]').click();
    expect(await note.innerText()).toContain('no Cα coordinates');
    expect(await page.locator('#residue-8').getAttribute('aria-selected')).toBe('true');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect(await page.locator('g.residue-selected').getAttribute('data-position')).toBe('10');
    await page.locator('#residue-26').click();
    expect(await map.locator('[aria-pressed="true"]').innerText()).toBe('26');
    expect(requests).toEqual([]);
    await page.locator('[data-role="load"]').click();
    await page.waitForSelector('.viewer-host');
    expect(await page.locator('.model-note').innerText()).toContain('PDB 26');
    await page.locator('.model-sequence [data-position="34"]').click();
    expect(await note.innerText()).toContain('PDB residue 34');
    await page.goto(base + '/compounds/bremelanotide?residue=4');
    await page.waitForSelector('.coordinate-map [aria-pressed="true"]');
    expect(await note.innerText()).toBe('Residue 4 · Cα at PDB residue 1');
    await page.goto(base + '/compounds/bpc-157');
    expect(await map.count()).toBe(0);
  } finally {
    await page.close();
  }
}, 45_000);

it('regroups PDB entries by publication year and links back to the same structure', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(base + '/atlas');
    await page.locator('a[href="/atlas/timeline"]').first().click();
    await page.waitForSelector('.timeline-tools:visible');
    const count = await page.locator('[data-entry]').count();
    expect(await page.locator('#year-2023 #pdb-7XWO').count()).toBe(1);
    expect(await page.locator('#year-2022 #pdb-8F7W').count()).toBe(1);
    await page.locator('[data-axis]').selectOption('publication');
    expect(await page.locator('#year-2022 #pdb-7XWO').count()).toBe(1);
    expect(await page.locator('#year-2023 #pdb-8F7W').count()).toBe(1);
    expect(await page.locator('#year-unlisted #pdb-4APD').count()).toBe(1);
    expect(await page.locator('#year-unlisted a[href^="https://doi.org/"]').count()).toBe(0);
    await page.locator('[data-filter]').selectOption('xray');
    expect(await page.locator('[data-entry]:not([data-method="xray"])').count()).toBe(0);
    expect(await page.locator('.year-index b').count()).toBe(await page.locator('[data-entry]').count());
    await page.locator('.timeline-tools button').click();
    expect(await page.locator('[data-entry]').count()).toBe(count);
    await page.locator('.year-index a[href="#year-2015"]').click();
    expect(new URL(page.url()).hash).toBe('#year-2015');
    await page.locator('#pdb-4ZGM a[href="/compounds/semaglutide#struct-h"]').click();
    await page.locator('.coordinate-card a[href="/atlas/timeline#pdb-4ZGM"]').click();
    await page.waitForSelector('#pdb-4ZGM:target');
    expect(await page.locator('#pdb-4ZGM a[href^="https://doi.org/"]').getAttribute('href')).toBe('https://doi.org/10.1021/acs.jmedchem.5b00726');
  } finally {
    await page.close();
  }
}, 30_000);

it('renders the release chronology and every compound link without JavaScript', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto(base + '/atlas/timeline');
    const dates = await page.locator('[data-entry] time[datetime*="-"]').evaluateAll((nodes: HTMLTimeElement[]) => nodes.map(n => n.dateTime));
    expect(dates.length).toBeGreaterThan(0);
    expect(dates).toEqual([...dates].sort());
    expect(await page.locator('.timeline-tools').isVisible()).toBe(false);
    expect(await page.locator('.year-index b').count()).toBe(dates.length);
    expect(await page.locator('[data-entry] h3 a').count()).toBe(dates.length);
    const links = await page.locator('.chain-entry a').count();
    await page.goto(base + '/atlas');
    expect(links).toBe(await page.locator('[data-plate][data-structure="experimental"]').count());
  } finally {
    await page.close();
  }
});

it('round trips local bookmarks, a named selection, focused residue and filtered timeline on mobile', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 820 } });
  try {
    await page.goto(base + '/compounds/semaglutide');
    await page.locator('[data-bookmark="semaglutide"]').click();
    await page.goto(base + '/atlas/timeline');
    await page.waitForSelector('[data-bookmark="semaglutide"][aria-pressed="true"]');
    await page.getByRole('link', { name: 'Research workspace', exact: true }).click();
    await page.waitForSelector('#workspace[open]');
    expect(await page.locator('.comparison-grid select').first().inputValue()).toBe('');
    await page.locator('.comparison-grid select').first().selectOption('glp-1');
    await page.locator('[data-saved] button').first().click();
    await page.locator('#alignment [data-jump] select').selectOption('26');
    await page.locator('#workspace input').fill('Private study');
    await page.locator('#workspace button[type=submit]').click();
    await page.goto(base + '/compare?ids=semaglutide#workspace');
    await page.locator('[data-collections] a').click();
    await page.waitForSelector('#site-inspector');
    expect(await page.locator('#site-inspector').innerText()).toContain('Reference residue 26');
    expect(page.url()).not.toContain('Private');
    await page.locator('#workspace summary').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    await page.locator('[data-timeline-link]').click();
    await page.locator('[data-axis]').selectOption('publication');
    await page.locator('[data-filter]').selectOption('xray');
    const link = new URL(page.url());
    expect(link.searchParams.get('ids')).toContain('semaglutide');
    expect(link.searchParams.get('method')).toBe('xray');
    const guest = await browser.newPage();
    try {
      await guest.goto(link.href);
      await guest.waitForSelector('.timeline-tools:visible');
      expect(await guest.locator('[data-axis]').inputValue()).toBe('publication');
      expect(await guest.locator('#pdb-4ZGM').count()).toBe(1);
      expect(await guest.locator('[data-entry]:not([data-method="xray"])').count()).toBe(0);
      expect(await guest.locator('[data-bookmark="semaglutide"]').getAttribute('aria-pressed')).toBe('false');
    } finally { await guest.close(); }
  } finally { await page.close(); }
}, 30_000);

it('rejects stale coordinate files even when they still contain atom records', async () => {
  const page = await browser.newPage();
  try {
    await page.route('**/structures/4zgm-B.pdb', (route: import('playwright-core').Route) =>
      route.fulfill({ body: 'ATOM  ' }));
    await page.goto(base + '/compare?ids=glp-1,semaglutide');
    await page.locator('[data-research="zip"]').click();
    await page.waitForSelector('#comparison [role=status]:has-text("Export unavailable")', { timeout: 8000 });
  } finally { await page.close(); }
}, 15_000);

it('keeps shared structures scoped to the selected record until reset', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 820 } });
  try {
    await page.goto(base + '/atlas/timeline?ids=sermorelin');
    await page.waitForSelector('.timeline-tools:visible');
    expect(await page.locator('#pdb-7CZ5 .chain-entry:visible a').count()).toBe(1);
    expect(await page.locator('#pdb-7CZ5 .chain-entry:visible a').getAttribute('href')).toContain('/sermorelin');
    await page.locator('[data-reset]').click();
    expect(await page.locator('#pdb-7CZ5 .chain-entry:visible a').count()).toBe(2);
  } finally { await page.close(); }
});

it('reserves the mobile timeline toolbar before its script arrives', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  let resume!: () => void;
  const gate = new Promise<void>(resolve => { resume = resolve; });
  try {
    await page.route('**/*.js', async (route: import('playwright-core').Route) => {
      await gate;
      await route.continue();
    });
    await page.goto(base + '/atlas/timeline', { waitUntil: 'commit' });
    await page.waitForSelector('.year-index a');
    const height = () => page.evaluate(() => document.querySelector('.timeline-tools')!.getBoundingClientRect().height);
    await page.evaluate(async () => { await document.fonts.ready; });
    const before = await height();
    resume();
    await page.waitForSelector('.timeline-tools:visible');
    expect(before).toBeGreaterThan(0);
    expect(Math.abs(await height() - before)).toBeLessThan(2);
  } finally { resume(); await page.close(); }
}, 20_000);

it('filters the evidence map and follows record numbering to the correct PDB position', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  try {
    await page.goto(base + '/atlas/evidence');
    await page.locator('[data-extent]').selectOption('partial');
    await page.locator('[data-method-filter]').selectOption('xray');
    expect(await page.locator('#semaglutide').isVisible()).toBe(true);
    expect(await page.locator('#records article[data-coverage="complete"]:visible').count()).toBe(0);
    expect(await page.locator('#semaglutide [data-ca=missing]').count()).toBe(3);
    await page.locator('.evidence-tools button').click();
    await page.locator('#bremelanotide summary').click();
    const cells = page.locator('#bremelanotide .evidence-strip a');
    await cells.first().focus();
    await page.keyboard.press('ArrowRight');
    expect(await page.locator('#bremelanotide a:focus').innerText()).toBe('5');
    await cells.first().click();
    await page.waitForSelector('#residue-4[aria-selected="true"]');
    expect(await page.locator('[data-coordinate-note]').innerText()).toContain('PDB residue 1');
  } finally { await page.close(); }
}, 25_000);

it('aligns evidence marks with selected residues and keeps records without PDB data separate', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(base + '/compare?ids=glp-1,semaglutide,bpc-157&site=r0008');
    await page.waitForSelector('#site-inspector');
    const row = page.locator('#alignment tr[data-row="semaglutide"]');
    expect(await row.locator('[aria-pressed="true"] + [data-ca=missing]').count()).toBe(1);
    expect(await page.locator('#alignment tr[data-row="bpc-157"] [data-ca]').count()).toBe(0);
    await page.locator('#alignment [data-jump] select').selectOption('26');
    expect(await row.locator('[aria-pressed="true"] + [data-ca=present]').count()).toBe(1);
    await page.locator('#experimental-context summary').click();
    const card = page.locator('[data-evidence-cards] article').nth(1);
    expect(await card.innerText()).toContain('Published 2015');
    expect(await card.innerText()).toContain('Lys26');
    expect(await card.locator('a[href="https://www.rcsb.org/structure/4ZGM"]').count()).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally { await page.close(); }
}, 25_000);

it('opens a method from home and the precise record from a compound', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 820 } });
  try {
    await page.goto(base + '/');
    const marks = await page.locator('.backbone-summary rect').count();
    await page.locator('.backbone-summary a[href$="method=xray"]').click();
    await page.waitForSelector('.evidence-tools:visible');
    expect(await page.locator('#records article').count()).toBe(marks);
    expect(await page.locator('#records article:not([data-method=xray]):visible').count()).toBe(0);
    await page.locator('#semaglutide h2 a').click();
    await page.locator('.coordinate-card a[href="/atlas/evidence#semaglutide"]').click();
    await page.waitForSelector('#semaglutide:target');
    expect(await page.locator('#semaglutide').innerText()).toContain('4ZGM');
  } finally { await page.close(); }
}, 25_000);

it('shares ordered evidence records and filters without leaking unrelated URL or tab state', async () => {
  const page = await browser.newPage();
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (value: string) => { document.body.dataset.copied = value; },
    } }));
    await page.goto(base + '/atlas/evidence?private=omit#semaglutide');
    await page.locator('#semaglutide input').check();
    await page.locator('#bremelanotide input').check();
    await page.locator('[data-extent]').selectOption('partial');
    await page.locator('[data-method-filter]').selectOption('xray');
    await page.locator('.evidence-share button').click();
    const copied = new URL(await page.locator('body').getAttribute('data-copied'));
    expect(copied.searchParams.get('ids')).toBe('semaglutide,bremelanotide');
    expect(copied.searchParams.has('private')).toBe(false);
    expect(copied.hash).toBe('#semaglutide');
    await guest.goto(base + '/atlas/evidence');
    await guest.evaluate(() => sessionStorage.setItem('ph-compare', 'glp-1'));
    await guest.goto(copied.href);
    await guest.waitForSelector('.compare-tray:visible');
    expect(await guest.locator('[data-extent]').inputValue()).toBe('partial');
    expect(await guest.locator('[data-method-filter]').inputValue()).toBe('xray');
    expect(await guest.locator('.compare-tray a').getAttribute('href')).toBe('/compare?ids=semaglutide,bremelanotide');
    expect(await guest.evaluate(() => sessionStorage.getItem('ph-compare'))).toBe('glp-1');
    await guest.locator('.evidence-tools button').click();
    expect(await guest.locator('#bremelanotide input').isChecked()).toBe(true);
    await guest.goto(base + '/atlas/evidence?coverage=nope&method=unknown&ids=bogus,ghrh,ghrh,bpc-157');
    await guest.waitForSelector('#ghrh input:checked');
    expect(await guest.locator('#records input:checked').count()).toBe(1);
    expect(await guest.locator('#records article[hidden]').count()).toBe(0);
  } finally { await page.close(); await guest.close(); }
}, 30_000);

it('finds shared structural papers and keeps search actions private and keyboard accessible', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 820 } });
  try {
    await page.goto(base + '/atlas');
    await page.evaluate(() => {
      const events: unknown[] = [];
      Object.assign(window, { va: (_type: string, event: unknown) => {
        events.push(event);
        document.body.dataset.events = JSON.stringify(events);
      } });
    });
    await page.keyboard.press('Control+k');
    const dialog = page.locator('#global-search');
    const input = dialog.locator('input');
    await input.fill('https://doi.org/10.1038/s41467-022-34629-3');
    await dialog.locator('.palette-actions:visible').first().waitFor();
    expect(await dialog.locator('[data-compound="vip"]').isVisible()).toBe(true);
    expect(await dialog.locator('[data-compound="pacap-27"]').isVisible()).toBe(true);
    await input.fill('https://www.rcsb.org/structure/7cz5');
    expect(await dialog.locator('li[data-pdb="7CZ5"]:visible').count()).toBe(2);
    await input.fill('4ZGM');
    const result = dialog.locator('li[data-pdb="4ZGM"]');
    expect(await result.innerText()).toContain('28/31 Cα');
    expect(await result.innerText()).toContain('X-ray diffraction');
    expect(await result.locator('a[href="/atlas/evidence#semaglutide"]').count()).toBe(1);
    expect(await result.locator('a[href="/atlas/timeline#pdb-4ZGM"]').count()).toBe(1);
    await input.press('ArrowDown');
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
    expect(await page.locator(':focus').getAttribute('aria-label')).toBe('Save Semaglutide');
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    expect(await dialog.locator('[data-open-compare]').getAttribute('href')).toBe('/compare?ids=semaglutide');
    expect(await page.evaluate(() => document.querySelector('#global-search')!.scrollWidth <= document.querySelector('#global-search')!.clientWidth)).toBe(true);
    expect(page.url()).toBe(base + '/atlas');
    expect(JSON.parse(await page.locator('body').getAttribute('data-events'))).toEqual([{ name: 'bookmark_save' }, { name: 'compare_add' }]);
    await page.keyboard.press('Escape');
    expect(await page.locator('.compare-tray').isVisible()).toBe(true);
    await page.goto(base + '/compare#workspace');
    await page.waitForSelector('[data-saved] a[href="/compounds/semaglutide"]');
    await page.keyboard.press('Control+k');
    await input.fill('GEPPPGK');
    await dialog.locator('button[aria-label="Compare BPC-157"]').click();
    expect(new URL(page.url()).searchParams.get('ids')).toBe('semaglutide,bpc-157');
    await dialog.locator('button[aria-label="Save BPC-157"]').click();
    await page.keyboard.press('Escape');
    expect(await page.locator('[data-saved] a[href="/compounds/bpc-157"]').count()).toBe(1);
    expect(await page.locator('#alignment tbody tr').count()).toBe(2);
  } finally { await page.close(); }
}, 30_000);

it('finds shared papers, persists saves and exports a DOI once across collections', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  try {
    await page.goto(base + '/literature');
    await page.locator('#library input[type=search]').fill('PMID 36385145');
    const result = page.locator('[data-paper]:visible');
    await result.locator('button').click();
    expect(await result.locator('.branch').count()).toBe(2);
    expect(await result.locator('a[href^="/compare?"]').count()).toBe(1);
    await page.evaluate(() => localStorage.setItem('ph-workspace-v1', JSON.stringify({
      saved: [], collections: [{ name: 'A', ids: ['vip'] }, { name: 'B', ids: ['vip', 'pacap-27'] }],
    })));
    await page.goto(base + '/literature?view=saved');
    await page.locator('#select-visible').waitFor();
    expect(await result.count()).toBe(1);
    await page.selectOption('#scope', 'group-0');
    expect(await result.count()).toBe(1);
    await page.selectOption('#scope', 'collections');
    await page.click('#select-visible');
    for (const format of ['bib', 'ris', 'csv']) {
      await page.selectOption('#format', format);
      const pending = page.waitForEvent('download');
      await page.click('#download');
      const file = readFileSync(await (await pending).path(), 'utf8');
      expect(file).toContain('10.1038/s41467-022-34629-3');
      if (format === 'bib') expect(file.match(/@article/g)).toHaveLength(1);
      if (format === 'ris') expect(file.match(/TY {2}- JOUR/g)).toHaveLength(1);
      if (format === 'csv') expect(file.trim().split('\n')).toHaveLength(2);
    }
  } finally { await page.close(); }
}, 30000);

it('follows a paper from global search to a record, saved list, comparison and timeline', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(base + '/methodology');
    await page.keyboard.press('Control+k');
    const input = page.locator('#global-search input');
    await input.fill('Piper');
    const paper = page.locator('#global-search li a[href="/literature#paper-8E3X"]');
    await paper.waitFor();
    await input.fill('PMID 36385145');
    await input.press('Enter');
    await page.waitForURL('**/literature#paper-8E3X');
    const article = page.locator('#paper-8E3X');
    await article.locator('a[href="/compounds/vip#struct-h"]').click();
    const panel = page.locator('[data-primary-paper]');
    expect(await panel.innerText()).toContain('Understanding VPAC');
    await panel.locator('button').click();
    await panel.locator('a[href="/literature?view=saved"]').click();
    await page.locator('#select-visible').waitFor();
    expect(await article.locator('button').getAttribute('aria-pressed')).toBe('true');
    await article.locator('a[href^="/compare?ids="]').click();
    await page.locator('#workspace summary').first().click();
    await page.locator('[data-papers-link]').click();
    await page.locator('#selection-links').waitFor();
    expect(await page.locator('[data-paper]:visible').count()).toBe(1);
    await page.locator('#selection-links a').last().click();
    await page.locator('[data-literature][href*="ids="]').waitFor();
    expect(await page.locator('#pdb-8E3Z a[href="/literature#paper-8E3X"]').count()).toBe(1);
  } finally { await page.close(); }
}, 30000);

it('matches article markup to visible citations, timeline entries and compound sources', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(base + '/literature');
    const issues = await page.evaluate(async () => {
      const errors: string[] = [];
      async function read(path: string) {
        const response = await fetch(path);
        if (!response.ok) throw new Error(path + ' returned ' + response.status);
        return new DOMParser().parseFromString(await response.text(), 'text/html');
      }
      const [timeline, evidence] = await Promise.all([read('/atlas/timeline'), read('/atlas/evidence')]);
      const graph = JSON.parse(document.querySelector('script[type="application/ld+json"]')!.textContent!)['@graph'];
      const list = graph.find((n: { '@type': string }) => n['@type'] === 'ItemList');
      const rows = document.querySelectorAll<HTMLElement>('[data-paper]');
      if (!rows.length || rows.length !== list.numberOfItems || rows.length !== list.itemListElement.length) {
        errors.push('Article count mismatch');
      }
      const seen = new Set<string>();
      for (const [index, row] of Array.from(rows).entries()) {
        const article = list.itemListElement[index].item;
        const doi = article.identifier;
        const target = '/literature#' + row.id;
        if (seen.has(doi) || article['@type'] !== 'ScholarlyArticle' ||
          article['@id'] !== 'https://peptidehelix.com' + target ||
          row.querySelector('h2')?.textContent !== article.headline ||
          row.querySelector('.imprint')?.textContent !== article.datePublished + ' · ' + article.isPartOf.name ||
          row.querySelector('details p')?.textContent !== article.author.map((a: { name: string }) => a.name).join(' · ') ||
          article.url !== 'https://doi.org/' + doi || !row.querySelector('a[href="' + article.url + '"]') ||
          row.querySelector('a[href^="https://pubmed."]')?.getAttribute('href') !== article.sameAs) {
          errors.push(target + ' · inconsistent article metadata for ' + doi);
        }
        seen.add(doi);
      }
      for (const entry of timeline.querySelectorAll<HTMLElement>('[data-entry]')) {
        const id = entry.id.slice(4);
        const target = entry.querySelector('a[href^="/literature#"]')?.getAttribute('href');
        const doi = entry.querySelector('a[href^="https://doi.org/"]')?.getAttribute('href')?.slice('https://doi.org/'.length);
        const article = target && document.getElementById(target.split('#')[1]);
        if (!document.querySelector('a[href="/atlas/timeline#' + entry.id + '"]') ||
          (doi ? !article || !article.querySelector('a[href="https://doi.org/' + doi + '"]') : target)) {
          errors.push(id + ' · inconsistent publication link');
        }
        for (const link of entry.querySelectorAll<HTMLAnchorElement>('.chain-entry a')) {
          const slug = link.pathname.split('/').pop()!;
          const record = await read(link.pathname);
          const primary = record.querySelector<HTMLElement>('[data-primary-paper]');
          if (!record.getElementById('struct-h') || !evidence.getElementById(slug)?.querySelector('a[href$="/structure/' + id + '"]') ||
            primary?.dataset.primaryPaper !== doi ||
            (target && (!primary?.querySelector('a[href="' + target + '"]') ||
              !article || !article.querySelector('a[href="' + link.getAttribute('href') + '"]')))) {
            errors.push(slug + ' · check ' + id + ' and ' + doi);
          }
        }
      }
      return errors;
    });
    expect(issues).toEqual([]);
  } finally { await page.close(); }
}, 60000);

it('keeps mixed comparison order and focused residue through literature and timeline', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    const ids = 'glp-1,semaglutide,bpc-157';
    await page.goto(base + '/compare?ids=' + ids + '&site=r0008&unrelated=private-value');
    await page.locator('#workspace summary').first().click();
    await page.locator('[data-papers-link]').click();
    await page.locator('#selection-links a').last().click();
    await page.locator('[data-axis]').selectOption('publication');
    await page.locator('[data-literature]').click();
    await page.locator('#selection-links a').first().click();
    await page.waitForSelector('.matrix');
    const params = new URL(page.url()).searchParams;
    expect(params.get('ids')).toBe(ids);
    expect(params.get('site')).toBe('r0008');
    expect(params.has('unrelated')).toBe(false);
  } finally { await page.close(); }
}, 30000);

it('reviews hidden export selections with the keyboard at mobile width', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 812 } });
  try {
    await page.goto(base + '/literature#paper-8E3X');
    const article = page.locator('#paper-8E3X');
    await page.locator('#paper-8E3X:focus').waitFor();
    const search = page.locator('#library input[type=search]');
    await search.fill('https://pubmed.ncbi.nlm.nih.gov/36385145/');
    await article.locator('input').press('Space');
    await search.fill('4ZGM');
    expect(await page.locator('#count').textContent()).toContain('1 outside results');
    await page.selectOption('#scope', 'selected');
    expect(await page.locator('[data-paper]:visible').count()).toBe(1);
    await article.locator('input').press('Space');
    expect(await page.locator(':focus').getAttribute('id')).toBe('scope');
    expect(await page.locator('#download').isDisabled()).toBe(true);
  } finally { await page.close(); }
}, 30000);

it('synchronizes the homepage sequence, measured trace and comparison focus', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  try {
    await page.goto(base + '/');
    const trace = page.locator('#featured-trace');
    expect(await trace.locator('[data-atom]').count()).toBe(28);
    expect(await trace.locator('[data-residue]').count()).toBe(31);
    expect(await trace.locator('[data-missing]').count()).toBe(3);
    expect(await trace.locator('output').textContent()).toContain('Lipid absent');
    await page.locator('[data-jump="8"]').click();
    expect(await page.locator(':focus').getAttribute('data-residue')).toBe('8');
    expect(await trace.locator('[data-ring]').getAttribute('visibility')).toBe('hidden');
    expect(await trace.locator('output').textContent()).toContain('No Cα coordinates');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect(await trace.locator('[data-ring]').getAttribute('visibility')).toBe('visible');
    await trace.locator('[data-atom="34"]').click();
    expect(await trace.locator('[aria-pressed="true"]').getAttribute('data-residue')).toBe('34');
    expect(await trace.locator('[data-ring]').getAttribute('cx')).toBe(await trace.locator('[data-atom="34"]').getAttribute('cx'));
    expect(await page.locator('.research-paths a').count()).toBe(5);
    expect(await page.evaluate(() => performance.getEntriesByType('resource').some(r => /3dmol|\.pdb$/i.test(r.name)))).toBe(false);
    await trace.locator('[data-inspect]').click();
    await page.waitForSelector('.matrix');
    expect(new URL(page.url()).searchParams.get('site')).toBe('r0034');
  } finally { await page.close(); }
}, 30000);

it('keeps the discovery sources and focused comparisons accessible without scripting', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 812 } });
  try {
    await page.goto(base + '/');
    expect(await page.locator('#glp-story [data-jump]:visible').count()).toBe(0);
    expect(await page.locator('#glp-story a[href*="site=r"]').count()).toBe(3);
    expect(await page.locator('.research-paths a[href="/literature"]').isVisible()).toBe(true);
    expect(await page.locator('#featured-trace svg').isVisible()).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await page.close(); }
});

it('keeps discovery gaps, modified residues, PDB offsets and exports in sync', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  try {
    await page.goto(base + '/discovery/glp-1-semaglutide');
    await page.locator('[data-stop]').nth(1).click();
    expect(await page.locator('[data-marker]').last().getAttribute('visibility')).toBe('hidden');
    expect(await page.locator('[data-label]').last().textContent()).toContain('Aib8');
    await page.goto(base + '/discovery/pacap-vip');
    await page.locator('[data-column]:enabled').first().press('End');
    expect(await page.locator('[data-label]').first().textContent()).toBe('Alignment gap');
    expect(await page.locator('[data-label]').last().textContent()).toContain('Asn28');
    await page.goto(base + '/discovery/melanocortins?site=r0005');
    await page.waitForSelector('[data-format="svg"]:visible');
    expect(await page.locator('[data-label]').last().textContent()).toContain('Asp5 · PDB 2');
    await page.locator('[data-panel]').last().locator('[data-point="6"]').click();
    expect(await page.locator('[data-label]').last().textContent()).toContain('D-Phe7 · PDB 4');
    expect(new URL(page.url()).searchParams.get('site')).toBe('r0007');
    for (const format of ['svg', 'png']) {
      const download = page.waitForEvent('download', { timeout: 10000 });
      await page.locator('[data-format="' + format + '"]').click();
      const data = readFileSync(await (await download).path());
      if (format === 'svg') {
        const svg = data.toString();
        for (const label of ['7F53', '7F55', 'D-Phe7', 'site=r0007', '10.1038/s41422-021-00552-3']) {
          expect(svg).toContain(label);
        }
      } else {
        expect(data.readUInt32BE(16)).toBe(2400);
        expect(data.readUInt32BE(20)).toBe(1040);
      }
    }
    await page.locator('[data-compare-site]').click();
    await page.waitForSelector('.matrix');
    expect(new URL(page.url()).searchParams.get('site')).toBe('r0007');
  } finally { await page.close(); }
}, 45000);

it('preserves measured geometry through scale, coverage and perspective changes', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 850 } });
  try {
    await page.goto(base + '/discovery/glp-1-semaglutide');
    await page.locator('a[href^="/discovery/scale?pair="]').click();
    await page.waitForSelector('#scale-lab [data-tools]:visible');
    const cards = page.locator('[data-chain]:visible');
    expect(await cards.count()).toBe(2);
    const second = cards.nth(1);
    expect(await second.getAttribute('data-chain')).toBe('semaglutide');
    expect(await second.locator('[data-point]').count()).toBe(28);
    const ruler = (index: number) => cards.nth(index).locator('[data-ruler]').getAttribute('d');
    expect(await ruler(0)).toBe(await ruler(1));
    const span = await second.locator('dd').first().textContent();
    const projected = await second.locator('[data-projected]').textContent();
    await page.locator('[data-quarter]').click();
    expect(await second.locator('dd').first().textContent()).toBe(span);
    expect(await second.locator('[data-projected]').textContent()).not.toBe(projected);
    await page.selectOption('[data-layer]', 'coverage');
    expect(await second.locator('.absent i:visible').count()).toBe(3);
    expect(await second.locator('[data-notes]').innerText()).toContain('Lys26');
    expect(await second.locator('[data-point="8"]').count()).toBe(0);
    await page.locator('[data-reset]').click();
    expect(await cards.nth(1).getAttribute('data-chain')).toBe('bremelanotide');
    await page.selectOption('[data-mode]', 'fit');
    expect(await ruler(0)).not.toBe(await ruler(1));
    await page.locator('#angle').press('ArrowRight');
    await page.reload();
    await page.waitForSelector('#scale-lab [data-tools]:visible');
    expect(await page.locator('#angle').inputValue()).toBe('1');
    expect(await page.locator('[data-mode]').inputValue()).toBe('fit');
    await page.goto(base + '/discovery/scale?pair=vip,vip&angle=900&scale=invalid');
    await page.waitForSelector('#scale-lab [data-tools]:visible');
    expect(await cards.count()).toBe(2);
    expect(await page.locator('#angle').inputValue()).toBe('0');
    expect(await page.locator('[data-mode]').inputValue()).toBe('shared');
  } finally { await page.close(); }
}, 30000);

it('serves all six calibrated traces with their evidence without JavaScript', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 812 } });
  try {
    await page.goto(base + '/discovery/scale');
    expect(await page.locator('[data-chain]:visible').count()).toBe(6);
    expect(await page.locator('[data-ruler]').count()).toBe(6);
    expect(await page.locator('[data-notes] a[href^="/atlas/evidence#"]').count()).toBe(6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await page.close(); }
});

it('keeps 4ZGM layers, missing sites and alternate locations in sync', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  try {
    await page.goto(base + '/discovery/invisible-molecule');
    const plate = page.locator('#illustration');
    await plate.locator('[data-controls]').waitFor();
    const dots = plate.locator('[data-dots] circle');
    expect(await dots.count()).toBe(28);
    await plate.locator('[data-position="8"]').click();
    expect(await plate.locator('[data-ring]').getAttribute('visibility')).toBe('hidden');
    expect(await plate.locator('[data-readout]').textContent()).toContain('Sequence only');
    await page.keyboard.press('End');
    expect(await plate.locator('[data-position="37"]').getAttribute('aria-pressed')).toBe('true');
    await plate.locator('[data-stop="13"]').click();
    expect(await dots.count()).toBe(216);
    expect(await plate.locator('[data-readout]').textContent()).toContain('0.30');
    await plate.locator('summary').click();
    const rows = plate.locator('tbody');
    expect(await rows.textContent()).toContain('CA A');
    await plate.locator('[data-alt]').selectOption('B');
    expect(await rows.textContent()).toContain('CA B');
    expect(await plate.locator('[data-readout]').textContent()).toContain('0.70');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await plate.locator('[data-layer="all"]').click();
    await plate.locator('[data-position="14"]').click();
    expect(await rows.textContent()).toContain('H B');
    expect(await rows.textContent()).not.toContain('CA B');
    await plate.locator('[data-position="13"]').click();
    expect(await dots.count()).toBe(423);
    await page.reload();
    await plate.locator('[data-controls]').waitFor();
    expect(await dots.count()).toBe(423);
    expect(await plate.locator('[data-readout]').textContent()).toContain('Thr13');
    expect(await plate.locator('[data-alt]').inputValue()).toBe('B');
  } finally { await page.close(); }
}, 30000);

it('keeps the static trace and sequence readable without scripting', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 812 } });
  try {
    await page.goto(base + '/discovery/invisible-molecule');
    expect(await page.locator('#illustration [data-controls]').isVisible()).toBe(false);
    expect(await page.locator('#illustration [data-dots] circle').count()).toBe(28);
    expect(await page.locator('#illustration [data-position][disabled]').count()).toBe(31);
    expect(await page.locator('#illustration [data-absent]').count()).toBe(3);
  } finally { await page.close(); }
});

it('traces shared and missing citations by keyboard and restores the selected entry', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 812 } });
  try {
    await page.goto(base + '/discovery/evidence-illusion?pdb=invalid');
    const select = page.locator('#entry');
    const reading = page.locator('[data-reading]');
    await select.waitFor();
    expect(await reading.locator('[data-node]').count()).toBe(2);
    await page.locator('[data-entry="8E3X"] rect').click();
    expect(await select.inputValue()).toBe('8E3X');
    expect(await reading.innerText()).toContain('8E3Z');
    expect(await reading.locator('a[href^="/literature"]').getAttribute('href')).toBe('/literature#paper-8E3X');
    await page.locator('[data-step="1"]').press('Enter');
    expect(await select.inputValue()).toBe('8E3Z');
    await select.selectOption('4APD');
    expect(await reading.locator('a[href^="/literature"]').count()).toBe(0);
    expect(await reading.innerText()).toContain('No primary paper indexed');
    expect(page.url()).toContain('pdb=4APD');
    await page.reload();
    await select.waitFor();
    expect(await select.inputValue()).toBe('4APD');
    expect(await page.locator('[data-active]').getAttribute('data-branch')).toBe('4APD');
  } finally { await page.close(); }
}, 30000);

it('keeps the full citation index and both comparisons usable without scripting', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 812 } });
  try {
    await page.goto(base + '/discovery/evidence-illusion');
    expect(await page.locator('#entry').isVisible()).toBe(false);
    await page.locator('#directory summary').click();
    expect(await page.locator('#directory [data-node]:visible').count()).toBe(await page.locator('#entry option').count());
    expect(await page.locator('#directory [data-path="7F53 7F55"]').innerText()).toContain('Shared primary paper');
    await page.locator('.cases summary').last().click();
    expect(await page.locator('a[href$="/8E3Y"]').isVisible()).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await page.close(); }
}, 30000);

it('isolates one model, restores the residue and reveals the central model', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
  try {
    await page.goto(base + '/discovery/twenty-shapes?model=100&residue=0');
    await page.locator('[data-solo]').click();
    expect(await page.locator('[data-choice]').inputValue()).toBe('1');
    expect(await page.locator('[data-model][visibility="visible"]').count()).toBe(0);
    await page.locator('[data-choice]').selectOption('5');
    await page.locator('[data-site="29"]').press('Enter');
    await page.reload();
    await page.locator('[data-choice]').waitFor();
    expect(await page.locator('[data-result]').innerText()).toContain('Ile29 · Model 5');
    expect(await page.locator('[data-count]').inputValue()).toBe('1');
    await page.locator('#article summary').first().click();
    await page.locator('[data-pick]').click();
    expect(await page.locator('[data-choice]').inputValue()).toBe('8');
    expect(await page.locator('[data-model][visibility="visible"]').count()).toBe(19);
  } finally { await page.close(); }
}, 30000);

it('retains the superposition and measurement tables without JavaScript', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto(base + '/discovery/twenty-shapes');
    expect(await page.locator('[data-model]').count()).toBe(20);
    expect(await page.locator('[data-controls]').isVisible()).toBe(false);
    await page.locator('#article summary').last().click();
    expect(await page.locator('#article tbody tr:visible').count()).toBe(51);
  } finally { await page.close(); }
});

it('changes the common frame, retains the residue and restores the URL', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
  try {
    await page.goto(base + '/discovery/observer-effect?anchor=21&residue=0');
    const study = page.locator('#observer');
    const result = study.locator('[data-central]');
    expect(await result.innerText()).toBe('2');
    const line = study.locator('[data-winner]');
    const before = await line.getAttribute('points');
    await study.locator('[data-anchor="1"]').press('Enter');
    expect(await result.innerText()).toBe('8');
    expect(await line.getAttribute('points')).not.toBe(before);
    await study.locator('[data-site="29"]').click();
    await study.locator('[data-anchor="20"]').click();
    expect(await result.innerText()).toBe('1');
    expect(page.url()).toContain('anchor=20&residue=29');
    await page.reload();
    await study.locator('[data-anchor="20"]:enabled').waitFor();
    expect(await study.locator('[data-readout]').innerText()).toContain('Ile29');
    expect(await result.innerText()).toBe('1');
  } finally { await page.close(); }
}, 30000);

it('keeps the reference comparison available without scripting', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  try {
    await page.goto(base + '/discovery/observer-effect');
    expect(await page.locator('#observer [data-trace]').count()).toBe(20);
    for (const summary of await page.locator('#observer summary').all()) await summary.click();
    expect(await page.locator('#observer tbody tr:visible').count()).toBe(51);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await page.close(); }
});

it('compares two orders of averaging and restores the overlay and interval', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
  try {
    await page.goto(base + '/discovery/never-existed?models=999&pair=37');
    const study = page.locator('#average');
    await study.locator('[data-jump="1"]').click();
    expect(await study.locator('[data-summary]').innerText()).toContain('0 of 30');
    expect(await study.locator('[data-length]').innerText()).toBe(await study.locator('[data-typical]').innerText());
    await study.locator('input[type=range]').press('ArrowRight');
    expect(await study.locator('[data-count]').innerText()).toBe('2');
    await study.locator('[data-jump="20"]').click();
    expect(await study.locator('[data-length]').innerText()).toBe('0.57 Å');
    await study.locator('[data-pair="17"]').press('Enter');
    await study.locator('input[type=checkbox]').check();
    await page.reload();
    await study.locator('[data-tools]').waitFor();
    expect(await study.locator('[data-length]').innerText()).toBe('0.58 Å');
    expect(await study.locator('[data-reference]').getAttribute('visibility')).toBe('visible');
    expect(await study.locator('[data-pair="17"]').getAttribute('aria-pressed')).toBe('true');
  } finally { await page.close(); }
}, 30000);

it('keeps the full distance table available without JavaScript', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  try {
    await page.goto(base + '/discovery/never-existed');
    await page.locator('#average summary').first().click();
    expect(await page.locator('#average tbody tr:visible').count()).toBe(30);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await page.close(); }
});

it('walks every illustrated essay and returns to the paired studies without JavaScript', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 812 } });
  try {
    await page.goto(base + '/discovery');
    const links = page.locator('#gallery > li > a');
    expect(await links.count()).toBe(6);
    expect(await page.locator('#gallery svg[role="img"][aria-label]').count()).toBe(6);
    const paths: string[] = [];
    for (const link of await links.all()) {
      paths.push(await link.getAttribute('href'));
      expect(await link.locator('svg').locator('path, circle, polyline').count()).toBeGreaterThan(0);
    }
    expect(new Set(paths).size).toBe(6);
    await links.first().click();
    for (const [i, path] of paths.entries()) {
      expect(new URL(page.url()).pathname).toBe(path);
      const guide = page.getByRole('navigation', { name: 'Gallery reading order' });
      expect(await guide.getByRole('link').first().getAttribute('href')).toBe('/discovery#' + path.split('/').pop());
      if (i) expect(await guide.getByRole('link', { name: /Previous/ }).getAttribute('href')).toBe(paths[i - 1]);
      await guide.getByRole('link').last().click();
    }
    expect(page.url()).toContain('/discovery#studies');
    expect(await page.locator('#studies a[href^="/compare?ids="]').count()).toBe(3);
  } finally { await page.close(); }
}, 60000);
