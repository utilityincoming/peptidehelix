/**
 * Generate every brand asset from the one D1 geometry in src/lib/brand/mark.ts:
 *  - SVG sources in src/assets/brand/ (committed; imported ?raw by layouts and OG);
 *  - icon PNGs, favicon.svg and a 16+32 px favicon.ico in public/;
 *  - numbered plate stamps in public/stamps/NNN.svg for every locked plate;
 *  - public/site.webmanifest.
 * Deterministic, no headless browser. Runs at build time (prebuild). `--check` exits 1
 * if a committed SVG source is out of date instead of writing.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import * as M from '../src/lib/brand/mark';
import { brandSources as sources } from '../src/lib/brand/sources';
import { plateDigits, type PlateLock } from '../src/lib/plate';

const root = process.cwd();
const brand = join(root, 'src/assets/brand');
const pub = join(root, 'public');

const png = (svg: string, size: number): Buffer =>
  Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng());

/** Multi-image .ico (PNG payloads, which every current browser accepts). */
function ico(images: Array<[number, Buffer]>): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(([size, buf]) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size % 256, 0);
    e.writeUInt8(size % 256, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(buf.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += buf.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map(([, b]) => b)]);
}

const manifest = {
  name: 'PeptideHelix',
  short_name: 'PeptideHelix',
  description: 'An atlas of peptide structure.',
  start_url: '/',
  display: 'standalone',
  theme_color: '#14213d',
  background_color: '#faf8f3',
  icons: [
    { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

function main() {
  const check = process.argv.includes('--check');
  const stale: string[] = [];
  for (const [name, svg] of Object.entries(sources)) {
    const file = join(brand, name);
    let current = '';
    try { current = readFileSync(file, 'utf8'); } catch { /* new file */ }
    if (current === svg) continue;
    if (check) stale.push(name);
    else { writeFileSync(file, svg); console.log(`brand → src/assets/brand/${name}`); }
  }
  if (check) {
    if (stale.length) { console.error(`Brand sources out of date: ${stale.join(', ')}. Run npm run brand.`); process.exit(1); }
    console.log('Brand sources up to date.');
    return;
  }

  const outputs: Array<[string, Buffer]> = [
    ['apple-touch-icon.png', png(sources['icon.svg'], 180)],
    ['icon-192.png', png(sources['icon.svg'], 192)],
    ['icon-512.png', png(sources['icon.svg'], 512)],
    ['icon-maskable-512.png', png(sources['icon-maskable.svg'], 512)],
    // 16 px is its own drawing; 32 px is the frame + three turns.
    ['favicon.ico', ico([[16, png(sources['favicon.svg'], 16)], [32, png(sources['favicon-32.svg'], 32)]])],
  ];
  for (const [name, buf] of outputs) {
    writeFileSync(join(pub, name), buf);
    console.log(`brand → public/${name} (${buf.length} bytes)`);
  }
  writeFileSync(join(pub, 'favicon.svg'), sources['favicon.svg']);
  writeFileSync(join(pub, 'site.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');

  const lock = JSON.parse(readFileSync(join(root, 'plates.lock.json'), 'utf8')) as PlateLock;
  mkdirSync(join(pub, 'stamps'), { recursive: true });
  const nums = Object.keys(lock.plates).map(Number);
  for (const n of nums) writeFileSync(join(pub, 'stamps', `${plateDigits(n)}.svg`), M.stampSvg(n, 32));
  console.log(`brand → public/favicon.svg, site.webmanifest, ${nums.length} plate stamps`);
}

main();
