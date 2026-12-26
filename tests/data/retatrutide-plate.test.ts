import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { derive } from '../../src/lib/compound';
import { isoelectricPoint, netChargeAtPH } from '../../src/lib/chem';
import { WHEEL_NOTE } from '../../src/lib/plate/retatrutide';
import { bareAccession, buildChargeChart, buildResidues, LEGEND, segmentWheels, signed } from '../../src/lib/plate/model';
import { projectCa, retrievalDate } from '../../src/lib/plate/trace';
import type { Compound } from '../../src/lib/schema';

const record = parse(readFileSync('src/content/compounds/retatrutide.yaml', 'utf8')) as Compound;
record.numbering = { start: 1 };
const derived = derive(record);
/** The view model ComparisonPlate builds for this record. */
function build(modeled?: Set<number>) {
  const residues = buildResidues(record, derived, modeled, '8YW3');
  const modified = new Set(residues.filter((r) => r.modified).map((r) => r.index));
  const pins = new Map(residues.map((r) => [r.index, r.pin]));
  return {
    residues,
    wheels: segmentWheels(derived.tokens, derived.numbers, modified, pins, modeled ?? null),
    charge: buildChargeChart(derived.tokens, derived.charge),
  };
}
const plate = build();

describe('retatrutide plate', () => {
  it('computes the published properties from the sequence and modifications', () => {
    expect(derived.tokens).toHaveLength(39);
    expect(derived.average.toFixed(2)).toBe('4731.35');
    expect(derived.monoisotopic.toFixed(4)).toBe('4728.4718');
    expect(derived.formulaString).toBe('C221H342N46O68');
    expect(isoelectricPoint(derived.tokens, derived.charge)?.toFixed(2)).toBe('4.25');
    expect(signed(netChargeAtPH(derived.tokens, 7.4, derived.charge), 2)).toBe('−2.45');
  });

  it('keeps the charge table and the pI caption on the same Henderson–Hasselbalch curve', () => {
    expect(plate.charge.rows.map((row) => `${row.pH} ${row.charge}`)).toEqual([
      '1 +2.00', '2 +1.98', '3 +1.77', '4 +0.53', '5 −1.36', '6 −1.95', '7 −2.24',
      '7.4 −2.45', '8 −2.80', '9 −3.33', '10 −5.00', '11 −6.64', '12 −6.96', '13 −7.00',
    ]);
    expect(plate.charge.yTicks.map((tick) => tick.label)).toEqual(expect.arrayContaining(['0', '+1', '+2']));
    expect(plate.charge.yTicks.map((tick) => tick.label)).not.toContain('+0');
    expect(plate.charge.yTicks.filter((tick) => tick.zero)).toHaveLength(1);
    expect(signed(0, 0)).toBe('0');
    expect(plate.charge.caption).toBe(
      'Net charge falls from +2.0 at pH 0 to −7.0 at pH 14, crossing zero at pH 4.25. Henderson–Hasselbalch estimate using the Bjellqvist (Expasy) pKa set.',
    );
  });

  it('marks only the non-standard residues and the two cited modifications', () => {
    const marks = plate.residues.map((r) => {
      const flags = `${r.nonstandard ? '*' : ''}${r.modified ? '◆' : ''}`;
      return `${r.index} ${r.glyph} ${r.tint}${flags ? ' ' + flags : ''}`;
    });
    expect(marks).toEqual([
      '1 Y hydrophobic', '2 Aib nonstandard *', '3 Q polar', '4 G structural', '5 T polar',
      '6 F hydrophobic', '7 T polar', '8 S polar', '9 D acidic', '10 Y hydrophobic',
      '11 S polar', '12 I hydrophobic', '13 aMeL nonstandard *', '14 L hydrophobic', '15 D acidic',
      '16 K basic', '17 K basic ◆', '18 A hydrophobic', '19 Q polar', '20 Aib nonstandard *',
      '21 A hydrophobic', '22 F hydrophobic', '23 I hydrophobic', '24 E acidic', '25 Y hydrophobic',
      '26 L hydrophobic', '27 L hydrophobic', '28 E acidic', '29 G structural', '30 G structural',
      '31 P structural', '32 S polar', '33 S polar', '34 G structural', '35 A hydrophobic',
      '36 P structural', '37 P structural', '38 P structural', '39 S polar ◆',
    ]);
    expect(plate.residues[16].aria).toBe('position 17, lysine, basic, modified');
    expect(plate.residues[16].note).toBe('Lys ε-amine acylated with a C20 fatty diacid via a γ-Glu and one AEEA spacer');
    expect(plate.residues[38].note).toBe('C-terminal Ser amide');
    expect(LEGEND).toContain('* non-standard');
  });

  it('splits the wheel at 18 and 19 without inventing a GIP substitution list', () => {
    expect(plate.wheels.map((w) => w.label)).toEqual(['Residues 1–18', 'Residues 19–39']);
    expect(plate.wheels[0].points).toHaveLength(18);
    expect(plate.wheels[1].points).toHaveLength(21);
    expect(plate.wheels[0].continuations).toEqual([]);
    expect(plate.wheels[0].polylines).toHaveLength(1);
    const outer = plate.wheels[1];
    expect(outer.continuations.map((c) => c.legend)).toEqual(['outer ring, second turn']);
    expect(outer.polylines).toHaveLength(2);
    const ring0 = outer.points.filter((p) => p.ring === 0);
    const ring1 = outer.points.filter((p) => p.ring === 1);
    expect(ring0).toHaveLength(18);
    expect(ring1.map((p) => p.n)).toEqual([37, 38, 39]);
    expect(Math.min(...ring1.map((p) => p.radius))).toBeGreaterThan(Math.max(...ring0.map((p) => p.radius)));
    for (const line of outer.polylines) {
      const radii = line.split(' ').map((pair) => {
        const [x, y] = pair.split(',').map(Number);
        return Math.hypot(x, y);
      });
      expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(0.2);
    }
    for (const wheel of plate.wheels) {
      for (const p of wheel.points) {
        const clearance = Math.hypot(p.lx, p.ly) - Math.hypot(p.cx, p.cy) - 13;
        expect(clearance).toBeGreaterThanOrEqual(4);
        expect(p.lx).toBeGreaterThanOrEqual(wheel.view.x);
        expect(p.lx).toBeLessThanOrEqual(wheel.view.x + wheel.view.w);
        expect(p.ly).toBeGreaterThanOrEqual(wheel.view.y);
        expect(p.ly).toBeLessThanOrEqual(wheel.view.y + wheel.view.h);
      }
    }
    expect(WHEEL_NOTE).toMatch(/36-residue/);
    expect(JSON.stringify(plate)).not.toMatch(/derived from GIP|substitution list/i);
    expect(record.derivedFrom).toBeNull();
  });

  it('projects only the Cα atoms deposited in PDB 8YW3 chain P', () => {
    const trace = projectCa(readFileSync('public/structures/8yw3-P.pdb', 'utf8'));
    expect(trace.map((p) => p.resi)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(record.structure.source === 'pdb' && record.structure.note).toMatch(/residues 1–30 only/);
    const pdb = readFileSync('public/structures/8yw3-P.pdb', 'utf8');
    expect(retrievalDate(pdb)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const modeled = build(new Set(trace.map((p) => p.resi)));
    expect(modeled.residues[0].pin).not.toContain('not in 8YW3');
    expect(modeled.residues[30].pin).toContain('not in 8YW3');
    expect(bareAccession('ChEMBL', 'ChEMBL CHEMBL5095485')).toBe('CHEMBL5095485');
    expect(bareAccession('PubChem', 'CID 171390338')).toBe('171390338');
    expect(bareAccession('PDB', '8YW3')).toBe('8YW3');
  });
});
