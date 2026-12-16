import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brandSources } from '../../src/lib/brand/sources';
import { stampSvg, strokeText } from '../../src/lib/brand/mark';

describe('brand assets', () => {
  it('committed SVG sources match the generator (run npm run brand)', () => {
    for (const [name, svg] of Object.entries(brandSources)) {
      expect(readFileSync(`src/assets/brand/${name}`, 'utf8'), name).toBe(svg);
    }
  });
  it('numbered stamp is refused below 32 px', () => {
    expect(() => stampSvg(12, 16)).toThrow(/never shown below 32 px/);
    expect(() => stampSvg(12, 31)).toThrow();
    expect(stampSvg(12, 32)).toMatch(/aria-label="Plate 012"/);
  });
  it('generic mark and favicon carry no number', () => {
    const glyphN = 'M0 6V0L4 6V0'; // the stroke glyph "N" of "No.014"
    for (const name of ['logo-mark.svg', 'favicon.svg', 'favicon-32.svg', 'avatar.svg', 'icon.svg', 'icon-maskable.svg']) {
      expect(brandSources[name], name).not.toContain(glyphN);
    }
    expect(stampSvg(12, 32)).toContain(glyphN);
  });
  it('stroke text covers every label character', () => {
    expect(() => strokeText('No.0123456789', 0, 0, 6, '#000')).not.toThrow();
  });
  it('states the Direction A ladder and the shipped paper', () => {
    const page = readFileSync('src/pages/brand.astro', 'utf8');
    expect(page).toContain('Source Serif 4 — headings');
    expect(page).toContain('Source Serif 4 — section titles');
    expect(page).toContain('Source Serif 4 italic — captions');
    expect(page).toContain('Inter — body text.');
    expect(page).toContain('Inter — labels');
    expect(page).toContain('JetBrains Mono — data:');
    expect(page).toContain('not a seventh interface size');
    expect(page).not.toContain('Inter — headings');
    expect(page).toContain('#F1EDE4');
    expect(page).toContain('#FAF7F0');
    expect(page).toContain('#C9C2B2');
    const css = readFileSync('src/styles/direction-a.css', 'utf8');
    expect(css).toMatch(/main p\.type-h1 \{[^}]*font-size: var\(--h1\)/);
    expect(css).toMatch(/main p\.type-h2 \{[^}]*font-size: 26px/);
    expect(css).toMatch(/main p\.type-caption \{[^}]*font-size: 13px/);
    expect(css).toMatch(/main p\.type-label \{[^}]*font-size: 11px/);
    expect(css).toMatch(/main p\.type-data \{[^}]*font-size: 13px/);
  });
});
