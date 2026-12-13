import type { Compound } from '../schema';
import { derive } from '../compound';

/** Structure part of the mono legend: "PDB 4ZGM", "predicted (AlphaFold)" or "no deposited structure". */
export function structureLegend(s: Compound['structure']): string {
  if (s.source === 'pdb') return `PDB ${s.id}`;
  if (s.source === 'predicted') return `predicted (${s.model})`;
  return s.sequenceOnly ? 'Sequence only' : 'no deposited structure';
}

/** One-line mono legend for plate cards and OG images: "31 res · 4113.58 Da · PDB 4ZGM". */
export function plateLegend(c: Compound): string {
  const d = derive(c);
  return `${d.tokens.length} res · ${d.average.toFixed(2)} Da · ${structureLegend(c.structure)}`;
}
