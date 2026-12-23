import type { Compound } from '../schema';
import { derive, structureLabel } from '../compound';

/** One-line mono legend for plate cards and OG images: "31 res · 4113.58 Da · PDB 4ZGM". */
export function plateLegend(c: Compound): string {
  const d = derive(c);
  return `${d.tokens.length} res · ${d.average.toFixed(2)} Da · ${structureLabel(c.structure)}`;
}
