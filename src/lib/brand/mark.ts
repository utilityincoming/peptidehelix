/**
 * The D1 mark: a square plate frame containing a depth-ribbon coil (helical turns
 * drawn side-on). One geometry, many outputs: header/footer mark, numbered plate
 * stamps, favicons, app icons, avatar and the horizontal lockup are all generated
 * from these functions (scripts/brand-icons.ts writes the files; PlateStamp.astro
 * inlines the stamp). Pure string output, no DOM, deterministic.
 */
import { plateLabel } from '../plate';

export const INK = '#14213d';
export const PAPER = '#faf8f3';
/** Coil on light grounds. */
export const BACK = '#9fcfcb';
export const FRONT = '#0b6e69';
/** Coil on ink (favicon, avatar, reversed). */
export const BACK_REV = '#2c5f68';
export const FRONT_REV = '#5dcaa5';

const f = (n: number) => +n.toFixed(2);

export interface CoilOptions {
  /** Left end of the coil axis. */
  x0: number;
  /** Axis length. */
  length: number;
  cy: number;
  radius: number;
  turns: number;
  /** Back strand width; front strands are 15% heavier. */
  width: number;
  back: string;
  front: string;
  /** Colour of the gap cut where a front strand crosses a back strand (the ground); null = no gap. */
  ground: string | null;
  /** Depth lean as a fraction of the radius (rounds the turns). */
  tilt?: number;
  /** Opacity of the back strands (mono variant only). */
  backOpacity?: number;
}

/** Catmull-Rom spline through points as an SVG path (cubic Béziers). */
export function smoothPath(pts: Array<[number, number]>): string {
  if (pts.length < 2) return '';
  const d: string[] = [`M${f(pts[0][0])} ${f(pts[0][1])}`];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? pts[i + 1];
    d.push(`C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`);
  }
  return d.join('');
}

/**
 * A helix seen side-on with a slight tilt, split into half-turns. Back half-turns
 * (depth < 0) are drawn first in the light colour, front half-turns on top, heavier,
 * each over a ground-coloured underlay so the crossing reads as depth.
 */
export function coil(o: CoilOptions): string {
  const pitch = o.length / o.turns;
  const tilt = o.radius * (o.tilt ?? 0.15); // x shift with depth: front and back strands lean opposite ways
  const point = (t: number): [number, number] => [
    o.x0 + (pitch * t) / (2 * Math.PI) + tilt * Math.sin(t),
    o.cy - o.radius * Math.cos(t),
  ];
  const halves: Array<{ front: boolean; d: string; mid: string }> = [];
  const steps = 10;
  const arc = (from: number, to: number) => {
    const pts: Array<[number, number]> = [];
    for (let s = 0; s <= steps; s++) pts.push(point(Math.PI * (from + ((to - from) * s) / steps)));
    return smoothPath(pts);
  };
  for (let k = 0; k < o.turns * 2; k++) {
    // The ground cut covers only the middle of a front strand, where it crosses the back
    // strands; the ends stay joined to the back strands they continue.
    halves.push({ front: k % 2 === 0, d: arc(k, k + 1), mid: arc(k + 0.2, k + 0.8) });
  }
  const wb = f(o.width), wf = f(o.width * 1.15), wg = f(o.width * 1.15 + o.width * 0.55);
  const back = halves.filter((h) => !h.front).map((h) => h.d).join('');
  const front = halves.filter((h) => h.front).map((h) => h.d).join('');
  const op = o.backOpacity !== undefined ? ` stroke-opacity="${o.backOpacity}"` : '';
  return [
    `<path d="${back}" fill="none" stroke="${o.back}" stroke-width="${wb}" stroke-linecap="round"${op}/>`,
    o.ground ? `<path d="${halves.filter((h) => h.front).map((h) => h.mid).join('')}" fill="none" stroke="${o.ground}" stroke-width="${wg}" stroke-linecap="round"/>` : '',
    `<path d="${front}" fill="none" stroke="${o.front}" stroke-width="${wf}" stroke-linecap="round"/>`,
  ].join('');
}

/* ---------- Stroke glyphs for plate numbers ("No.0123456789") and termini ("N", "C") ----------
 * Drawn on a 4 × 6 box with round caps, so the stamp renders identically in the
 * browser, in resvg (icons, OG) and in static files, with no font dependency. */
