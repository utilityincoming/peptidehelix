import type { Derived } from '../compound';
import { isoelectricPoint, netChargeAtPH, pIText, type ChargeOptions } from '../chem';
import { helicalWheelLayout } from '../chem/wheel';
import { RESIDUES } from '../chem/residues';
import { displayCode, residueClass } from '../ui/residue-class';
import type { Compound } from '../schema';

export const LEGEND =
  'H hydrophobic, P polar uncharged, − acidic, + basic, S structural, * non-standard, ◆ modified position. Dashed underline: not in the PDB.';

const CLASS_LABEL = {
  hydrophobic: 'hydrophobic',
  polar: 'polar uncharged',
  acidic: 'acidic',
  basic: 'basic',
  special: 'structural',
  nonstandard: 'non-standard',
} as const;

export type Tint = 'hydrophobic' | 'polar' | 'acidic' | 'basic' | 'structural' | 'nonstandard';

export interface PlateResidue {
  index: number;
  glyph: string;
  tint: Tint;
  nonstandard: boolean;
  modified: boolean;
  aria: string;
  pin: string;
  note: string | null;
}

export interface WheelPoint {
  cx: number;
  cy: number;
  lx: number;
  ly: number;
  n: number;
  glyph: string;
  tint: Tint;
  oxide: boolean;
  ring: number;
  /** Distance from the wheel centre to the residue circle. */
  radius: number;
  pin: string;
  modeled: boolean;
}

export interface WheelContinuation {
  legend: string;
  /** Short label drawn on the arc. */
  label: string;
  arc: string;
  lx: number;
  ly: number;
}

export interface PlateWheel {
  label: string;
  points: WheelPoint[];
  /** One polyline per ring, each kept on the radius it starts on. */
  polylines: string[];
  continuations: WheelContinuation[];
  view: { x: number; y: number; w: number; h: number };
}

export interface ChargeTick { y: number; label: string; zero: boolean }

export interface ChargeChart {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  path: string;
  zeroY: number;
  /** Null when the curve never crosses zero. */
  pI: { x: number; y: number; label: string } | null;
  xTicks: { x: number; label: string }[];
  yTicks: ChargeTick[];
  caption: string;
  rows: { pH: string; charge: string }[];
}

/** Signed decimal with a typographic minus. Zero has no sign. */
export function signed(q: number, digits: number): string {
  if (q === 0) return (0).toFixed(digits);
  const body = Math.abs(q).toFixed(digits);
  return `${q < 0 ? '−' : '+'}${body}`;
}

/** Registry accession with the registry name removed. */
export function bareAccession(propertyID: string, id: string): string {
  if (propertyID === 'ChEMBL') {
    const m = id.match(/CHEMBL\d+/i);
    if (!m) throw new Error(`ChEMBL accession not found in "${id}"`);
    return m[0].toUpperCase();
  }
  if (propertyID === 'PubChem') {
    const m = id.match(/\d{3,}/);
    if (!m) throw new Error(`PubChem accession not found in "${id}"`);
    return m[0];
  }
  if (propertyID === 'PDB') {
    const m = id.match(/[0-9][A-Za-z0-9]{3}/);
    if (!m) throw new Error(`PDB accession not found in "${id}"`);
    return m[0].toUpperCase();
  }
  throw new Error(`unknown registry ${propertyID}`);
}

export function registryIdentifiers(c: Compound) {
  const take = (pred: (r: Compound['references'][number]) => boolean, propertyID: string) => {
    const hit = c.references.find(pred);
    if (!hit) throw new Error(`${c.name} is missing a ${propertyID} reference`);
    return { '@type': 'PropertyValue' as const, propertyID, value: bareAccession(propertyID, hit.id), url: hit.url };
  };
  return [
    take((r) => /CHEMBL\d+/i.test(r.id), 'ChEMBL'),
    take((r) => r.source === 'pubchem', 'PubChem'),
    take((r) => r.source === 'pdb', 'PDB'),
  ];
}

export function referenceLabel(source: string, id: string): string {
  if (source === 'doi') return `DOI ${id}`;
  if (source === 'pubchem') return `PubChem ${id}`;
  if (source === 'pdb') return `PDB ${id}`;
  if (source === 'fda-label') return id;
  return id;
}

function spokenName(token: string): string {
  if (token === '[Aib]') return '2-aminoisobutyric acid';
  if (token === '[aMeL]') return 'α-methyl-leucine';
  return RESIDUES[token].name.toLowerCase();
}

