import { describe, expect, it } from 'vitest';
import { averageMass, monoisotopicMass, isoelectricPoint, gravy, extinction280, netChargeAtPH } from '../../src/lib/chem';

/**
 * Expected values hand-checked on 2026-12-08 against:
 *  - Expasy ProtParam (https://web.expasy.org/protparam/): average MW, theoretical pI,
 *    extinction coefficient, GRAVY. ProtParam rounds to 2 dp (MW, pI) / 3 dp (GRAVY).
 *  - PubChem computed monoisotopic mass where a CID exists for the exact free peptide.
 * Tolerances: avg MW 0.1 Da (ProtParam's atomic-weight table differs slightly from CIAAW),
 * mono 0.001 Da, pI 0.02, GRAVY 0.001.
 */
const cases = [
  {
    name: 'GLP-1(7-37), free acid (UniProt P01275 residues 98-128)',
    seq: 'HAEGTFTSDVSSYLEGQAAKEFIAWLVKGRG',
    avg: 3355.71, pI: 5.53, gravy: -0.235, ext: 6990,
  },
  {
    name: 'BPC-157 (PubChem CID 9941957)',
    seq: 'GEPPPGKPADDAGLV',
    avg: 1419.55, pI: 4.03, gravy: -0.693, ext: 0, mono: 1418.70415882,
  },
  {
    name: 'Human insulin B chain (UniProt P01308 residues 25-54)',
    seq: 'FVNQHLCGSHLVEALYLVCGERGFFYTPKT',
    avg: 3429.96, pI: 6.9, gravy: 0.22, ext: 2980, extCystine: 3105,
  },
];

describe.each(cases)('$name', (c) => {
  it('average mass matches ProtParam', () => expect(Math.abs(averageMass(c.seq) - c.avg)).toBeLessThan(0.1));
  it('pI matches ProtParam', () => expect(Math.abs(isoelectricPoint(c.seq)! - c.pI)).toBeLessThan(0.02));
  it('GRAVY matches ProtParam', () => expect(gravy(c.seq)).toBeCloseTo(c.gravy, 3));
  it('extinction coefficient matches ProtParam', () => {
    expect(extinction280(c.seq)).toBe(c.ext);
    if (c.extCystine) expect(extinction280(c.seq, { cystines: true })).toBe(c.extCystine);
  });
  it.runIf(c.mono !== undefined)('monoisotopic mass matches PubChem', () => {
    expect(Math.abs(monoisotopicMass(c.seq) - c.mono!)).toBeLessThan(0.001);
  });
  it('net charge at pI is ~0', () => expect(Math.abs(netChargeAtPH(c.seq, isoelectricPoint(c.seq)!))).toBeLessThan(1e-3));
});
