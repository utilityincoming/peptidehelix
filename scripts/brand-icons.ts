/**
 * Render the brand icon PNGs and favicon.ico from the hand-written SVG sources
 * in src/assets/brand/ into public/, using the same resvg setup as the OG
 * images. Deterministic, no headless browser. Run at build time (prebuild).
 */
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const brand = join(process.cwd(), 'src/assets/brand');
const pub = join(process.cwd(), 'public');

const png = (svgFile: string, size: number): Buffer => {
  const svg = readFileSync(join(brand, svgFile), 'utf8');
  return Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng());
};

/** Wrap a 32×32 PNG as a single-image .ico (ICO allows a PNG payload). */
const ico = (pngBuf: Buffer, size: number): Buffer => {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // count
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size % 256, 0); // width (0 => 256)
  entry.writeUInt8(size % 256, 1); // height
  entry.writeUInt8(0, 2); // palette
  entry.writeUInt8(0, 3); // reserved
  entry.writeUInt16LE(1, 4); // colour planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(pngBuf.length, 8); // size of image data
  entry.writeUInt32LE(6 + 16, 12); // offset
  return Buffer.concat([header, entry, pngBuf]);
};

const outputs: Array<[string, Buffer]> = [
  ['apple-touch-icon.png', png('icon.svg', 180)],
  ['icon-192.png', png('icon.svg', 192)],
  ['icon-512.png', png('icon.svg', 512)],
  ['icon-maskable-512.png', png('icon-maskable.svg', 512)],
  ['favicon.ico', ico(png('favicon.svg', 32), 32)],
];
for (const [name, buf] of outputs) {
  writeFileSync(join(pub, name), buf);
  console.log(`brand → public/${name} (${buf.length} bytes)`);
}
copyFileSync(join(brand, 'favicon.svg'), join(pub, 'favicon.svg'));
console.log('brand → public/favicon.svg');