export function tintOf(token: string): Tint {
  const cls = residueClass(token);
  return cls === 'special' ? 'structural' : cls;
}

const CHARGE_PH = [1, 2, 3, 4, 5, 6, 7, 7.4, 8, 9, 10, 11, 12, 13];
const PER_RING = 18;
const CIRCLE_R = 13;
/** Circle edge to the index-label anchor, including half the label's height. */
const LABEL_OUT = 25;
const RING_R0 = 86;
const RING_STEP = 56;
/** Index labels sit on one radius so both wheels in a pair share a scale. */
const INDEX_R = 168;

export function buildChargeChart(tokens: string[], charge: ChargeOptions): ChargeChart {
  const W = 640;
  const H = 280;
  const left = 52;
  const right = 16;
  const top = 16;
  const bottom = 40;
  const samples = Array.from({ length: 141 }, (_, i) => i / 10);
  const qs = samples.map((pH) => netChargeAtPH(tokens, pH, charge));
  const qHi = Math.ceil(Math.max(...qs));
  const qLo = Math.floor(Math.min(...qs));
  const qTop = qHi + 0.35;
  const qBot = qLo - 0.35;
  const x = (pH: number) => left + (pH / 14) * (W - left - right);
  const y = (q: number) => top + ((qTop - q) / (qTop - qBot)) * (H - top - bottom);
  const path = samples.map((pH, i) => `${i ? 'L' : 'M'}${x(pH).toFixed(1)},${y(qs[i]).toFixed(1)}`).join('');
  const pI = isoelectricPoint(tokens, charge);
  const z0 = netChargeAtPH(tokens, 0, charge);
  const z14 = netChargeAtPH(tokens, 14, charge);
  const yTicks: ChargeTick[] = [];
  for (let q = qLo; q <= qHi; q += 1) yTicks.push({ y: +y(q).toFixed(1), label: signed(q, 0), zero: q === 0 });
  return {
    width: W,
    height: H,
    left,
    right: W - right,
    top,
    bottom: H - bottom,
    path,
    zeroY: +y(0).toFixed(1),
    pI: pI === null ? null : { x: +x(pI).toFixed(1), y: top + 12, label: `pI ${pIText(pI)}` },
    xTicks: [0, 2, 4, 6, 8, 10, 12, 14].map((pH) => ({ x: +x(pH).toFixed(1), label: String(pH) })),
    yTicks,
    caption: `Net charge falls from ${signed(z0, 1)} at pH 0 to ${signed(z14, 1)} at pH 14, ${pI === null ? 'without crossing zero' : `crossing zero at pH ${pIText(pI)}`}. Henderson–Hasselbalch estimate using the Bjellqvist (Expasy) pKa set.`,
    rows: CHARGE_PH.map((pH) => ({
      pH: String(pH),
      charge: signed(netChargeAtPH(tokens, pH, charge), 2),
    })),
  };
}

function polar(radius: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * radius, -Math.cos(a) * radius];
}

