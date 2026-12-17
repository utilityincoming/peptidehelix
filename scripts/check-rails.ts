/**
 * The Stripe SDK may be imported from exactly one module.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const EXT = /\.(ts|tsx|js|mjs|astro|cjs)$/;
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === '.astro') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (EXT.test(name)) out.push(p);
  }
  return out;
}

const re = /(?:from|import)\s*\(?\s*['"]stripe['"]|require\(\s*['"]stripe['"]\s*\)/;
const hits: string[] = [];
for (const file of [...walk(join(root, 'src')), ...walk(join(root, 'api')), ...walk(join(root, 'scripts'))]) {
  const rel = relative(root, file).replace(/\\/g, '/');
  if (rel === 'scripts/check-rails.ts') continue;
  const text = readFileSync(file, 'utf8');
  if (re.test(text)) hits.push(rel);
}

if (hits.length !== 1 || hits[0] !== 'src/lib/payments/stripe-rail.ts') {
  console.error(`Stripe SDK imports (${hits.length}): ${hits.join(', ') || '(none)'}`);
  console.error('Expected exactly src/lib/payments/stripe-rail.ts');
  process.exit(1);
}
console.log('Stripe SDK import check passed (1 module).');
