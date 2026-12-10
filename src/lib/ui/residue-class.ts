/** Residue property classes for display. Colour is always paired with a text code and a shape. */
export type ResidueClass = 'hydrophobic' | 'polar' | 'acidic' | 'basic' | 'special' | 'nonstandard';

/**
 * `fill` is a raw colour for SVG presentation attributes (allowed under CSP);
 * `text`/`border` are Tailwind classes (no inline style attributes anywhere).
 */
export const CLASS_INFO: Record<ResidueClass, { label: string; short: string; fill: string; text: string; border: string }> = {
  hydrophobic: { label: 'Hydrophobic', short: 'H', fill: '#8a5a00', text: 'text-hydrophobic', border: 'border-hydrophobic' },
  polar: { label: 'Polar, uncharged', short: 'P', fill: '#0b6e69', text: 'text-polar', border: 'border-polar' },
  acidic: { label: 'Acidic (−)', short: '−', fill: '#bc2f32', text: 'text-acidic', border: 'border-acidic' },
  basic: { label: 'Basic (+)', short: '+', fill: '#2558c0', text: 'text-basic', border: 'border-basic' },
  special: { label: 'Structural', short: 'S', fill: '#6a32b0', text: 'text-special', border: 'border-special' },
  nonstandard: { label: 'Non-standard', short: '∗', fill: '#5b6478', text: 'text-nonstandard', border: 'border-nonstandard' },
};

export function residueClass(code: string): ResidueClass {
  if ('AVILMFYW'.includes(code) && code.length === 1) return 'hydrophobic';
  if ('DE'.includes(code) && code.length === 1) return 'acidic';
  if ('KRH'.includes(code) && code.length === 1) return 'basic';
  if ('CGP'.includes(code) && code.length === 1) return 'special';
  if (code.length === 1) return 'polar';
  return 'nonstandard';
}

/** Short display label: one-letter code, or the bracket contents for non-standard residues. */
export const displayCode = (code: string) => code.replace(/[[\]]/g, '');
