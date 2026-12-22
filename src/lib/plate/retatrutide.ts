/** Page copy for retatrutide that is not a field on the compound record. */
export const META_DESCRIPTION =
  'Retatrutide: sequence, structure from PDB 8YW3, computed properties and cited modifications of the investigational triple GIP/GLP-1/glucagon agonist LY3437943.';

export const WHEEL_NOTE =
  'The full 39-residue wheel is split because it exceeds the readable 36-residue limit.';

/** Metadata fields stay distinct. The meta description is the one canonical sentence. */
export function retatrutideCopy(summary: string) {
  const meta = META_DESCRIPTION;
  const og = 'Plate 016. Retatrutide (LY3437943): the 39-residue sequence, PDB 8YW3 and the computed formula C221H342N46O68.';
  const twitter = 'Retatrutide on PeptideHelix, plate 016, with cited modifications and a Cα trace of PDB 8YW3 chain P.';
  const ld = 'Compound record for retatrutide: sequence, structure, charge curve and references.';
  const fields = { meta, og, twitter, ld, molecule: summary };
  if (new Set(Object.values(fields)).size !== 5) throw new Error('retatrutide metadata descriptions are not distinct');
  return fields;
}
