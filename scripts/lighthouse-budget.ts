/**
 * Lighthouse budget: every category must score ≥ 95 on the key pages.
 *
 * Serves dist/ with scripts/serve-dist.mjs (vercel.json headers, gzip as on Vercel),
 * runs Lighthouse (mobile defaults) RUNS times per page and takes the median score per
 * category, so one noisy run neither passes nor fails the budget. Writes the JSON
 * reports to lighthouse-reports/ and exits 1 if any median is under the budget.
 *
 * Usage: npm run build && npm run lighthouse
 * Needs Chrome: set CHROME_PATH if it is not on the default path.
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkPerformance } from './check-performance';

const LIGHTHOUSE = 'lighthouse@12.8.2';
const BUDGET = 95;
const RUNS = 3;
const PORT = 4398;
const PAGES = ['/', '/atlas', '/compounds/semaglutide', '/analogs/glp-1', '/compare', '/compare/semaglutide-vs-glp-1', '/mass-check', '/learn', '/learn/05-reading-a-charge'];
const OUT = join(process.cwd(), 'lighthouse-reports');

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function main() {
  mkdirSync(OUT, { recursive: true });
  const server = spawn(process.execPath, ['--import', 'tsx', 'scripts/serve-dist.mjs', String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((resolve, reject) => {
    server.stdout.on('data', (d) => { if (String(d).includes('Serving')) resolve(); });
    server.on('exit', (code) => reject(new Error(`serve-dist exited with ${code}`)));
  });
  const failures: string[] = [];
  try {
    await checkPerformance(`http://localhost:${PORT}`);
    for (const path of PAGES) {
      const scores: Record<string, number[]> = {};
      for (let run = 1; run <= RUNS; run++) {
        const name = `${path === '/' ? 'home' : path.slice(1).replace(/\//g, '-')}-${run}.json`;
        execFileSync('npx', ['-y', LIGHTHOUSE, `http://localhost:${PORT}${path}`, '--quiet',
          '--chrome-flags=--headless=new --no-sandbox', '--output=json', `--output-path=${join(OUT, name)}`], {
          stdio: 'inherit',
          // Lighthouse itself calls the deprecated url.parse(); silence only that warning (DEP0169).
          env: { ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --disable-warning=DEP0169`.trim() },
        });
        const report = JSON.parse(readFileSync(join(OUT, name), 'utf8')) as { categories: Record<string, { score: number }> };
        for (const [id, c] of Object.entries(report.categories)) (scores[id] ??= []).push(Math.round(c.score * 100));
      }
      const line = Object.entries(scores).map(([id, xs]) => {
        const m = median(xs);
        if (m < BUDGET) failures.push(`${path} ${id}: median ${m} (runs ${xs.join(', ')}) < ${BUDGET}`);
        return `${id} ${m} [${xs.join(' ')}]`;
      }).join(' · ');
      console.log(`${path.padEnd(24)} ${line}`);
    }
  } finally {
    server.kill();
  }
  if (failures.length) {
    console.error(`\nLighthouse budget failed:\n  ${failures.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`\nLighthouse budget passed: every category ≥ ${BUDGET} (median of ${RUNS} runs).`);
}

main().catch((e) => { console.error(e); process.exit(1); });
