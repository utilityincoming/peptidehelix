import { tokenize } from './parse';
import { RESIDUES } from './residues';

/** GRAVY: mean Kyte-Doolittle hydropathy over residues that have a defined value. */
export function gravy(seq: string | string[]): number {
  const vals = (Array.isArray(seq) ? seq : tokenize(seq))
    .map((t) => RESIDUES[t].hydropathy)
    .filter((v): v is number => v !== null);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}

/**
 * Molar extinction coefficient at 280 nm in water (M^-1 cm^-1).
 * Pace CN, et al. Protein Sci 1995;4:2411-2423. doi:10.1002/pro.5560041120
 * (values as used by Expasy ProtParam: Trp 5500, Tyr 1490, cystine 125).
 */
export function extinction280(seq: string | string[], opts: { cystines?: boolean } = {}): number {
  const t = Array.isArray(seq) ? seq : tokenize(seq);
  const n = (aa: string) => t.filter((x) => x === aa).length;
  const cystines = opts.cystines ? Math.floor(n('C') / 2) : 0;
  return n('W') * 5500 + n('Y') * 1490 + cystines * 125;
}
