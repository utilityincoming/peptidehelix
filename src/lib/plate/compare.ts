import type { CompoundEntry } from '../compounds';
import type { Derived } from '../compound';
import { alignFamily, type CellKind } from '../align';
import { isoelectricPoint, netChargeAtPH } from '../chem';
import { structureLabel } from '../compound';
import { plateDigits } from '../plate';
import { displayCode } from '../ui/residue-class';
import type { Compound } from '../schema';
import { signed, tintOf, type ChargeChart, type PlateResidue, type PlateWheel, type Tint } from './model';

export type AlignMark = 'solid' | 'dashed' | 'dash' | 'none';

export interface AlignCell {
  glyph: string;
  kind: CellKind;
  /** The one alignment mark. Identity is none. */
  mark: AlignMark;
  tint: Tint | null;
  pin: string;
  position: number | null;
  modeled: boolean;
}

export interface AlignRow {
  slug: string;
  name: string;
  note: string;
  cells: AlignCell[];
}

export interface LinkerSpacer { kind: 'aeea' | 'oeg'; label: string }

export interface LinkerRow {
  name: string;
  position: number;
  spacers: LinkerSpacer[];
}

const MARK: Record<CellKind, AlignMark> = {
  substitution: 'solid',
  insertion: 'dashed',
  gap: 'dash',
  same: 'none',
};

export function lipidLinker(name: string, mods: Compound['modifications']): LinkerRow {
  const lipid = mods.find((m) => m.type === 'lipidation' && m.position != null);
  if (!lipid || lipid.position == null) throw new Error(`${name} has no cited lipid linker`);
  const text = lipid.description;
  let spacers: LinkerSpacer[];
  if (/one AEEA/.test(text)) spacers = [{ kind: 'aeea', label: 'AEEA' }];
  else if (/two\s+8-amino-3,6-dioxaoctanoic/.test(text)) spacers = [{ kind: 'oeg', label: 'OEG' }, { kind: 'oeg', label: 'OEG' }];
  else throw new Error(`${name} linker is neither one AEEA nor two OEG spacers`);
  return { name, position: lipid.position, spacers };
}

export function citeLine(parts: { name: string; plate: number }[], retrieved: string, revised?: string | null): string {
  const date = revised && !retrieved.includes(' ') && revised > retrieved ? revised : retrieved;
  const names = parts.map((p) => `${p.name} (Plate ${plateDigits(p.plate)})`).join(' and ');
  return `${names}. PeptideHelix. Retrieved ${date}.`;
}

export interface ComparedSide {
  entry: CompoundEntry;
  derived: Derived;
  residues: PlateResidue[];
  wheels: PlateWheel[];
  charge: ChargeChart;
  modeled: Set<number>;
}

export function sideProperties(a: ComparedSide, b: ComparedSide) {
  const count = (s: ComparedSide) => String(s.entry.data.modifications.length);
  const z = (s: ComparedSide) => signed(netChargeAtPH(s.derived.tokens, 7.4, s.derived.charge), 2);
  const pI = (s: ComparedSide) => isoelectricPoint(s.derived.tokens, s.derived.charge).toFixed(2);
  const structure = (s: ComparedSide) => structureLabel(s.entry.data.structure);
  const rows: { label: string; a: string; b: string; mono?: boolean; formula?: boolean }[] = [
    { label: 'Class', a: a.entry.data.class, b: b.entry.data.class },
    { label: 'Residues', a: String(a.derived.tokens.length), b: String(b.derived.tokens.length), mono: true },
    { label: 'Average mass', a: `${a.derived.average.toFixed(2)} Da`, b: `${b.derived.average.toFixed(2)} Da`, mono: true },
    { label: 'Monoisotopic mass', a: `${a.derived.monoisotopic.toFixed(4)} Da`, b: `${b.derived.monoisotopic.toFixed(4)} Da`, mono: true },
    { label: 'pI', a: pI(a), b: pI(b), mono: true },
    { label: 'Charge at pH 7.4', a: z(a), b: z(b), mono: true },
    { label: 'Modifications listed', a: count(a), b: count(b), mono: true },
    { label: 'Formula', a: a.derived.formulaString, b: b.derived.formulaString, formula: true },
    { label: 'Structure', a: structure(a), b: structure(b) },
  ];
  return rows;
}

export function alignedRows(reference: ComparedSide, other: ComparedSide, derived: boolean): { rows: AlignRow[]; identity: number } {
  const alignment = alignFamily(
    { slug: reference.entry.id, data: reference.entry.data, sharesNumbering: true },
    [
      { slug: reference.entry.id, data: reference.entry.data, sharesNumbering: true },
      { slug: other.entry.id, data: other.entry.data, sharesNumbering: derived },
    ],
  );
  const sides = new Map([[reference.entry.id, reference], [other.entry.id, other]]);
  const rows = alignment.rows.map((row) => {
    const side = sides.get(row.slug)!;
    const byPos = new Map(side.residues.map((r) => [r.index, r]));
    const cells: AlignCell[] = row.cells.map((cell) => {
      const residue = byPos.get(cell.number ?? -1);
      const modeled = cell.number == null ? true : side.modeled.has(cell.number);
      const glyph = cell.residue ? displayCode(cell.residue) : '–';
      const pinParts = [
        row.name,
        cell.kind === 'substitution' ? 'substitution' : cell.kind === 'insertion' ? 'insertion' : cell.kind === 'gap' ? 'gap' : 'identity',
        cell.number != null ? `position ${cell.number}` : '',
        residue?.pin ?? '',
      ].filter(Boolean);
      return {
        glyph,
        kind: cell.kind,
        mark: MARK[cell.kind],
        tint: cell.residue ? tintOf(cell.residue) : null,
        pin: pinParts.join('. '),
        position: cell.number,
        modeled,
      };
    });
    const note = row.slug === reference.entry.id
      ? `Reference · ${row.method}`
      : `${Math.round(row.identity * 100)}% identity · ${row.method}`;
    return { slug: row.slug, name: row.name, note, cells };
  });
  return { rows, identity: Math.round(alignment.rows[1].identity * 100) };
}

/** Metadata fields stay distinct. `meta` is the one canonical sentence. */
export function comparisonCopy(aName: string, bName: string) {
  const meta = `${bName} and ${aName} side by side: aligned sequences, formulas, masses and structure sources, with the cited reason for the comparison.`;
  const og = 'Plates 016 · 017. Retatrutide and tirzepatide aligned, with both lipid linkers and structures 8YW3 and 7FIM.';
  const twitter = 'Tirzepatide (plate 017) is the reference row. Retatrutide (plate 016) is placed by a pairwise alignment on this comparison plate.';
  const ld = 'Comparison plate of retatrutide and tirzepatide: properties, modifications and deposited Cα traces.';
  const fields = { meta, og, twitter, ld };
  if (new Set(Object.values(fields)).size !== 4) throw new Error('comparison metadata descriptions are not distinct');
  if (og.includes(meta) || twitter.includes(meta) || ld.includes(meta)) throw new Error('canonical sentence repeated');
  return fields;
}
