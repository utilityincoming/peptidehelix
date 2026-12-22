import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { markSvg, stampSvg } from './brand/mark';
import { ribbonLayout, RIBBON, VIEW_W, VIEW_H } from './backbone';
import { CLASS_INFO } from './ui/residue-class';

const require = createRequire(import.meta.url);
const inter = (w: number) => readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${w}-normal.woff`));
const serif = (w: number, s: 'normal' | 'italic' = 'normal') =>
  readFileSync(require.resolve(`@fontsource/source-serif-4/files/source-serif-4-latin-${w}-${s}.woff`));
const mono = (w: number) => readFileSync(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff`));

const FONTS = [
  { name: 'Inter', data: inter(400), weight: 400 as const, style: 'normal' as const },
  { name: 'Source Serif 4', data: serif(600), weight: 600 as const, style: 'normal' as const },
  { name: 'Source Serif 4', data: serif(500), weight: 500 as const, style: 'normal' as const },
  { name: 'Source Serif 4', data: serif(500, 'italic'), weight: 500 as const, style: 'italic' as const },
  { name: 'JetBrains Mono', data: mono(400), weight: 400 as const, style: 'normal' as const },
];

// Direction A tokens (kept in sync with src/styles/global.css).
const BG = '#f6f7f9';
const INK = '#14213d';
const MUTED = '#5b6478';
const ACCENT = '#0b6e69';
const RULE = '#d3d8df';

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });
/** satori <img>: src/width/height are props; positioning goes in style. */
const img = (src: string, width: number, height: number, style: Record<string, unknown> = {}): Node => ({ type: 'img', props: { src, width, height, style } });

