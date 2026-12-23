import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

mkdirSync('public/hero', { recursive: true });
for (const width of [640, 960, 1200]) {
  const source = sharp('src/assets/semaglutide-ribbon.webp').resize(width);
  for (const [format, quality] of [['webp', 82], ['avif', 62]]) {
    const output = await source.clone().toFormat(format, { quality, effort: 4, alphaQuality: 60 }).toFile(`public/hero/ribbon-${width}.${format}`);
    console.log(`Hero ${width}w ${format}: ${output.size} bytes`);
    if (width === 1200 && output.size > 90_000) throw new Error('1200w hero exceeds 90 KB');
  }
}
