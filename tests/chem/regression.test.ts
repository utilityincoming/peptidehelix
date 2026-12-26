import { describe, expect, it } from 'vitest';
import { isoelectricPoint, monoisotopicMass, netChargeAtPH, pIText } from '../../src/lib/chem';

/**
 * Regression values produced by this module on 2026-12-08, after its pI was
 * validated against Expasy ProtParam (protparam.test.ts). These pin behaviour
 * so a change to the pKa set or residue table is caught.
 */
const rows: [string, number[], number][] = [
  ['HAEGTFTSDVSSYLEGQAAKEFIAWLVKGRG', [4.953, -1.1462, -1.4097, -3.5066], 3353.66805],
  ['GEPPPGKPADDAGLV', [1.9514, -2.2358, -2.443, -3.4968], 1418.70416],
  ['FVNQHLCGSHLVEALYLVCGERGFFYTPKT', [4.9653, -0.0827, -0.4236, -4.3247], 3427.68457],
];
const pHs = [2, 7, 7.4, 10];

describe.each(rows)('%s', (seq, charges, mono) => {
  it.each(pHs.map((pH, i) => [pH, charges[i]]))('net charge at pH %d', (pH, q) => {
    expect(netChargeAtPH(seq, pH)).toBeCloseTo(q, 3);
  });
  it('monoisotopic mass', () => expect(monoisotopicMass(seq)).toBeCloseTo(mono, 4));
});

it('semaglutide backbone with acylated Lys26 (index 19) at pH 7.4', () => {
  expect(netChargeAtPH('H[Aib]EGTFTSDVSSYLEGQAAKEFIAWLVRGRG', 7.4, { blockedSideChains: [19] })).toBeCloseTo(-2.4047, 3);
});

describe('peptides that are never neutral', () => {
  it('gives no pI when nothing can turn negative, or nothing positive', () => {
    expect(isoelectricPoint('GNLWATGHFM', { cTermAmidated: true })).toBeNull();
    expect(isoelectricPoint('GAGA', { nTermBlocked: true })).toBeNull();
    expect(pIText(null)).toBe('None');
    expect(isoelectricPoint('GNLWATGHFM')).toBeCloseTo(6.74, 2);
  });
});
