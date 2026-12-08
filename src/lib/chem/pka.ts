/**
 * pKa set: Bjellqvist et al., the set used by Expasy Compute pI/Mw and ProtParam.
 *   Bjellqvist B, et al. Electrophoresis 1993;14:1023-1031. doi:10.1002/elps.11501401163
 *   Bjellqvist B, et al. Electrophoresis 1994;15:529-539. doi:10.1002/elps.1150150171
 * Terminal pKa values depend on the terminal residue; values as tabulated in
 * Biopython Bio.SeqUtils.IsoelectricPoint, which reproduces Expasy's tool.
 */
export const PKA_SET_NAME = 'Bjellqvist (Expasy)';

export const POSITIVE_SIDE: Record<string, number> = { K: 10.0, R: 12.0, H: 5.98 };
export const NEGATIVE_SIDE: Record<string, number> = { D: 4.05, E: 4.45, C: 9.0, Y: 10.0 };
export const N_TERM_DEFAULT = 7.5;
export const N_TERM: Record<string, number> = { A: 7.59, M: 7.0, S: 6.93, P: 8.36, T: 6.82, V: 7.44, E: 7.7 };
export const C_TERM_DEFAULT = 3.55;
export const C_TERM: Record<string, number> = { D: 4.55, E: 4.75 };