const GLYPHS: Record<string, string> = {
  N: 'M0 6V0L4 6V0',
  C: 'M4 1C3.4.3 2.7 0 2 0C.8 0 0 1.3 0 3S.8 6 2 6C2.7 6 3.4 5.7 4 5',
  o: 'M0 4.4a2 1.6 0 1 0 4 0a2 1.6 0 1 0-4 0',
  '.': 'M2 6h.01',
  '0': 'M0 3a2 3 0 1 0 4 0a2 3 0 1 0-4 0',
  '1': 'M.6 1.3L2.2 0V6M.6 6H3.8',
  '2': 'M.2 1.4C.6-.2 3.8-.3 3.8 1.7C3.8 3.2.8 4.3 0 6H4',
  '3': 'M.3 0H3.7L1.7 2.5C4.4 2.3 4.4 6 2 6C1.1 6 .5 5.7.1 5.1',
  '4': 'M3 6V0L0 4.2H4',
  '5': 'M3.7 0H.7L.3 2.8C1.1 2.2 3.9 2 3.9 4.1C3.9 6.5.8 6.4.1 5.3',
  '6': 'M3.4.2C1 .3 0 2.4 0 4.1a2 1.9 0 1 0 4 0a2 1.9 0 1 0-4 0',
  '7': 'M0 0H4L1.4 6',
  '8': 'M2 2.8a1.7 1.4 0 1 0 0-2.8a1.7 1.4 0 1 0 0 2.8a2 1.6 0 1 0 0 3.2a2 1.6 0 1 0 0-3.2',
  '9': 'M.6 5.8C3 5.7 4 3.6 4 1.9a2 1.9 0 1 0-4 0a2 1.9 0 1 0 4 0',
};
const ADVANCE = 5.6;

/** A string of stroke glyphs; top-left at (x, y), glyph height `h`. */
export function strokeText(text: string, x: number, y: number, h: number, colour: string, weight = 1.1): string {
  const s = h / 6;
  const parts = [...text].map((ch, i) => {
    const g = GLYPHS[ch];
    if (!g) throw new Error(`no stroke glyph for "${ch}"`);
    return `<path transform="translate(${f(i * ADVANCE)} 0)" d="${g}"/>`;
  });
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})" fill="none" stroke="${colour}" stroke-width="${f(weight / s)}" stroke-linecap="round" stroke-linejoin="round">${parts.join('')}</g>`;
}
/** Width of a stroke-glyph string at glyph height h. */
export const strokeTextWidth = (text: string, h: number) => ((text.length - 1) * ADVANCE + 4) * (h / 6);

/* ---------------------------- Mark variants ---------------------------- */

export type MarkVariant = 'colour' | 'mono' | 'reversed';

interface Palette { frame: string; fill: string | null; back: string; front: string; ground: string | null; backOpacity?: number; label: string }
const PALETTES: Record<MarkVariant, Palette> = {
  colour: { frame: INK, fill: PAPER, back: BACK, front: FRONT, ground: PAPER, label: INK },
  // Single colour: depth carried by weight and a lighter back strand; no ground cut (any background).
  mono: { frame: 'currentColor', fill: null, back: 'currentColor', front: 'currentColor', ground: null, backOpacity: 0.4, label: 'currentColor' },
  reversed: { frame: PAPER, fill: INK, back: BACK_REV, front: FRONT_REV, ground: INK, label: PAPER },
};

