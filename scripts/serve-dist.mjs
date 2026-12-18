/**
 * Local static server for dist/ that applies the headers from vercel.json
 * (CSP etc.) and Vercel's cleanUrls, so CSP problems show up before deploy.
 * Text responses are gzipped when the client accepts it, as Vercel compresses them,
 * so Lighthouse runs against it measure realistic transfer sizes.
 * Usage: npm run serve:dist [-- port]
 * Runs under tsx because it imports the TypeScript payments handler
 * (src/lib/payments/node-handler.ts); plain `node` cannot resolve its imports.
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = join(process.cwd(), 'dist');
const port = Number(process.argv[2] ?? 4321);
const cfg = JSON.parse(readFileSync('vercel.json', 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain', '.pdb': 'chemical/x-pdb', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.xml', '.txt', '.pdb', '.json', '.webmanifest']);

/** Send a file, gzipped if the client accepts it and the type is text. */
function send(req, res, status, headers, file, body) {
  const gz = COMPRESSIBLE.has(extname(file)) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
  res.writeHead(status, gz ? { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : headers);
  res.end(gz ? gzipSync(body) : body);
}

function headersFor(path) {
  const out = {};
  for (const rule of cfg.headers) {
    const re = new RegExp('^' + rule.source.replace(/\(\.\*\)/g, '(.*)') + '$');
    if (re.test(path)) for (const h of rule.headers) out[h.key] = h.value;
  }
  return out;
}

const { dispatch } = await import('../src/lib/payments/node-handler.ts');

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/checkout' || url.pathname === '/api/webhook' || url.pathname.startsWith('/order/')) {
    const out = await dispatch({
      method: req.method ?? 'GET',
      path: url.pathname,
      query: url.searchParams,
      body: await readBody(req),
      origin: `http://localhost:${port}`,
    });
    res.writeHead(out.status, { 'Content-Type': out.type, ...headersFor(url.pathname) });
    res.end(out.body);
    return;
  }
  let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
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
    return send(req, res, 404, { ...headers, 'Content-Type': TYPES['.html'] }, nf, existsSync(nf) ? readFileSync(nf) : Buffer.from('Not found'));
  }
  send(req, res, 200, { ...headers, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }, file, readFileSync(file));
}).listen(port, () => console.log(`Serving dist/ with vercel.json headers on http://localhost:${port}`));
