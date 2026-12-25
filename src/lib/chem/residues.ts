import type { Formula } from './elements';

/**
 * The single residue table for the site.
 *
 * Residue (in-chain, i.e. amino acid minus H2O) elemental compositions for the
 * 20 standard amino acids, as tabulated by Expasy FindMod "Amino acid residue
 * masses" (https://web.expasy.org/findmod/findmod_masses.html). Masses are
 * derived from these compositions using ./elements.ts, so average and
 * monoisotopic values always come from one source of truth.
 *
 * Hydropathy: Kyte J, Doolittle RF. J Mol Biol 1982;157:105-132.
 *   doi:10.1016/0022-2836(82)90515-0
 *
 * Non-standard residues are written in brackets in sequences, e.g. "H[Aib]EG...".
 *   Aib (2-aminoisobutyric acid): free amino acid C4H9NO2, PubChem CID 6119
 *   (https://pubchem.ncbi.nlm.nih.gov/compound/6119); residue = minus H2O.
 *   Kyte-Doolittle defines no value for Aib; it is excluded from GRAVY (see props.ts).
 *   Nle (norleucine): free amino acid C6H13NO2, RCSB chemical component NLE
 *   (https://www.rcsb.org/ligand/NLE), formula weight 131.173; residue = minus H2O. A straight-chain
 *   isomer of leucine, so it has the same composition and mass. Kyte-Doolittle defines no value for
 *   Nle; it is excluded from GRAVY (see props.ts).
 *   aMeL (alpha-methyl-L-leucine, 2-amino-2,4-dimethylpentanoic acid): free amino acid
 *   C7H15NO2, PubChem CID 446181 (https://pubchem.ncbi.nlm.nih.gov/compound/446181);
 *   residue = minus H2O. No Kyte-Doolittle value; excluded from GRAVY.
 */
export interface Residue {
  code: string; // one-letter code, or bracketed name for non-standard
  three: string;
  name: string;
  formula: Formula;
  hydropathy: number | null;
  standard: boolean;
}

const r = (code: string, three: string, name: string, f: Formula, hydropathy: number | null, standard = true): Residue => ({
  code, three, name, formula: f, hydropathy, standard,
});

export const RESIDUES: Record<string, Residue> = Object.fromEntries(
  [
    r('A', 'Ala', 'Alanine', { C: 3, H: 5, N: 1, O: 1 }, 1.8),
    r('R', 'Arg', 'Arginine', { C: 6, H: 12, N: 4, O: 1 }, -4.5),
    r('N', 'Asn', 'Asparagine', { C: 4, H: 6, N: 2, O: 2 }, -3.5),
    r('D', 'Asp', 'Aspartic acid', { C: 4, H: 5, N: 1, O: 3 }, -3.5),
    r('C', 'Cys', 'Cysteine', { C: 3, H: 5, N: 1, O: 1, S: 1 }, 2.5),
    r('E', 'Glu', 'Glutamic acid', { C: 5, H: 7, N: 1, O: 3 }, -3.5),
    r('Q', 'Gln', 'Glutamine', { C: 5, H: 8, N: 2, O: 2 }, -3.5),
    r('G', 'Gly', 'Glycine', { C: 2, H: 3, N: 1, O: 1 }, -0.4),
    r('H', 'His', 'Histidine', { C: 6, H: 7, N: 3, O: 1 }, -3.2),
    r('I', 'Ile', 'Isoleucine', { C: 6, H: 11, N: 1, O: 1 }, 4.5),
    r('L', 'Leu', 'Leucine', { C: 6, H: 11, N: 1, O: 1 }, 3.8),
    r('K', 'Lys', 'Lysine', { C: 6, H: 12, N: 2, O: 1 }, -3.9),
    r('M', 'Met', 'Methionine', { C: 5, H: 9, N: 1, O: 1, S: 1 }, 1.9),
    r('F', 'Phe', 'Phenylalanine', { C: 9, H: 9, N: 1, O: 1 }, 2.8),
    r('P', 'Pro', 'Proline', { C: 5, H: 7, N: 1, O: 1 }, -1.6),
    r('S', 'Ser', 'Serine', { C: 3, H: 5, N: 1, O: 2 }, -0.8),
    r('T', 'Thr', 'Threonine', { C: 4, H: 7, N: 1, O: 2 }, -0.7),
    r('W', 'Trp', 'Tryptophan', { C: 11, H: 10, N: 2, O: 1 }, -0.9),
    r('Y', 'Tyr', 'Tyrosine', { C: 9, H: 9, N: 1, O: 2 }, -1.3),
    r('V', 'Val', 'Valine', { C: 5, H: 9, N: 1, O: 1 }, 4.2),
    r('[Aib]', 'Aib', '2-Aminoisobutyric acid', { C: 4, H: 7, N: 1, O: 1 }, null, false),
    r('[Nle]', 'Nle', 'Norleucine', { C: 6, H: 11, N: 1, O: 1 }, null, false),
    r('[aMeL]', 'aMeL', 'alpha-Methyl-L-leucine', { C: 7, H: 13, N: 1, O: 1 }, null, false),
  ].map((x) => [x.code, x]),
);

/** Water added once per linear peptide (N-terminal H + C-terminal OH). */
export const WATER: Formula = { H: 2, O: 1 };
