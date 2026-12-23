import { describe, expect, it } from 'vitest';
import { backboneSvg, bestAngle, sharedScale, letterRibbonSvg, principalFrame, rotateAboutPC1, VIEW_H, VIEW_W, type Vec3 } from '../../src/lib/backbone';

/** Ideal right-handed α-helix Cα trace: 100°/residue, 1.5 Å rise, 2.3 Å radius. */
const helix = (n: number): Vec3[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 100 * Math.PI) / 180;
    return [2.3 * Math.cos(a), 2.3 * Math.sin(a), 1.5 * i] as Vec3;
  });
const det = (a: Vec3, b: Vec3, c: Vec3) =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);

describe('backbone renderer v2', () => {
  it('is deterministic and records the view angle in a comment', () => {
    const input = { pts: helix(30), classes: [], source: 'PDB TEST chain A' };
    const a = backboneSvg(input, 'thumb');
    expect(backboneSvg(input, 'thumb')).toBe(a);
    expect(a).toMatch(/<!-- backbone v2 · PDB TEST chain A · 30 Cα · PC1 horizontal, rotated \d+° about PC1/);
    expect(a).toContain(`viewBox="0 0 ${VIEW_W} ${VIEW_H}"`);
    expect(a).toContain('aria-label="2D projection of the Cα trace from PDB TEST chain A, rotated about the long axis"');
  });
  it('angle is on the 5° grid within 0–175° and maximises projected length', () => {
    const f = principalFrame(helix(30));
    const { angle, length } = bestAngle(f);
    expect(angle % 5).toBe(0);
    expect(angle).toBeGreaterThanOrEqual(0);
    expect(angle).toBeLessThan(180);
    for (let d = 0; d < 180; d += 5) {
      const p = rotateAboutPC1(f, d);
      let L = 0;
      for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      expect(L).toBeLessThanOrEqual(length + 1e-9);
    }
  });
  it('never mirrors: the view preserves handedness', () => {
    const pts = helix(20);
    const f = rotateAboutPC1(principalFrame(pts), 35);
    // Signed volume of three consecutive Cα steps keeps its sign under a proper rotation.
    const step = (p: Vec3[], i: number): Vec3 => [p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1], p[i + 1][2] - p[i][2]];
    expect(Math.sign(det(step(f, 0), step(f, 1), step(f, 2)))).toBe(Math.sign(det(step(pts, 0), step(pts, 1), step(pts, 2))));
  });
  it('puts the N terminus on the left', () => {
    const f = principalFrame(helix(25).reverse());
    expect(f[0][0]).toBeLessThan(f[f.length - 1][0]);
  });
  it('no residue dots; class ticks on both variants', () => {
    const input = { pts: helix(30), classes: Array(30).fill('hydrophobic'), source: 'PDB TEST' };
    expect(backboneSvg(input, 'thumb')).not.toMatch(/<circle/);
    expect(backboneSvg(input, 'plate')).toMatch(/stroke-opacity="0\.6"/);
    expect(backboneSvg(input, 'thumb')).toMatch(/stroke="#8a5a00" stroke-width="2.4"/);
  });
  it('shared scale: the largest scale at which every trace fits, applied without refitting', () => {
    const line = (n: number): Vec3[] => Array.from({ length: n }, (_, i) => [i * 1.5, Math.sin(i) * 2.3, Math.cos(i) * 2.3]);
    const short = line(12), long = line(30);
    const s = sharedScale([short, long]);
    expect(s).toBeCloseTo(sharedScale([long]), 9);
    expect(s).toBeLessThan(sharedScale([short]));
    // Path x coordinates, ignoring the frame edge and terminus labels clamped near it.
    const xs = (svg: string) => [...svg.matchAll(/[ML]([\d.]+) /g)].map((m) => +m[1]).filter((x) => x > 10 && x < 290);
    const span = (svg: string) => Math.max(...xs(svg)) - Math.min(...xs(svg));
    const cls = (n: number) => Array(n).fill('hydrophobic');
    const a = backboneSvg({ pts: short, classes: cls(12), source: 't', scale: s }, 'thumb');
    const b = backboneSvg({ pts: long, classes: cls(30), source: 't', scale: s }, 'thumb');
    expect(span(b)).toBeGreaterThan(span(a) * 1.8);
  });

  it('letter ribbon: every residue, coloured, captioned', () => {
    const svg = letterRibbonSvg(['G', 'H', 'K'], 'thumb');
    expect(svg.match(/<text [^>]*>[GHK]<\/text>/g)).toHaveLength(3);
    expect(svg).toContain('No structure available');
    expect(svg).toContain('aria-label="Sequence of 3 residues set as a letter ribbon; No structure available"');
    expect(letterRibbonSvg(['Y', '[Aib]', 'Q'], 'thumb')).toMatch(/>Aib<\/text>/);
  });
});
