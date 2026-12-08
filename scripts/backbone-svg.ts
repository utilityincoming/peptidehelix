/**
 * Build-time, deterministic (no headless browser) generator of small backbone
 * thumbnails into public/backbones/<slug>.svg.
 *
 *  - Compound with a PDB structure: read the Cα trace from public/structures,
 *    project to 2D with PCA (largest-variance plane), smooth into a Catmull-Rom
 *    path, draw a ribbon-weight stroke in the accent colour with residue dots
 *    coloured by class.
 *  - No structure, helix relevant: a compact helical wheel.
 *  - No structure otherwise: a sequence bead-strip.
 *
 * No text or labels inside the SVG. Fails the build if a compound that declares
 * a PDB structure yields no Cα trace.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { tokenize } from '../src/lib/chem/parse';
import { helicalWheelLayout } from '../src/lib/chem/wheel';
import { residueClass, CLASS_INFO, type ResidueClass } from '../src/lib/ui/residue-class';

const ACCENT = '#0b6e69';
const RULE = '#cfd6cf';
const OUT = join(process.cwd(), 'public/backbones');
const STRUCT = join(process.cwd(), 'public/structures');
const COMPOUNDS = join(process.cwd(), 'src/content/compounds');

const THREE_TO_ONE: Record<string, string> = {
  ALA: 'A', ARG: 'R', ASN: 'N', ASP: 'D', CYS: 'C', GLN: 'Q', GLU: 'E', GLY: 'G', HIS: 'H',
  ILE: 'I', LEU: 'L', LYS: 'K', MET: 'M', PHE: 'F', PRO: 'P', SER: 'S', THR: 'T', TRP: 'W', TYR: 'Y', VAL: 'V',
};
const classOfResName = (res: string): ResidueClass => {
  const one = THREE_TO_ONE[res];
  return one ? residueClass(one) : 'nonstandard';
};

type Vec3 = [number, number, number];

/** Cα coordinates and residue classes from a PDB chain (altLoc blank/A only). */
function readCalpha(file: string, chain: string): { pts: Vec3[]; classes: ResidueClass[] } {
  const pts: Vec3[] = [];
  const classes: ResidueClass[] = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.startsWith('ATOM') && !line.startsWith('HETATM')) continue;
    if (line.slice(12, 16).trim() !== 'CA') continue;
    const alt = line[16];
    if (alt !== ' ' && alt !== 'A') continue;
    if (line[21] !== chain) continue;
    const x = parseFloat(line.slice(30, 38)), y = parseFloat(line.slice(38, 46)), z = parseFloat(line.slice(46, 54));
    if (![x, y, z].every(Number.isFinite)) continue;
    pts.push([x, y, z]);
    classes.push(classOfResName(line.slice(17, 20).trim()));
  }
  return { pts, classes };
}

/** Symmetric 3×3 eigen-decomposition by cyclic Jacobi rotation (deterministic). */
function jacobiEigen(a: number[][]): { values: number[]; vectors: number[][] } {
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
        for (let i = 0; i < 3; i++) {
          const mip = m[i][p], miq = m[i][q];
          m[i][p] = c * mip - s * miq; m[i][q] = s * mip + c * miq;
        }
        for (let i = 0; i < 3; i++) {
          const mpi = m[p][i], mqi = m[q][i];
          m[p][i] = c * mpi - s * mqi; m[q][i] = s * mpi + c * mqi;
        }
        for (let i = 0; i < 3; i++) {
          const vip = v[i][p], viq = v[i][q];
          v[i][p] = c * vip - s * viq; v[i][q] = s * vip + c * viq;
        }
      }
    }
  }
  return { values: [m[0][0], m[1][1], m[2][2]], vectors: [0, 1, 2].map((j) => [v[0][j], v[1][j], v[2][j]]) };
}

/** Project points onto the plane of the two largest-variance PCA axes. */
function pca2d(pts: Vec3[]): Array<[number, number]> {
  const n = pts.length;
  const mean: Vec3 = [0, 0, 0];
  for (const p of pts) for (let i = 0; i < 3; i++) mean[i] += p[i] / n;
  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) {
    const d = [p[0] - mean[0], p[1] - mean[1], p[2] - mean[2]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] += (d[i] * d[j]) / n;
  }
  const { values, vectors } = jacobiEigen(cov);
  const order = [0, 1, 2].sort((a, b) => values[b] - values[a]);
  const [e1, e2] = [vectors[order[0]], vectors[order[1]]];
  // Sign convention for determinism: first point gets non-negative coordinates where possible.
  const proj = pts.map((p): [number, number] => {
    const d = [p[0] - mean[0], p[1] - mean[1], p[2] - mean[2]];
    return [d[0] * e1[0] + d[1] * e1[1] + d[2] * e1[2], d[0] * e2[0] + d[1] * e2[1] + d[2] * e2[2]];
  });
  const flipX = proj[0][0] < 0 ? -1 : 1, flipY = proj[0][1] < 0 ? -1 : 1;
  return proj.map(([x, y]) => [x * flipX, y * flipY]);
}

