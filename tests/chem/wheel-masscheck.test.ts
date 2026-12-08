import { describe, expect, it } from 'vitest';
import { helicalWheelLayout, massCheck, monoisotopicMass, residueMass, tokenize, netChargeAtPH } from '../../src/lib/chem';

describe('helicalWheelLayout', () => {
  const pts = helicalWheelLayout('AAAAAAAAAAAAAAAAAAA', 100);
  it('steps 100° per residue', () => {
    expect(pts.map((p) => p.angleDeg).slice(0, 5)).toEqual([0, 100, 200, 300, 40]);
  });
  it('residue 0 is at 12 o’clock', () => {
    expect(pts[0].x).toBeCloseTo(0); expect(pts[0].y).toBeCloseTo(-100);
  });
  it('residue 18 returns to 0° (5 turns)', () => expect(pts[18].angleDeg).toBe(0));
});

describe('massCheck', () => {
  const tokens = tokenize('GEPPPGKPADDAGLV');
  const mono = monoisotopicMass(tokens);
  it('ranks Na adduct first for +21.98', () => {
    const r = massCheck({ tokens, mods: [], reported: mono + 21.98194, kind: 'mono', tolerance: 0.01 });
    expect(r.explanations[0].label).toMatch(/Sodium/);
    expect(r.explanations[0].withinTolerance).toBe(true);
  });
  it('ranks a Pro deletion first for −97.05', () => {
    const r = massCheck({ tokens, mods: [], reported: mono - residueMass('P', 'mono'), kind: 'mono', tolerance: 0.01 });
    expect(r.explanations[0].label).toMatch(/Pro/);
  });
  it('exact match has zero delta', () => {
    const r = massCheck({ tokens, mods: [], reported: mono, kind: 'mono', tolerance: 0.01 });
    expect(r.delta).toBeCloseTo(0, 6);
    expect(r.explanations[0].label).toMatch(/Exact/);
  });
  it('offers missing amidation only when amidated', () => {
    const a = massCheck({ tokens, mods: [], reported: mono, kind: 'mono', tolerance: 0.01, amidated: true });
    const b = massCheck({ tokens, mods: [], reported: mono, kind: 'mono', tolerance: 0.01 });
    expect(a.explanations.some((e) => /Missing C-terminal/.test(e.label))).toBe(true);
    expect(b.explanations.some((e) => /Missing C-terminal/.test(e.label))).toBe(false);
  });
});

it('labels non-standard deletions without repeating the token', () => {
  const r = massCheck({ tokens: tokenize('H[Aib]EG'), mods: [], reported: 400, kind: 'avg', tolerance: 0.5 });
  expect(r.explanations.map((e) => e.label)).toContain('Deletion of one Aib');
});

describe('parsing and charge options', () => {
  it('amidation removes the C-terminal negative charge', () => {
    expect(netChargeAtPH('GGG', 7, { cTermAmidated: true }) - netChargeAtPH('GGG', 7)).toBeCloseTo(1, 2);
  });
});
