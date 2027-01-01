/**
 * Shared helpers for the visual tooling (screenshots and the overflow check).
 * Playwright is not a project dependency; it is resolved from wherever it is
 * installed (a local node_modules, or this environment's global tools) and
 * imported by path so the scripts run anywhere Playwright exists. CI's `visual` job installs it
 * for that job only; the default `npm test` glob never loads it.
 */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';

/** The pages exercised by every visual tool, as served paths (cleanUrls). */
export const PAGES = [
  '/',
  '/atlas',
  '/atlas/timeline',
  '/literature',
  '/discovery',
  '/discovery/scale',
  '/discovery/invisible-molecule',
  '/discovery/evidence-illusion',
  '/discovery/twenty-shapes',
  '/discovery/observer-effect',
  '/discovery/never-existed',
  '/discovery/glp-1-semaglutide',
  '/discovery/pacap-vip',
  '/discovery/melanocortins',
  '/atlas/evidence',
  '/methodology',
  '/changelog',
  '/compare',
  '/classes/amidated',
  '/analogs/proenkephalin',
  '/compounds/semaglutide',
  '/compounds/retatrutide',
  '/compare/retatrutide-vs-tirzepatide',
  '/compounds/bpc-157',
  '/analogs/glp-1',
  '/analogs/ghrh',
  '/analogs/glp-2',
  '/compare/semaglutide-vs-glp-1',
  '/mass-check',
  '/about',
  '/brand',
  '/embed/semaglutide',
  '/learn',
  '/learn/01-reading-a-sequence',
  '/learn/02-reading-a-modification',
  '/learn/03-reading-a-helical-wheel',
  '/learn/04-reading-a-structure',
  '/learn/05-reading-a-charge',
  '/learn/06-checking-a-mass',
  '/learn/07-comparing-two-peptides',
  '/learn/08-reading-a-citation',
];

/** The published lessons among PAGES. */
export const LESSONS = PAGES.filter(p => p.startsWith('/learn/'));

/** Viewport widths to test, in CSS px. */
export const WIDTHS = [320, 390, 768, 1280];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadChromium(): Promise<any> {
  const require = createRequire(import.meta.url);
  const mod = await import(pathToFileURL(require.resolve('playwright')).href);
  return (mod.default ?? mod).chromium;
}

/** Run `npm run build` to a fresh dist/. Rejects on a non-zero exit. */
export function build(): Promise<void> {
  return new Promise((resolve, reject) => {
    const p: ChildProcess = spawn('npm', ['run', 'build'], { stdio: 'inherit' });
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`build exited ${code}`))));
  });
}

/**
 * Serve dist/ with the headers from vercel.json (CSP etc.) and Vercel's
 * cleanUrls, mirroring scripts/serve-dist.mjs. Returns the server and base URL.
 */
export function serveDist(port = 0): Promise<{ server: Server; base: string }> {
  const root = join(process.cwd(), 'dist');
  const cfg = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
    '.svg': 'image/svg+xml', '.avif': 'image/avif', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
    '.xml': 'application/xml', '.txt': 'text/plain', '.pdb': 'chemical/x-pdb', '.json': 'application/json',
    '.woff2': 'font/woff2', '.woff': 'font/woff',
  };
  const headersFor = (path: string): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const rule of cfg.headers) {
      const re = new RegExp('^' + rule.source.replace(/\(\.\*\)/g, '(.*)') + '$');
      if (re.test(path)) for (const h of rule.headers) out[h.key] = h.value;
    }
    return out;
  };
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = join(root, p);
    // cleanUrls: prefer a `foo.html` sibling over a `foo/` directory (Vercel serves
    // compounds.html for /compounds even though a compounds/ directory also exists).
    if (!existsSync(file) || statSync(file).isDirectory()) {
      if (existsSync(file + '.html')) file += '.html';
      else if (existsSync(join(file, 'index.html'))) file = join(file, 'index.html');
    }
    const headers = headersFor(url.pathname);
    if (!file.startsWith(root) || !existsSync(file)) {
      const nf = join(root, '404.html');
      res.writeHead(404, { ...headers, 'Content-Type': TYPES['.html'] });
      return res.end(existsSync(nf) ? readFileSync(nf) : 'Not found');
    }
    res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => {
    server.listen(port, () => {
      const addr = server.address();
      const p = typeof addr === 'object' && addr ? addr.port : port;
      resolve({ server, base: `http://localhost:${p}` });
    });
  });
}
