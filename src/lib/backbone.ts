import { LABEL } from './structure';
/**
 * Backbone renderer v2: deterministic SVG drawings of a Cα trace, drawn like the D1 mark
 * (depth-cued tube, light back → deep front), plus the letter-ribbon fallback for
 * compounds with no experimental structure. Pure functions; scripts/backbone-svg.ts writes
 * the files.
 *
 * View: PCA of the Cα coordinates in a right-handed frame. PC1 is horizontal; the
 * molecule is then rotated about PC1 to the angle (0–175° in 5° steps) that maximises the
 * projected 2D length of the Cα polyline (ties → smaller angle). Only proper rotations are
 * used, so the drawing is never a mirror image (helix handedness is preserved). The angle
 * is written into an SVG comment.
 */
import { residueClass, CLASS_INFO, type ResidueClass } from './ui/residue-class';
import { strokeText, strokeTextWidth } from './brand/mark';

export type Vec3 = [number, number, number];
export type Variant = 'thumb' | 'plate';

/** Same 3:2 frame for every compound and both variants. */
export const VIEW_W = 300;
export const VIEW_H = 200;
const BACK_RGB: Vec3 = [0x9f, 0xcf, 0xcb];
const FRONT_RGB: Vec3 = [0x0b, 0x6e, 0x69];
const GROUND = '#faf8f3';
const MUTED = '#5b6478';
export const RIBBON = '#e3f2f1';
const BINS = 10;

const r1 = (n: number) => +n.toFixed(1);
const hex = (c: Vec3) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Vec3;
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Symmetric 3×3 eigen-decomposition by cyclic Jacobi rotation (deterministic). */
export function jacobiEigen(a: number[][]): { values: number[]; vectors: Vec3[] } {
  const m = a.map((r) => r.slice());
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0;
    for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) off += m[p][q] * m[p][q];
    if (off < 1e-18) break;
    for (let p = 0; p < 2; p++) {
      for (let q = p + 1; q < 3; q++) {
        if (Math.abs(m[p][q]) < 1e-20) continue;
        const theta = (m[q][q] - m[p][p]) / (2 * m[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let i = 0; i < 3; i++) { const mip = m[i][p], miq = m[i][q]; m[i][p] = c * mip - s * miq; m[i][q] = s * mip + c * miq; }
        for (let i = 0; i < 3; i++) { const mpi = m[p][i], mqi = m[q][i]; m[p][i] = c * mpi - s * mqi; m[q][i] = s * mpi + c * mqi; }
        for (let i = 0; i < 3; i++) { const vip = v[i][p], viq = v[i][q]; v[i][p] = c * vip - s * viq; v[i][q] = s * vip + c * viq; }
      }
    }
  }
  return { values: [m[0][0], m[1][1], m[2][2]], vectors: [0, 1, 2].map((j) => [v[0][j], v[1][j], v[2][j]] as Vec3) };
}

/**
 * Coordinates in a right-handed principal frame (u along PC1, v along PC2, w = u × v),
 * centred, with PC1 oriented N → C (left to right) by a proper rotation.
 */
export function principalFrame(pts: Vec3[]): Vec3[] {
  const n = pts.length;
  const mean: Vec3 = [0, 0, 0];
  for (const p of pts) for (let i = 0; i < 3; i++) mean[i] += p[i] / n;
  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) {
    const d = sub(p, mean);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] += (d[i] * d[j]) / n;
  }
  const { values, vectors } = jacobiEigen(cov);
  const order = [0, 1, 2].sort((a, b) => values[b] - values[a]);
  let e1 = vectors[order[0]], e2 = vectors[order[1]];
  const along = dot3(sub(pts[n - 1], pts[0]), e1);
  // N terminus on the left: rotate 180° about PC2 (e1 → −e1, e3 → −e3), a proper rotation.
  if (along < 0) e1 = [-e1[0], -e1[1], -e1[2]];
  // Fix the PC2 sign deterministically too (rotation about PC1 by 180°, also proper).
  if (dot3(sub(pts[0], mean), e2) < 0) e2 = [-e2[0], -e2[1], -e2[2]];
  const e3 = cross(e1, e2);
  return pts.map((p) => { const d = sub(p, mean); return [dot3(d, e1), dot3(d, e2), dot3(d, e3)] as Vec3; });
}

/** Rotate frame coordinates about PC1 by `deg`: returns [x, y (up), z (towards viewer)]. */
export function rotateAboutPC1(pts: Vec3[], deg: number): Vec3[] {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map(([u, v, w]) => [u, v * c - w * s, v * s + w * c] as Vec3);
}