/** Rasterise an SVG string to a PNG data URI (transparent background) for use in an <img>. */
function svgToPngUri(svg: string, width: number): string {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: width }, background: 'rgba(0,0,0,0)' }).render().asPng();
  return `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
}

const markUri = svgToPngUri(markSvg('colour'), 128);

/** Plate drawing for a slug (renderer v2 `plate` variant), rasterised; null if none. */
function plateUri(slug: string, width: number): string | null {
  const p = join(process.cwd(), 'public/backbones', `${slug}-plate.svg`);
  if (!existsSync(p)) return null;
  return svgToPngUri(readFileSync(p, 'utf8'), width);
}

/** The brand lockup: mark + "Peptide" (roman) + "Helix" (italic, accent), serif. */
function lockup(size: number): Node {
  return h('div', { display: 'flex', alignItems: 'center', gap: size * 0.3 }, [
    img(markUri, size, size),
    h('div', { display: 'flex', fontFamily: 'Source Serif 4', fontSize: size * 0.72, color: INK, fontWeight: 500 }, [
      h('span', { display: 'flex' }, 'Peptide'),
      h('span', { display: 'flex', fontStyle: 'italic', fontWeight: 500, color: ACCENT }, 'Helix'),
    ]),
  ]);
}

/**
 * The letter-ribbon fallback drawn natively in satori (which has the mono face loaded),
 * from the same layout as the SVG, scaled from the 300 × 200 frame to `width`.
 */
function ribbonNode(tokens: string[], width: number, sequenceOnly?: boolean): Node {
  const k = width / VIEW_W;
  const L = ribbonLayout(tokens);
  const rows = L.rows.map((row) => h('div', {
    display: 'flex', alignItems: 'center', height: L.fs * 1.44 * k, marginBottom: (L.lh - L.fs * 1.44) * k,
    paddingLeft: L.cw * 0.35 * k, paddingRight: L.cw * 0.35 * k, borderRadius: L.fs * 0.72 * k, background: RIBBON,
  }, row.map((t) => h('span', { display: 'flex', width: L.cw * t.cells * k, color: CLASS_INFO[t.cls].fill }, t.text))));
  return h('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width, height: VIEW_H * k, fontFamily: 'JetBrains Mono', fontSize: L.fs * k }, [
    h('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }, rows),
    h('div', { display: 'flex', marginTop: 18 * k, fontSize: 12 * k, color: MUTED }, sequenceOnly ? 'Sequence only' : 'No deposited structure'),
  ]);
}

export interface OgCompound {
  slug: string;
  name: string;
  className: string;
  /** "Plate 012 · Incretin & Glucagon" */
  plateLine: string | null;
  plate: number | null;
  /** "31 res · 4113.58 Da · PDB 4ZGM" */
  legend: string;
  /** Sequence tokens, for the ribbon when there is no plate drawing of a structure. */
  tokens: string[];
  sequenceOnly?: boolean;
  hasStructure: boolean;
}

/**
 * 1200×630 compound plate: stamp + plate line top-left, serif name, italic class (one
 * line, ellipsis), mono legend, the plate backbone on the right 55%, lockup bottom-left.
 */
export async function renderCompoundOg(c: OgCompound): Promise<Uint8Array> {
  const RIGHT = 660;
  const art = c.hasStructure ? plateUri(c.slug, RIGHT * 2) : null;
  const right = art
    ? img(art, RIGHT, Math.round((RIGHT * VIEW_H) / VIEW_W), { position: 'absolute', right: 0, top: 105 })
    : h('div', { position: 'absolute', right: 0, top: 105, display: 'flex' }, [ribbonNode(c.tokens, RIGHT, c.sequenceOnly)]);
  const tree = h('div', { position: 'relative', display: 'flex', width: 1200, height: 630, background: BG, fontFamily: 'Inter', color: INK }, [
    right,
    h('div', { position: 'absolute', top: 0, bottom: 0, left: 0, width: 600, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box', padding: 56 }, [
      h('div', { display: 'flex', alignItems: 'center', gap: 18, fontFamily: 'JetBrains Mono', fontSize: 22, color: MUTED }, [
        ...(c.plate !== null ? [img(svgToPngUri(stampSvg(c.plate, 64), 144), 72, 72)] : []),
        ...(c.plateLine ? [h('div', { display: 'flex', whiteSpace: 'nowrap' }, c.plateLine)] : []),
      ]),
      h('div', { display: 'flex', flexDirection: 'column', borderTop: `2px solid ${RULE}`, paddingTop: 24 }, [
        h('div', { display: 'flex', fontFamily: 'Source Serif 4', fontWeight: 600, fontSize: 64, lineHeight: 1.05, color: INK }, c.name),
        h('div', { display: 'block', fontFamily: 'Source Serif 4', fontStyle: 'italic', fontWeight: 500, fontSize: 28, color: MUTED, marginTop: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: 488 }, c.className),
        h('div', { display: 'flex', whiteSpace: 'nowrap', fontFamily: 'JetBrains Mono', fontSize: 18, color: INK, marginTop: 18 }, c.legend),
      ]),
      lockup(40),
    ]),
  ]);
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: FONTS });
  return new Resvg(svg).render().asPng();
}

/** 1200×630 default card: generic mark + wordmark, serif subline, three plate backbones in a row. */
export async function renderDefaultOg(collage: string[]): Promise<Uint8Array> {
  const imgs = collage.map((s) => plateUri(s, 720)).filter((u): u is string => !!u);
  const tree = h('div', { position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box', width: 1200, height: 630, padding: 64, background: BG, fontFamily: 'Inter', color: INK }, [
    lockup(60),
    h('div', { display: 'flex', fontFamily: 'Source Serif 4', fontWeight: 500, fontSize: 40, lineHeight: 1.2, color: INK, maxWidth: 1000 }, 'An atlas of peptide structure: every shape sourced, every number cited.'),
    h('div', { display: 'flex', justifyContent: 'space-between', borderTop: `2px solid ${RULE}`, paddingTop: 20 }, imgs.map((u) =>
      img(u, 336, 224, { objectFit: 'contain' }),
    )),
  ]);
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: FONTS });
  return new Resvg(svg).render().asPng();
}
