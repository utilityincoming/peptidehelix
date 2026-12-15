import type { Derived } from '../compound';
import { isoelectricPoint, netChargeAtPH, type ChargeOptions } from '../chem';
import { helicalWheelLayout } from '../chem/wheel';
import { RESIDUES } from '../chem/residues';
import { displayCode, residueClass } from '../ui/residue-class';
import type { Compound } from '../schema';

/** Page copy that is not a field on the compound record. Chemistry is computed. */
export const META_DESCRIPTION =
  'Retatrutide: sequence, structure from PDB 8YW3, computed properties and cited modifications of the investigational triple GIP/GLP-1/glucagon agonist LY3437943.';

export const LEGEND =
  'H hydrophobic, P polar uncharged, − acidic, + basic, S structural, * non-standard, ◆ modified position.';

export const GLOSSARY =
  'Aib (2-aminoisobutyric acid), aMeL (α-methyl-leucine), γ-Glu (γ-glutamyl linker), AEEA (8-amino-3,6-dioxaoctanoic acid spacer).';

export const WHEEL_NOTE =
  'The full 39-residue wheel is split because it exceeds the readable 36-residue limit.';

const LEDE_HEAD = [
  'Retatrutide is an investigational 39-residue peptide amide built on a GIP backbone and engineered as a triple agonist at the GIP, GLP-1 and glucagon receptors.',
  'Its design pairs two helix-stabilising Aib substitutions and an α-methyl-leucine at position 13 with a C20 fatty diacid on Lys17, carried on a γ-Glu/AEEA linker — the lipidation that extends its plasma residence to about six days in a phase 1b study.',
];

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
}

export interface ChargeChart {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  path: string;
  zeroY: number;
  pI: { x: number; y: number; label: string };
  xTicks: { x: number; label: string }[];
  yTicks: { y: number; label: string }[];
  caption: string;
  rows: { pH: string; charge: string }[];
}

export interface PlateModel {
  lede: string[];
  properties: { label: string; value: string; formula?: boolean }[];
  residues: PlateResidue[];
  wheels: { label: string; points: WheelPoint[] }[];
  wheelNote: string;
  charge: ChargeChart;
  legend: string;
  glossary: string;
}

/** Signed decimal with a typographic minus, for every charge rendered on the plate. */
export function signed(q: number, digits: number): string {
  const body = Math.abs(q).toFixed(digits);
  return `${q < 0 ? '−' : '+'}${body}`;
}

function spokenName(token: string): string {
  if (token === '[Aib]') return '2-aminoisobutyric acid';
  if (token === '[aMeL]') return 'α-methyl-leucine';
  return RESIDUES[token].name.toLowerCase();
}

function tintOf(token: string): Tint {
  const cls = residueClass(token);
  return cls === 'special' ? 'structural' : cls;
}

const CHARGE_PH = [1, 2, 3, 4, 5, 6, 7, 7.4, 8, 9, 10, 11, 12, 13];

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
  const yTicks = [];
  for (let q = qLo; q <= qHi; q += 1) yTicks.push({ y: +y(q).toFixed(1), label: signed(q, 0) });
  return {
    width: W,
    height: H,
    left,
    right: W - right,
    top,
    bottom: H - bottom,
    path,
    zeroY: +y(0).toFixed(1),
    pI: { x: +x(pI).toFixed(1), y: top + 12, label: `pI ${pI.toFixed(2)}` },
    xTicks: [0, 2, 4, 6, 8, 10, 12, 14].map((pH) => ({ x: +x(pH).toFixed(1), label: String(pH) })),
    yTicks,
    caption: `Net charge falls from ${signed(z0, 1)} at pH 0 to ${signed(z14, 1)} at pH 14, crossing zero at pH ${pI.toFixed(2)}. Henderson–Hasselbalch estimate using the Bjellqvist (Expasy) pKa set.`,
    rows: CHARGE_PH.map((pH) => ({
      pH: String(pH),
      charge: signed(netChargeAtPH(tokens, pH, charge), 2),
    })),
  };
}

function wheel(tokens: string[], numbers: number[], modified: Set<number>): WheelPoint[] {
  return helicalWheelLayout(tokens, 1).map((p) => {
    const ring = Math.floor(p.index / 18);
    const radius = 108 - ring * 46;
    const cx = 160 + p.x * radius;
    const cy = 160 + p.y * radius;
    const outward = ring === 0 ? 1 : -1;
    const n = numbers[p.index];
    const tint = tintOf(p.residue);
    return {
      cx: +cx.toFixed(1),
      cy: +cy.toFixed(1),
      lx: +(160 + p.x * (radius + outward * 16)).toFixed(1),
      ly: +(160 + p.y * (radius + outward * 16)).toFixed(1),
      n,
      glyph: displayCode(p.residue),
      tint,
      oxide: tint === 'nonstandard' || modified.has(n),
    };
  });
}

/** One view model for the plate. Every mass, charge and class is computed from the record. */
export function buildRetatrutidePlate(c: Pick<Compound, 'sequence' | 'modifications'>, d: Derived): PlateModel {
  const modified = new Map<number, string>();
  for (const m of c.modifications) {
    if (m.position != null) modified.set(m.position, m.description);
  }
  const residues: PlateResidue[] = d.tokens.map((token, i) => {
    const index = d.numbers[i];
    const tint = tintOf(token);
    const nonstandard = tint === 'nonstandard';
    const note = modified.get(index) ?? null;
    const isModified = note != null;
    const cls = CLASS_LABEL[residueClass(token)];
    const name = spokenName(token);
    const aria = [`position ${index}`, name, cls, isModified ? 'modified' : ''].filter(Boolean).join(', ');
    const pin = [`Position ${index}, ${name}, ${cls}${isModified ? ', modified' : ''}.`, note ?? ''].filter(Boolean).join(' ');
    return { index, glyph: displayCode(token), tint, nonstandard, modified: isModified, aria, pin, note };
  });
  const pI = isoelectricPoint(d.tokens, d.charge);
  const z74 = netChargeAtPH(d.tokens, 7.4, d.charge);
  const cut = 18;
  return {
    lede: [...LEDE_HEAD, `Its molecular formula is ${d.formulaString}.`],
    properties: [
      { label: 'Residues', value: String(d.tokens.length) },
      { label: 'Average mass', value: `${d.average.toFixed(2)} Da` },
      { label: 'Monoisotopic mass', value: `${d.monoisotopic.toFixed(4)} Da` },
      { label: 'pI', value: pI.toFixed(2) },
      { label: 'Net charge at pH 7.4', value: signed(z74, 2) },
      { label: 'Formula', value: d.formulaString, formula: true },
    ],
    residues,
    wheels: [
      { label: `Residues ${d.numbers[0]}–${d.numbers[cut - 1]}`, points: wheel(d.tokens.slice(0, cut), d.numbers.slice(0, cut), new Set(modified.keys())) },
      { label: `Residues ${d.numbers[cut]}–${d.numbers[d.numbers.length - 1]}`, points: wheel(d.tokens.slice(cut), d.numbers.slice(cut), new Set(modified.keys())) },
    ],
    wheelNote: WHEEL_NOTE,
    charge: buildChargeChart(d.tokens, d.charge),
    legend: LEGEND,
    glossary: GLOSSARY,
  };
}

export function referenceLabel(source: string, id: string): string {
  if (source === 'doi') return `DOI ${id}`;
  if (source === 'pubchem') return `PubChem ${id}`;
  if (source === 'pdb') return `PDB ${id}`;
  return id;
}