const svg = (w: number, h: number, body: string, label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><title>${label}</title>${body}</svg>\n`;

/** Frame + coil on a 64-unit square, drawn for display at ≥ 32 px. */
function frameFor(variant: MarkVariant): string {
  const p = PALETTES[variant];
  return `<rect x="3.25" y="3.25" width="57.5" height="57.5" rx="2" fill="${p.fill ?? 'none'}" stroke="${p.frame}" stroke-width="2.5"/>`;
}

function markBody(variant: MarkVariant, plate?: number): string {
  const p = PALETTES[variant];
  if (plate === undefined) {
    return frameFor(variant) + coil({ x0: 11, length: 42, cy: 32, radius: 12, turns: 3, width: 3.6, back: p.back, front: p.front, ground: p.ground, backOpacity: p.backOpacity });
  }
  // Numbered stamp: mono label top-left inside the frame, coil set lower and a little smaller.
  return stampFrame(variant) + stampNumber(plate, variant);
}

export const stampNumber = (plate: number, variant: MarkVariant = 'colour') =>
  strokeText(plateLabel(plate, 'stamp'), 8, 8.5, 9, PALETTES[variant].label, 2);

// Share one frame and coil across the page's numbered symbols.
export function stampFrame(variant: MarkVariant = 'colour') {
  const p = PALETTES[variant];
  return frameFor(variant) + coil({ x0: 13, length: 38, cy: 42, radius: 9.5, turns: 3, width: 3.2, back: p.back, front: p.front, ground: p.ground, backOpacity: p.backOpacity });
}

/** Generic mark (no number). */
export const markSvg = (variant: MarkVariant = 'colour') => svg(64, 64, markBody(variant), 'PeptideHelix');

/**
 * Numbered plate stamp. Never rendered below 32 px: callers pass the display size and
 * this refuses anything smaller (use the generic mark there).
 */
export function stampSvg(plate: number, displayPx: number, variant: MarkVariant = 'colour'): string {
  if (displayPx < 32) throw new RangeError(`numbered stamp requested at ${displayPx} px; numbers are never shown below 32 px`);
  return svg(64, 64, markBody(variant, plate), plateLabel(plate));
}

/**
 * 16 px favicon: a separate drawing. The ink square is the frame; two turns, reversed
 * colours. A thin back-strand-colour edge keeps the square distinct on dark tab bars.
 */
export const favicon16Svg = () =>
  svg(16, 16,
    `<rect width="16" height="16" rx="2.5" fill="${INK}"/>`
    + `<rect x="0.5" y="0.5" width="15" height="15" rx="2" fill="none" stroke="${BACK_REV}" stroke-width="1"/>`
    + coil({ x0: 2.6, length: 10.8, cy: 8, radius: 4.4, turns: 2, width: 1.5, back: BACK_REV, front: FRONT_REV, ground: INK }),
    'PeptideHelix');

/** App icon (apple-touch, 192/512): the colour mark on a full-bleed paper ground. */
export const appIconSvg = () =>
  svg(64, 64, `<rect width="64" height="64" fill="${PAPER}"/><g transform="translate(8 8) scale(0.75)">${markBody('colour')}</g>`, 'PeptideHelix');

/** Maskable icon: full-bleed ink, reversed mark inside the 80% safe zone. */
export const maskableIconSvg = () =>
  svg(64, 64, `<rect width="64" height="64" fill="${INK}"/><g transform="translate(14 14) scale(0.5625)">${markBody('reversed')}</g>`, 'PeptideHelix');

/** Social avatar: ink circle, thin light-teal inner square, reversed coil. */
export const avatarSvg = () =>
  svg(64, 64,
    `<circle cx="32" cy="32" r="32" fill="${INK}"/>`
    + `<rect x="15" y="15" width="34" height="34" rx="1.5" fill="none" stroke="${FRONT_REV}" stroke-width="1.1"/>`
    + coil({ x0: 19.5, length: 25, cy: 32, radius: 7.5, turns: 3, width: 2.1, back: BACK_REV, front: FRONT_REV, ground: INK }),
    'PeptideHelix');

/** Horizontal lockup: mark + "Peptide" (roman) + "Helix" (italic), serif. */
export function horizontalSvg(variant: 'colour' | 'reversed' = 'colour'): string {
  const word = variant === 'reversed' ? PAPER : INK;
  const accent = variant === 'reversed' ? FRONT_REV : FRONT;
  const bg = variant === 'reversed' ? `<rect width="264" height="64" fill="${INK}"/>` : '';
  return svg(264, 64,
    `${bg}<g transform="translate(4 4) scale(0.875)">${markBody(variant === 'reversed' ? 'reversed' : 'colour')}</g>`
    + `<text x="72" y="43" font-family="'Source Serif 4', Georgia, serif" font-size="31" font-weight="500"><tspan fill="${word}">Peptide</tspan><tspan fill="${accent}" font-style="italic">Helix</tspan></text>`,
    'PeptideHelix');
}
