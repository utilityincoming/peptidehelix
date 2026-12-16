import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { derive } from '../../src/lib/compound';
import type { CompoundEntry } from '../../src/lib/compounds';
import { alignedRows, citeLine, comparisonCopy, lipidLinker, sideProperties } from '../../src/lib/plate/compare';
import { buildChargeChart, buildResidues, registryIdentifiers, segmentWheels } from '../../src/lib/plate/model';
import { projectCa, retrievalDate } from '../../src/lib/plate/trace';
import type { Compound } from '../../src/lib/schema';

function entry(slug: string): CompoundEntry {
  const data = parse(readFileSync(`src/content/compounds/${slug}.yaml`, 'utf8')) as Compound;
  data.numbering = { start: 1 };
  return { id: slug, data } as CompoundEntry;
}

function side(slug: string) {
  const item = entry(slug);
  const derived = derive(item.data);
  const structure = item.data.structure;
  if (structure.source !== 'pdb' || !structure.chain) throw new Error(slug);
  const text = readFileSync(`public/structures/${structure.id.toLowerCase()}-${structure.chain}.pdb`, 'utf8');
  const modeled = new Set(projectCa(text).map((p) => p.resi));
  const residues = buildResidues(item.data, derived, modeled, structure.id);
  const modified = new Set(residues.filter((r) => r.modified).map((r) => r.index));
  const pins = new Map(residues.map((r) => [r.index, r.pin]));
  return {
    entry: item,
    derived,
    residues,
    wheels: segmentWheels(derived.tokens, derived.numbers, modified, pins, modeled),
    charge: buildChargeChart(derived.tokens, derived.charge),
    modeled,
    retrieved: retrievalDate(text),
  };
}

const tirz = side('tirzepatide');
const reta = side('retatrutide');

describe('retatrutide vs tirzepatide', () => {
  it('shows the computed properties with tirzepatide as the reference column', () => {
    const rows = Object.fromEntries(sideProperties(tirz, reta).map((row) => [row.label, [row.a, row.b]]));
    expect(rows['Average mass']).toEqual(['4813.45 Da', '4731.35 Da']);
    expect(rows['Monoisotopic mass']).toEqual(['4810.5249 Da', '4728.4718 Da']);
    expect(rows.pI).toEqual(['4.50', '4.25']);
    expect(rows['Charge at pH 7.4']).toEqual(['−1.45', '−2.45']);
    expect(rows.Formula).toEqual(['C225H348N48O68', 'C221H342N46O68']);
    expect(rows.Structure).toEqual(['Experimental (PDB 7FIM)', 'Experimental (PDB 8YW3)']);
  });

  it('aligns 39 columns and marks each substitution once', () => {
    const { rows, identity } = alignedRows(tirz, reta, false);
    expect(identity).toBe(77);
    expect(rows[0].name).toBe('Tirzepatide');
    expect(rows[0].note).toMatch(/^Reference · /);
    expect(rows[1].note).toBe('77% identity · pairwise');
    expect(rows[0].cells).toHaveLength(39);
    expect(rows[1].cells).toHaveLength(39);
    const subs = rows[1].cells.filter((cell) => cell.kind === 'substitution');
    expect(subs.length).toBeGreaterThan(0);
    expect(subs.every((cell) => cell.mark === 'solid')).toBe(true);
    expect(rows[1].cells.filter((cell) => cell.mark === 'solid')).toHaveLength(subs.length);
    expect(rows[1].cells.filter((cell) => cell.kind === 'same').every((cell) => cell.mark === 'none')).toBe(true);
  });

  it('keeps the two lipid spacers distinct', () => {
    const left = lipidLinker('Retatrutide', reta.entry.data.modifications);
    const right = lipidLinker('Tirzepatide', tirz.entry.data.modifications);
    expect(left).toMatchObject({ position: 17, spacers: [{ kind: 'aeea', label: 'AEEA' }] });
    expect(right).toMatchObject({
      position: 20,
      spacers: [{ kind: 'oeg', label: 'OEG' }, { kind: 'oeg', label: 'OEG' }],
    });
    expect(tirz.entry.data.modifications.find((m) => m.position === 20)?.description).toMatch(/two\s+8-amino-3,6-dioxaoctanoic/);
    expect(tirz.entry.data.modifications.find((m) => m.position === 20)?.description).not.toMatch(/one AEEA/);
  });

  it('names bare accessions and a citation that carries both plates', () => {
    const ids = registryIdentifiers(reta.entry.data);
    expect(ids.map((id) => [id.propertyID, id.value])).toEqual([
      ['ChEMBL', 'CHEMBL5095485'],
      ['PubChem', '171390338'],
      ['PDB', '8YW3'],
    ]);
    expect(registryIdentifiers(tirz.entry.data).map((id) => id.value)).toEqual(['CHEMBL4297839', '166567236', '7FIM']);
    expect(tirz.retrieved).toBe(reta.retrieved);
    const line = citeLine(
      [{ name: 'Retatrutide', plate: 16 }, { name: 'Tirzepatide', plate: 17 }],
      tirz.retrieved!,
    );
    expect(line).toBe(`Retatrutide (Plate 016) and Tirzepatide (Plate 017). PeptideHelix. Retrieved ${tirz.retrieved}.`);
    const copy = comparisonCopy('Tirzepatide', 'Retatrutide');
    expect(copy.meta).toContain('Retatrutide and Tirzepatide side by side');
    expect(copy.og).not.toContain(copy.meta);
    expect(new Set(Object.values(copy)).size).toBe(4);
  });

  it('says which tirzepatide residues are missing from 7FIM', () => {
    expect(tirz.residues[0].pin).not.toContain('not in 7FIM');
    expect(tirz.residues[29].pin).toContain('not in 7FIM');
    const second = tirz.wheels[1];
    expect(second.continuations.map((c) => c.legend)).toEqual(['outer ring, second turn']);
  });
});
