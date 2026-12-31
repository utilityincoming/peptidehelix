/**
 * Every category must score ≥ 95. The interactive workbenches also need 100 for accessibility.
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
const WORKBENCHES = ['/compounds/semaglutide', '/compare', '/compare#workspace', '/literature', '/atlas/timeline', '/atlas/evidence'];
const PAGES = [...WORKBENCHES, '/', '/atlas', '/analogs/glp-1', '/compare/semaglutide-vs-glp-1', '/mass-check', '/learn', '/learn/05-reading-a-charge'];
const OUT = join(process.cwd(), 'lighthouse-reports');

interface Report {
  categories: Record<string, { score: number; auditRefs: { id: string; weight: number }[] }>;
  audits: Record<string, {
    score: number | null;
    displayValue?: string;
    title: string;
    details?: { items?: { node?: { selector?: string; explanation?: string } }[] };
  }>;
}

function accessibilityIssues(report: Report) {
  const issues: string[] = [];
  for (const { id, weight } of report.categories.accessibility.auditRefs) {
    const audit = report.audits[id];
    if (!weight || audit.score === null || audit.score === 1) continue;
    issues.push(`${id}: ${audit.title}`);
    for (const { node } of audit.details?.items?.slice(0, 8) ?? []) {
      if (node) issues.push(`  ${node.selector} — ${node.explanation ?? ''}`);
    }
  }
  return issues;
}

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
      const issues = new Set<string>();
      for (let run = 1; run <= RUNS; run++) {
        const name = `${path === '/' ? 'home' : path.slice(1).replace(/[/#]/g, '-')}-${run}.json`;
        execFileSync('npx', ['-y', LIGHTHOUSE, `http://localhost:${PORT}${path}`, '--quiet',
          '--chrome-flags=--headless=new --no-sandbox', '--output=json', `--output-path=${join(OUT, name)}`], {
          stdio: 'inherit',
          // Lighthouse itself calls the deprecated url.parse(); silence only that warning (DEP0169).
          env: { ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --disable-warning=DEP0169`.trim() },
        });
        const report = JSON.parse(readFileSync(join(OUT, name), 'utf8')) as Report;
        if (report.categories.performance.score * 100 < BUDGET) {
          const metrics = ['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index'];
          console.log(path, run, metrics.map(key => key + ' ' + report.audits[key].displayValue).join(' · '));
        }
        for (const issue of accessibilityIssues(report)) issues.add(issue);
        for (const [id, c] of Object.entries(report.categories)) (scores[id] ??= []).push(Math.round(c.score * 100));
      }
      const line = Object.entries(scores).map(([id, xs]) => {
        const m = median(xs);
        const minimum = id === 'accessibility' && WORKBENCHES.includes(path) ? 100 : BUDGET;
        if (m < minimum) failures.push(`${path} ${id}: median ${m} (runs ${xs.join(', ')}) < ${minimum}`);
        return `${id} ${m} [${xs.join(' ')}]`;
      }).join(' · ');
      console.log(`${path.padEnd(24)} ${line}`);
      for (const issue of issues) console.log(`${path} ${issue}`);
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