/** 2D length of the projected polyline. */
const projectedLength = (pts: Vec3[]) => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
};

/** The view angle (0–175° in 5° steps) maximising projected path length; ties → smaller. */
export function bestAngle(frame: Vec3[]): { angle: number; length: number } {
  let best = { angle: 0, length: -1 };
  for (let deg = 0; deg < 180; deg += 5) {
    const L = projectedLength(rotateAboutPC1(frame, deg));
    if (L > best.length + 1e-9) best = { angle: deg, length: L };
  }
  return best;
}

/** Uniform Catmull-Rom resampling in 3D: `per` samples per Cα interval. */
function resample(pts: Vec3[], per: number): { p: Vec3; res: number }[] {
  const out: { p: Vec3; res: number }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? pts[i + 1];
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      const q = [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)) as Vec3;
      out.push({ p: q, res: i + t });
    }
  }
  out.push({ p: pts[pts.length - 1], res: pts.length - 1 });
  return out;
}

interface Fit { scale: number; ox: number; oy: number }
/**
 * Fit x/y into the frame: ~80% of the width, never more than ~72% of the height; centred.
 * With `fixedScale` (px per Å) the drawing is only centred, so drawings share one scale.
 */
function fitFrame(pts: Vec3[], fixedScale?: number): Fit {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = fixedScale ?? Math.min((0.8 * VIEW_W) / Math.max(maxX - minX, 1e-6), (0.72 * VIEW_H) / Math.max(maxY - minY, 1e-6));
  // SVG y points down: screen y = oy − y·scale.
  return { scale, ox: VIEW_W / 2 - ((minX + maxX) / 2) * scale, oy: VIEW_H / 2 + ((minY + maxY) / 2) * scale };
}

const svgOpen = (comment: string, label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_W} ${VIEW_H}" role="img" aria-label="${label}">`
  + `<!-- ${comment} -->`;

/**
 * "N"/"C" at a terminus: of 32 candidate spots on two rings around the end point, the one farthest from
 * the drawn path (ties → nearest the outward end direction), kept inside the frame.
 */
function terminusLabel(ch: 'N' | 'C', at: [number, number], from: [number, number], path: Array<[number, number]>, h: number, gap: number): string {
  const w = strokeTextWidth(ch, h);
  const out = Math.atan2(at[1] - from[1], at[0] - from[0]);
  let best = { score: -Infinity, x: 0, y: 0 };
  for (const [ring, dist] of [[0, gap], [1, gap * 1.8]]) for (let k = 0; k < 16; k++) {
    const a = out + (k * Math.PI) / 8;
    const cx = Math.min(Math.max(at[0] + Math.cos(a) * dist, w / 2 + 4), VIEW_W - w / 2 - 4);
    const cy = Math.min(Math.max(at[1] + Math.sin(a) * dist, h / 2 + 4), VIEW_H - h / 2 - 4);
    let clear = Infinity;
    for (const p of path) clear = Math.min(clear, Math.hypot(p[0] - cx, p[1] - cy));
    // Clear of the tube first; then prefer the near ring and the outward direction.
    const score = Math.min(clear, gap) - 0.5 * ring - 0.01 * Math.min(k, 16 - k);
    if (score > best.score + 1e-9) best = { score, x: cx - w / 2, y: cy - h / 2 };
  }
  return strokeText(ch, best.x, best.y, h, MUTED, 1.3);
}

export interface BackboneInput {
  pts: Vec3[];
  classes: ResidueClass[];
  /** "PDB 4ZGM chain B" — for the comment and accessible label. */
  source: string;
  /** Shared px-per-Å scale (see sharedScale); omitted → fit this drawing to the frame. */
  scale?: number;
}

/** The projected view used for drawing: principal frame rotated to its best angle about PC1. */
export function projectedView(pts: Vec3[]): { view: Vec3[]; angle: number } {
  const frame = principalFrame(pts);
  const { angle } = bestAngle(frame);
  return { view: rotateAboutPC1(frame, angle), angle };
}

/**
 * The largest px-per-Å scale at which every given trace still fits the frame (80% width, 72% height).
 * Thumbnails drawn at this one scale can be compared by size: a longer helix draws longer.
 */
export function sharedScale(traces: Vec3[][]): number {
  return Math.min(...traces.map((pts) => fitFrame(resample(projectedView(pts).view, 4).map((s) => s.p)).scale));
}

