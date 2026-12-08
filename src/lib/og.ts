import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const inter = (w: number) => readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${w}-normal.woff`));
const serif = (w: number, s: 'normal' | 'italic' = 'normal') =>
  readFileSync(require.resolve(`@fontsource/source-serif-4/files/source-serif-4-latin-${w}-${s}.woff`));
const mono = (w: number) => readFileSync(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff`));

const FONTS = [
  { name: 'Inter', data: inter(400), weight: 400 as const, style: 'normal' as const },
  { name: 'Source Serif 4', data: serif(600), weight: 600 as const, style: 'normal' as const },
  { name: 'Source Serif 4', data: serif(500, 'italic'), weight: 500 as const, style: 'italic' as const },
  { name: 'JetBrains Mono', data: mono(400), weight: 400 as const, style: 'normal' as const },
];

// Direction A tokens (kept in sync with src/styles/global.css).
const BG = '#faf8f3';
const INK = '#14213d';
const MUTED = '#5b6478';
const ACCENT = '#0b6e69';
const RULE = '#e4e0d6';

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });
/** satori <img>: src/width/height are props; positioning goes in style. */
const img = (src: string, width: number, height: number, style: Record<string, unknown> = {}): Node => ({ type: 'img', props: { src, width, height, style } });

/** Rasterise an SVG string to a PNG data URI (transparent background) for use in an <img>. */
function svgToPngUri(svg: string, width: number): string {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: width }, background: 'rgba(0,0,0,0)' }).render().asPng();
  return `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
}

const markUri = (() => {
  const svg = readFileSync(join(process.cwd(), 'src/assets/brand/logo-mark.svg'), 'utf8');
  return svgToPngUri(svg, 96);
})();

/** Backbone silhouette for a slug, rasterised, or null if none was generated. */
function backboneUri(slug: string, width: number): string | null {
  const p = join(process.cwd(), 'public/backbones', `${slug}.svg`);
  if (!existsSync(p)) return null;
  return svgToPngUri(readFileSync(p, 'utf8'), width);
}

/** The brand lockup: mark + "Peptide" (serif) + "Helix" (serif italic, accent). */
function lockup(size: number): Node {
  return h('div', { display: 'flex', alignItems: 'center', gap: size * 0.3 }, [
    img(markUri, size, size),
    h('div', { display: 'flex', fontFamily: 'Source Serif 4', fontSize: size * 0.75, color: INK, fontWeight: 600 }, [
      h('span', { display: 'flex' }, 'Peptide'),
      h('span', { display: 'flex', fontStyle: 'italic', fontWeight: 500, color: ACCENT }, 'Helix'),
    ]),
  ]);
}

export interface OgCompound { title: string; meta: string; provenance: string; slug: string }

/** 1200×630 PNG for a compound: lockup, name in the display face, meta in mono,
 *  the backbone silhouette filling the right half, provenance bottom-left. */
export async function renderCompoundOg(c: OgCompound): Promise<Uint8Array> {
  const bb = backboneUri(c.slug, 620);
  const tree = h('div', { position: 'relative', display: 'flex', width: 1200, height: 630, background: BG, fontFamily: 'Inter', color: INK }, [
    ...(bb
      ? [img(bb, 600, 630, { position: 'absolute', top: 0, right: 0, objectFit: 'contain' })]
      : []),
    h('div', { position: 'absolute', top: 0, bottom: 0, left: 0, width: 640, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box', padding: 64 }, [
      lockup(44),
      h('div', { display: 'flex', flexDirection: 'column' }, [
        h('div', { display: 'flex', fontFamily: 'Source Serif 4', fontWeight: 600, fontSize: 68, lineHeight: 1.05, color: INK }, c.title),
        h('div', { display: 'flex', fontFamily: 'JetBrains Mono', fontSize: 24, color: MUTED, marginTop: 20 }, c.meta),
      ]),
      h('div', { display: 'flex', fontFamily: 'JetBrains Mono', fontSize: 22, color: ACCENT }, c.provenance),
    ]),
  ]);
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: FONTS });
  return new Resvg(svg).render().asPng();
}

/** 1200×630 default card: lockup + pitch, with a three-compound backbone collage. */
export async function renderDefaultOg(collage: string[]): Promise<Uint8Array> {
  const imgs = collage.map((s) => backboneUri(s, 360)).filter((u): u is string => !!u);
  const tree = h('div', { position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box', width: 1200, height: 630, padding: 64, background: BG, fontFamily: 'Inter', color: INK }, [
    lockup(52),
    h('div', { display: 'flex', fontFamily: 'Source Serif 4', fontWeight: 600, fontSize: 58, lineHeight: 1.1, color: INK, maxWidth: 1000 }, 'See the molecule, not just the monograph.'),
    h('div', { display: 'flex', fontSize: 26, color: MUTED }, 'A structure-first reference for research peptides.'),
    h('div', { display: 'flex', gap: 24, borderTop: `2px solid ${RULE}`, paddingTop: 28 }, imgs.map((u) =>
      img(u, 320, 150, { objectFit: 'contain' }),
    )),
  ]);
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: FONTS });
  return new Resvg(svg).render().asPng();
}