/** Fit 2D points into a [pad, size-pad] box, preserving aspect ratio. */
function fit(points: Array<[number, number]>, size: number, pad: number): Array<[number, number]> {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const scale = (size - 2 * pad) / span;
  const ox = (size - (maxX - minX) * scale) / 2, oy = (size - (maxY - minY) * scale) / 2;
  return points.map(([x, y]) => [ox + (x - minX) * scale, oy + (y - minY) * scale]);
}

/** Catmull-Rom spline through points as an SVG path (cubic Béziers). */
function catmullRom(pts: Array<[number, number]>): string {
  if (pts.length < 2) return '';
  const d: string[] = [`M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? pts[i + 1];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d.push(`C ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`);
  }
  return d.join(' ');
}

const svgWrap = (body: string, size = 120) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="presentation" aria-hidden="true" preserveAspectRatio="xMidYMid meet">${body}</svg>\n`;

function dot(x: number, y: number, cls: ResidueClass, r: number): string {
  return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r}" fill="${CLASS_INFO[cls].fill}"/>`;
}

function backboneSvg(pts: Vec3[], classes: ResidueClass[]): string {
  const fitted = fit(pca2d(pts), 120, 12);
  const path = catmullRom(fitted);
  const dots = fitted.map(([x, y], i) => dot(x, y, classes[i], 2.1)).join('');
  return svgWrap(`<path d="${path}" fill="none" stroke="${ACCENT}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>${dots}`);
}

function wheelSvg(tokens: string[]): string {
  const layout = helicalWheelLayout(tokens, 44);
  const fitted = fit(layout.map((p) => [p.x, p.y] as [number, number]), 120, 14);
  const ring = `<circle cx="60" cy="60" r="46" fill="none" stroke="${RULE}" stroke-width="1.5"/>`;
  const spokes = fitted.map(([x, y]) => `<line x1="60" y1="60" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" stroke="${RULE}" stroke-width="1"/>`).join('');
  const dots = fitted.map(([x, y], i) => dot(x, y, residueClass(tokens[i]), 3)).join('');
  return svgWrap(`${ring}${spokes}${dots}`);
}

function beadStripSvg(tokens: string[]): string {
  const perRow = Math.ceil(Math.sqrt(tokens.length * 1.6)) || 1;
  const gap = Math.min(14, 108 / perRow);
  const r = Math.max(2, Math.min(4.5, gap / 3));
  const rows = Math.ceil(tokens.length / perRow);
  const ox = (120 - (perRow - 1) * gap) / 2, oy = (120 - (rows - 1) * gap) / 2;
  const dots = tokens.map((t, i) => {
    const x = ox + (i % perRow) * gap, y = oy + Math.floor(i / perRow) * gap;
    return dot(x, y, residueClass(t), r);
  }).join('');
  return svgWrap(dots);
}

function main() {
  mkdirSync(OUT, { recursive: true });
  let structured = 0, wheels = 0, strips = 0;
  for (const f of readdirSync(COMPOUNDS).filter((n) => n.endsWith('.yaml'))) {
    const slug = f.replace(/\.yaml$/, '');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = parse(readFileSync(join(COMPOUNDS, f), 'utf8')) as any;
    const tokens = tokenize(d.sequence);
    let svg: string;
    if (d.structure?.source === 'pdb') {
      const file = join(STRUCT, `${String(d.structure.id).toLowerCase()}${d.structure.chain ? '-' + d.structure.chain : ''}.pdb`);
      const { pts, classes } = readCalpha(file, d.structure.chain ?? '');
      if (pts.length < 2) throw new Error(`${slug}: structure ${d.structure.id} chain ${d.structure.chain} yielded ${pts.length} Cα atoms; cannot build a backbone SVG`);
      svg = backboneSvg(pts, classes);
      structured++;
    } else if (d.helix?.relevant) {
      svg = wheelSvg(tokens);
      wheels++;
    } else {
      svg = beadStripSvg(tokens);
      strips++;
    }
    writeFileSync(join(OUT, `${slug}.svg`), svg);
  }
  console.log(`backbones → ${structured} projections, ${wheels} wheels, ${strips} bead-strips`);
}

main();