/** Depth-cued tube drawing of a Cα trace. */
export function backboneSvg({ pts, classes, source, scale }: BackboneInput, variant: Variant): string {
  if (pts.length < 2) throw new Error(`${source}: need at least 2 Cα atoms`);
  const { view, angle } = projectedView(pts);
  const per = variant === 'plate' ? 8 : 4;
  const samples = resample(view, per);
  const fit = fitFrame(samples.map((s) => s.p), scale);
  const scr = samples.map((s) => [fit.ox + s.p[0] * fit.scale, fit.oy - s.p[1] * fit.scale] as [number, number]);
  const zs = samples.map((s) => s.p[2]);
  const zMin = Math.min(...zs), zMax = Math.max(...zs), zSpan = Math.max(zMax - zMin, 1e-6);

  // Tube width scales with the drawing so every thumbnail has the same visual weight.
  const wBack = variant === 'plate' ? 4.2 : 5.2, wFront = variant === 'plate' ? 7.2 : 8.4;
  const halo = variant === 'plate' ? 2.4 : 2.8;
  const tick = variant === 'plate' ? { w: 1.6, o: 0.6 } : { w: 2.4, o: 0.85 };

  // Segments between consecutive samples, binned by mean depth (back → front).
  const binOf = (i: number) => Math.min(BINS - 1, Math.floor((((zs[i] + zs[i + 1]) / 2 - zMin) / zSpan) * BINS));
  const segsByBin: number[][] = Array.from({ length: BINS }, () => []);
  for (let i = 0; i < samples.length - 1; i++) segsByBin[binOf(i)].push(i);

  // Merge path-adjacent segments within a bin into polylines.
  const polylines = (segs: number[]) => {
    const out: string[] = [];
    let cur: string[] = [], last = -2;
    for (const i of segs) {
      if (i !== last + 1) { if (cur.length) out.push(cur.join('')); cur = [`M${r1(scr[i][0])} ${r1(scr[i][1])}`]; }
      cur.push(`L${r1(scr[i + 1][0])} ${r1(scr[i + 1][1])}`);
      last = i;
    }
    if (cur.length) out.push(cur.join(''));
    return out.join('');
  };

  const body: string[] = [];
  for (let b = 0; b < BINS; b++) {
    const segs = segsByBin[b];
    if (!segs.length) continue;
    const t = (b + 0.5) / BINS;
    const w = wBack + (wFront - wBack) * t;
    const d = polylines(segs);
    // Ground-coloured underlay (butt caps) so a nearer strand visibly crosses a farther one.
    if (b > 0) body.push(`<path d="${d}" stroke="${GROUND}" stroke-width="${r1(w + halo)}" stroke-linecap="butt"/>`);
    body.push(`<path d="${d}" stroke="${hex(mix(BACK_RGB, FRONT_RGB, t))}" stroke-width="${r1(w)}"/>`);
    {
      // Residue-class ticks across the tube at each Cα, drawn with their depth bin. They
      // carry each sequence's pattern, so single straight helices do not look identical;
      // slightly heavier on thumbnails so they survive the small size.
      const ticks = new Map<ResidueClass, string[]>();
      for (const i of segs) {
        const s = samples[i];
        if (Math.abs(s.res - Math.round(s.res)) > 1e-9) continue;
        const k = Math.round(s.res);
        const nx = scr[i + 1][0] - scr[i][0], ny = scr[i + 1][1] - scr[i][1];
        const L = Math.hypot(nx, ny) || 1;
        const px = (-ny / L) * (w / 2 + 1.5), py = (nx / L) * (w / 2 + 1.5);
        const cls = classes[k] ?? 'nonstandard';
        const arr = ticks.get(cls) ?? [];
        arr.push(`M${r1(scr[i][0] - px)} ${r1(scr[i][1] - py)}L${r1(scr[i][0] + px)} ${r1(scr[i][1] + py)}`);
        ticks.set(cls, arr);
      }
      for (const [cls, ds] of ticks) body.push(`<path d="${ds.join('')}" stroke="${CLASS_INFO[cls].fill}" stroke-width="${tick.w}" stroke-opacity="${tick.o}" stroke-linecap="butt"/>`);
    }
  }

  const n = scr.length;
  const labelH = variant === 'plate' ? 9 : 11;
  const labels = terminusLabel('N', scr[0], scr[Math.min(per, n - 1)], scr, labelH, 13)
    + terminusLabel('C', scr[n - 1], scr[Math.max(n - 1 - per, 0)], scr, labelH, 13);

  return svgOpen(`backbone v2 · ${source} · ${pts.length} Cα · PC1 horizontal, rotated ${angle}° about PC1 (max projected length) · ${variant}${scale ? ` · shared scale ${scale.toFixed(3)} px/Å` : ''}`, `2D projection of the Cα trace from ${source}, rotated about the long axis`)
    + `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${body.join('')}</g>${labels}</svg>\n`;
}