function ringArc(radius: number, startDeg: number, endDeg: number): string {
  const delta = (endDeg - startDeg + 360) % 360;
  const [sx, sy] = polar(radius, startDeg);
  const [ex, ey] = polar(radius, endDeg);
  const large = delta > 180 ? 1 : 0;
  return `M${sx.toFixed(1)} ${sy.toFixed(1)} A${radius} ${radius} 0 ${large} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

function gapMid(angles: number[]): number {
  const sorted = [...angles].sort((a, b) => a - b);
  let best = -1;
  let mid = 0;
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const nxt = i === sorted.length - 1 ? sorted[0] + 360 : sorted[i + 1];
    const gap = nxt - cur;
    if (gap > best) {
      best = gap;
      mid = (cur + gap / 2) % 360;
    }
  }
  return mid;
}

/**
 * One helical-wheel segment. Past 18 residues the register continues on a
 * further concentric ring (larger radius) instead of reusing the first ring's slots.
 * Each ring's polyline stays on that ring.
 */
export function layoutWheel(
  tokens: string[],
  numbers: number[],
  modified: Set<number>,
  pins: Map<number, string>,
  modeled: Set<number> | null,
): PlateWheel {
  const label = `Residues ${numbers[0]}–${numbers[numbers.length - 1]}`;
  const points: WheelPoint[] = helicalWheelLayout(tokens, 1).map((p) => {
    const ring = Math.floor(p.index / PER_RING);
    const radius = RING_R0 + ring * RING_STEP;
    const n = numbers[p.index];
    const tint = tintOf(p.residue);
    const labelR = INDEX_R;
    const isModeled = modeled ? modeled.has(n) : true;
    return {
      cx: +(p.x * radius).toFixed(1),
      cy: +(p.y * radius).toFixed(1),
      lx: +(p.x * labelR).toFixed(1),
      ly: +(p.y * labelR).toFixed(1),
      n,
      glyph: displayCode(p.residue),
      tint,
      oxide: tint === 'nonstandard' || modified.has(n),
      ring,
      radius,
      pin: pins.get(n) ?? '',
      modeled: isModeled,
    };
  });

  const ringIds = [...new Set(points.map((p) => p.ring))];
  const polylines = ringIds
    .map((ring) => points.filter((p) => p.ring === ring).map((p) => `${p.cx},${p.cy}`).join(' '))
    .filter((line) => line.includes(' '));

  const continuations: WheelContinuation[] = ringIds.filter((ring) => ring > 0).map((ring) => {
    const ringPoints = points.filter((p) => p.ring === ring);
    const first = points.findIndex((p) => p.ring === ring);
    const angles = ringPoints.map((_, i) => ((first + i) * 100) % 360);
    const start = angles[0];
    const end = angles[angles.length - 1];
    const radius = ringPoints[0].radius + CIRCLE_R + 4;
    const sweep = (end - start + 360) % 360;
    const mid = gapMid(angles);
    const [lx, ly] = polar(ringPoints[0].radius + LABEL_OUT + 18, mid);
    const turn = ring + 1;
    return {
      legend: turn === 2 ? 'outer ring, second turn' : `outer ring, turn ${turn}`,
      label: turn === 2 ? 'second turn' : `turn ${turn}`,
      arc: sweep === 0 ? '' : ringArc(radius, start, end),
      lx: +lx.toFixed(1),
      ly: +ly.toFixed(1),
    };
  });

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const cover = (x: number, y: number, px: number, py: number) => {
    minX = Math.min(minX, x - px);
    maxX = Math.max(maxX, x + px);
    minY = Math.min(minY, y - py);
    maxY = Math.max(maxY, y + py);
  };
  for (const p of points) {
    cover(p.cx, p.cy, CIRCLE_R + 2, CIRCLE_R + 2);
    cover(p.lx, p.ly, 16, 10);
  }
  for (const c of continuations) cover(c.lx, c.ly, 42, 12);
  return {
    label,
    points,
    polylines,
    continuations,
    view: { x: -180, y: -180, w: 360, h: 360 },
  };
}

export function buildResidues(
  c: Pick<Compound, 'modifications'>,
  d: Derived,
  modeled?: Set<number>,
  pdbId?: string,
): PlateResidue[] {
  const notes = new Map<number, string>();
  for (const m of c.modifications) {
    if (m.position != null) notes.set(m.position, m.description);
  }
  return d.tokens.map((token, i) => {
    const index = d.numbers[i];
    const tint = tintOf(token);
    const nonstandard = tint === 'nonstandard';
    const note = notes.get(index) ?? null;
    const isModified = note != null;
    const cls = CLASS_LABEL[residueClass(token)];
    const name = spokenName(token);
    const aria = [`position ${index}`, name, cls, isModified ? 'modified' : ''].filter(Boolean).join(', ');
    let pin = [`Position ${index}, ${name}, ${cls}${isModified ? ', modified' : ''}.`, note ?? ''].filter(Boolean).join(' ');
    if (modeled && pdbId && !modeled.has(index)) pin = `${pin} not in ${pdbId}`;
    return { index, glyph: displayCode(token), tint, nonstandard, modified: isModified, aria, pin, note };
  });
}

/**
 * A chain longer than one ring is drawn as two wheels: the first `cut` residues,
 * then the remainder. A remainder longer than `cut` continues on a concentric ring
 * inside that second wheel instead of being split again.
 */
export function segmentWheels(
  tokens: string[],
  numbers: number[],
  modified: Set<number>,
  pins: Map<number, string>,
  modeled: Set<number> | null,
  cut = 18,
): PlateWheel[] {
  if (tokens.length <= cut) return [layoutWheel(tokens, numbers, modified, pins, modeled)];
  return [
    layoutWheel(tokens.slice(0, cut), numbers.slice(0, cut), modified, pins, modeled),
    layoutWheel(tokens.slice(cut), numbers.slice(cut), modified, pins, modeled),
  ];
}
