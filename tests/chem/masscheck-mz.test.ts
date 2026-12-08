import { describe, expect, it } from 'vitest';
import {
  chargeStateScan, massCheck, monoisotopicMass, neutralMassFromMz, tokenize, PROTON, NA_CATION,
} from '../../src/lib/chem';

const tokens = tokenize('GEPPPGKPADDAGLV');
const M = monoisotopicMass(tokens);

describe('neutralMassFromMz', () => {
  it('inverts [M+zH]^z+ for several charges', () => {
    for (const z of [1, 2, 3, 5, 8]) {
      const mz = (M + z * PROTON) / z;
      expect(neutralMassFromMz(mz, z, 'H')).toBeCloseTo(M, 6);
    }
  });
  it('inverts [M+zNa]^z+', () => {
    const mz = (M + 3 * NA_CATION) / 3;
    expect(neutralMassFromMz(mz, 3, 'Na')).toBeCloseTo(M, 6);
  });
  it('returns NaN for non-positive charge', () => {
    expect(neutralMassFromMz(500, 0, 'H')).toBeNaN();
    expect(neutralMassFromMz(500, -2, 'H')).toBeNaN();
  });
});

describe('chargeStateScan', () => {
  it('ranks the true charge state first (auto)', () => {
    const mz = (M + 3 * PROTON) / 3;
    const scan = chargeStateScan({ expected: M, mz, tolerance: 0.01 });
    expect(scan[0]).toMatchObject({ z: 3, adduct: 'H' });
    expect(scan[0].withinTolerance).toBe(true);
    expect(scan[0].neutralMass).toBeCloseTo(M, 4);
  });
  it('distinguishes a sodiated series', () => {
    const mz = (M + 2 * NA_CATION) / 2;
    const scan = chargeStateScan({ expected: M, mz, tolerance: 0.01 });
    expect(scan[0]).toMatchObject({ z: 2, adduct: 'Na' });
  });
  it('honours a fixed charge', () => {
    const mz = (M + 4 * PROTON) / 4;
    const scan = chargeStateScan({ expected: M, mz, tolerance: 0.01, fixedCharge: 4 });
    expect(scan.every((c) => c.z === 4)).toBe(true);
    expect(scan.length).toBe(2); // H and Na only
  });
  it('tests z = 1..8 by default (16 rows: 8 charges × 2 adducts)', () => {
    const scan = chargeStateScan({ expected: M, mz: 500, tolerance: 0.01 });
    expect(scan.length).toBe(16);
    expect(Math.max(...scan.map((c) => c.z))).toBe(8);
  });
});

describe('massCheck pairs', () => {
  it('explains a two-event delta with a pair and marks it order 2', () => {
    const naShift = 21.981943; // +Na −H, monoisotopic
    const oShift = 15.994915; // +O
    const r = massCheck({ tokens, mods: [], reported: M + naShift + oShift, kind: 'mono', tolerance: 0.02 });
    const top = r.explanations[0];
    expect(top.order).toBe(2);
    expect(top.label).toMatch(/Sodium.*Oxidation|Oxidation.*Sodium/);
    expect(top.withinTolerance).toBe(true);
  });
  it('a single event outranks a pair at equal residual (exact match first)', () => {
    const r = massCheck({ tokens, mods: [], reported: M, kind: 'mono', tolerance: 0.01 });
    expect(r.explanations[0].order).toBe(1);
    expect(r.explanations[0].label).toMatch(/Exact/);
  });
  it('still ranks a single Na adduct above any pair for a one-event delta', () => {
    const r = massCheck({ tokens, mods: [], reported: M + 21.981943, kind: 'mono', tolerance: 0.01 });
    expect(r.explanations[0].order).toBe(1);
    expect(r.explanations[0].label).toMatch(/Sodium/);
  });
});