/** Display form of a sequence token: "A", or "Aib" for a bracketed non-standard residue. */
const tokenText = (t: string) => (t.startsWith('[') ? t.slice(1, -1) : t);

export interface RibbonLayout {
  /** Type size and character-cell metrics in frame units (300 × 200). */
  fs: number; cw: number; lh: number; x0: number; y0: number;
  rows: Array<Array<{ text: string; cls: ResidueClass; cells: number }>>;
}

/**
 * Lay a sequence out as rows of letters inside the 3:2 frame: the largest type size
 * that fits ~80% of the width and the height above the caption; on ties, fewer rows,
 * then the most even rows (no orphaned last row).
 */
export function ribbonLayout(tokens: string[]): RibbonLayout {
  const CHAR_W = 0.6, LINE = 1.75;
  const availW = 0.8 * VIEW_W, availH = VIEW_H - 64;
  const cells = tokens.map((t) => Math.max(1, tokenText(t).length));
  const layout = (cols: number) => {
    const rows: number[][] = [[]];
    let used = 0;
    tokens.forEach((_, i) => {
      if (used + cells[i] > cols && rows[rows.length - 1].length) { rows.push([]); used = 0; }
      rows[rows.length - 1].push(i);
      used += cells[i];
    });
    return rows;
  };
  const maxCells = cells.reduce((a, b) => a + b, 0);
  let best = { fs: 0, cols: maxCells, rows: layout(maxCells), ragged: Infinity };
  for (let cols = maxCells; cols >= Math.max(...cells); cols--) {
    const rows = layout(cols);
    const fs = Math.min(availW / (cols * CHAR_W), availH / (rows.length * LINE), 30);
    const widths = rows.map((r) => r.reduce((a, i) => a + cells[i], 0));
    const ragged = Math.max(...widths) - Math.min(...widths);
    const better = fs > best.fs + 1e-9
      || (Math.abs(fs - best.fs) <= 1e-9 && (rows.length < best.rows.length || (rows.length === best.rows.length && ragged < best.ragged)));
    if (better) best = { fs, cols, rows, ragged };
  }
  const { fs, cols, rows } = best;
  const cw = fs * CHAR_W, lh = fs * LINE;
  return {
    fs, cw, lh,
    x0: (VIEW_W - cols * cw) / 2,
    y0: (VIEW_H - 22 - rows.length * lh) / 2,
    rows: rows.map((r) => r.map((i) => ({ text: tokenText(tokens[i]), cls: residueClass(tokens[i]), cells: cells[i] }))),
  };
}

/**
 * Fallback for compounds without experimental coordinates: the sequence set as a mono
 * letter ribbon wrapping inside the 3:2 frame, letters coloured by residue class, with
 * a caption identifying the structure state.
 */
export function letterRibbonSvg(tokens: string[], variant: Variant, text = LABEL.none): string {
  const caption = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const { fs, cw, lh, x0, y0, rows } = ribbonLayout(tokens);
  const out: string[] = [];
  rows.forEach((row, r) => {
    const rowCells = row.reduce((a, t) => a + t.cells, 0);
    const yMid = y0 + r * lh + lh / 2;
    // The ribbon: a soft band behind each row of letters.
    out.push(`<rect x="${r1(x0 - cw * 0.35)}" y="${r1(yMid - fs * 0.72)}" width="${r1(rowCells * cw + cw * 0.7)}" height="${r1(fs * 1.44)}" rx="${r1(fs * 0.72)}" fill="${RIBBON}"/>`);
    let c = 0;
    for (const t of row) {
      out.push(`<text x="${r1(x0 + c * cw)}" y="${r1(yMid + fs * 0.36)}" fill="${CLASS_INFO[t.cls].fill}">${t.text}</text>`);
      c += t.cells;
    }
  });
  const capFs = variant === 'plate' ? 10 : 12;
  return svgOpen(`backbone v2 · letter ribbon · ${tokens.length} residues · ${variant}`, `Sequence of ${tokens.length} residues set as a letter ribbon; ${caption}`)
    + `<g font-family="'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${r1(fs)}" font-weight="500">${out.join('')}</g>`
    + `<text x="${VIEW_W / 2}" y="${VIEW_H - 12}" text-anchor="middle" font-family="'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${capFs}" fill="${MUTED}">${caption}</text></svg>\n`;
}
