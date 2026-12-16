import type { Derived } from '../compound';
import { isoelectricPoint, netChargeAtPH } from '../chem';
import type { Compound } from '../schema';
import {
  buildChargeChart,
  buildResidues,
  LEGEND,
  segmentWheels,
  signed,
  type ChargeChart,
  type PlateResidue,
  type PlateWheel,
} from './model';

/** Page copy that is not a field on the compound record. Chemistry is computed. */
export const META_DESCRIPTION =
  'Retatrutide: sequence, structure from PDB 8YW3, computed properties and cited modifications of the investigational triple GIP/GLP-1/glucagon agonist LY3437943.';

export { LEGEND };

export const GLOSSARY =
  'Aib (2-aminoisobutyric acid), aMeL (α-methyl-leucine), γ-Glu (γ-glutamyl linker), AEEA (8-amino-3,6-dioxaoctanoic acid spacer).';

export const WHEEL_NOTE =
  'The full 39-residue wheel is split because it exceeds the readable 36-residue limit.';

const LEDE_HEAD = [
  'Retatrutide is an investigational 39-residue peptide amide built on a GIP backbone and engineered as a triple agonist at the GIP, GLP-1 and glucagon receptors.',
  'Its design pairs two helix-stabilising Aib substitutions and an α-methyl-leucine at position 13 with a C20 fatty diacid on Lys17, carried on a γ-Glu/AEEA linker — the lipidation that extends its plasma residence to about six days in a phase 1b study.',
];

export interface PlateModel {
  lede: string[];
  properties: { label: string; value: string; formula?: boolean }[];
  residues: PlateResidue[];
  wheels: PlateWheel[];
  wheelNote: string;
  charge: ChargeChart;
  legend: string;
  glossary: string;
}

/**
 * One view model for the plate. Every mass, charge and class is computed from the record.
 * `modeled` is the set of residue numbers that have a Cα in the deposited chain.
 */
export function buildRetatrutidePlate(
  c: Pick<Compound, 'sequence' | 'modifications'>,
  d: Derived,
  modeled?: Set<number>,
  pdbId = '8YW3',
): PlateModel {
  const residues = buildResidues(c, d, modeled, pdbId);
  const modified = new Set(residues.filter((r) => r.modified).map((r) => r.index));
  const pins = new Map(residues.map((r) => [r.index, r.pin]));
  const pI = isoelectricPoint(d.tokens, d.charge);
  const z74 = netChargeAtPH(d.tokens, 7.4, d.charge);
  return {
    lede: [...LEDE_HEAD, `Its molecular formula is ${d.formulaString}.`],
    properties: [
      { label: 'Residues', value: String(d.tokens.length) },
      { label: 'Average mass', value: `${d.average.toFixed(2)} Da` },
      { label: 'Monoisotopic mass', value: `${d.monoisotopic.toFixed(4)} Da` },
      { label: 'pI', value: pI.toFixed(2) },
      { label: 'Net charge at pH 7.4', value: signed(z74, 2) },
      { label: 'Formula', value: d.formulaString, formula: true },
    ],
    residues,
    wheels: segmentWheels(d.tokens, d.numbers, modified, pins, modeled ?? null),
    wheelNote: WHEEL_NOTE,
    charge: buildChargeChart(d.tokens, d.charge),
    legend: LEGEND,
    glossary: GLOSSARY,
  };
}

export { referenceLabel } from './model';

/** Metadata fields stay distinct. The meta description is the one canonical sentence. */
export function retatrutideCopy(summary: string) {
  const meta = META_DESCRIPTION;
  const og = 'Plate 016. Retatrutide (LY3437943): the 39-residue sequence, PDB 8YW3 and the computed formula C221H342N46O68.';
  const twitter = 'Retatrutide on PeptideHelix, plate 016, with cited modifications and a Cα trace of PDB 8YW3 chain P.';
  const ld = 'Printed plate 016 for retatrutide: sequence, structure, charge curve and references.';
  const fields = { meta, og, twitter, ld, molecule: summary };
  if (new Set(Object.values(fields)).size !== 5) throw new Error('retatrutide metadata descriptions are not distinct');
  return fields;
}
