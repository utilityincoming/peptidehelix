import type { Family } from './schema';

/**
 * The build-failing data rules, as shown on /methodology. Each rule carries the edit that breaks it,
 * so the page prints the checker's real output for a broken copy of a real record, and
 * tests/data/rules.test.ts fails if any rule here stops being enforced.
 */
export const DEMO_SLUG = 'semaglutide';
export const DEMO_FAMILY = 'ghrh';

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- a deliberately broken, untyped record. */
type Draft = any;

export interface Rule {
  id: string;
  title: string;
  detail: string;
  /** What is changed in the copied record. */
  edit: string;
  breakRecord?: (record: Draft) => void;
  breakFamily?: (family: Family) => void;
}

export const RULES: Rule[] = [
  {
    id: 'uncited-sequence', title: 'Every sequence has a citation',
    detail: 'A compound record without a source for its sequence does not load.',
    edit: 'Sequence citation deleted',
    breakRecord: (r) => { delete r.sequenceCitation; },
  },
  {
    id: 'sequence-provenance', title: 'Sequence sources include provenance',
    detail: 'The sequence needs a recognized identifier, a matching link and a note explaining what was read.',
    edit: 'Sequence source note deleted',
    breakRecord: (r) => { delete r.sequenceCitation.note; },
  },
  {
    id: 'uncited-claim', title: 'Every stated value has a citation',
    detail: 'Modifications, structures, formulas, reported masses, residue numbering, lineage, receptor targets and half-lives each need their own source.',
    edit: 'Residue-numbering citation deleted',
    breakRecord: (r) => { delete r.numbering.citation; },
  },
  {
    id: 'malformed-doi', title: 'Identifiers are well formed',
    detail: 'DOIs, PMIDs, PDB IDs, UniProt accessions and PubChem CIDs must match the format their registry uses.',
    edit: 'DOI cut short',
    breakRecord: (r) => { r.structure.citation.id = '10.1021/'; },
  },
  {
    id: 'mismatched-link', title: 'Links open the identifier they cite',
    detail: 'The URL behind a citation must contain the same identifier that is printed.',
    edit: 'Link pointed at another DOI',
    breakRecord: (r) => { r.structure.citation.url = 'https://doi.org/10.1002/mrc.880'; },
  },
  {
    id: 'uncited-difference', title: 'Every sequence difference is accounted for',
    detail: 'The parent sequence plus the cited modifications must give the analog sequence exactly.',
    edit: 'Lys34Arg substitution deleted',
    breakRecord: (r) => { r.modifications = r.modifications.filter((m: Draft) => m.position !== 34); },
  },
  {
    id: 'formula-mismatch', title: 'Cited formulas match the computed formula',
    detail: 'Each formula is recomputed from the sequence and modifications. A mass that differs by more than 0.05% prints a warning.',
    edit: 'One oxygen removed from the cited formula',
    breakRecord: (r) => { r.formula.value = 'C187H291N45O58'; },
  },
  {
    id: 'unknown-field', title: 'No unrecognised fields',
    detail: 'Records are strict: a field the schema does not define is an error, not a silent extra.',
    edit: 'Unknown field "note" added',
    breakRecord: (r) => { r.note = 'unsourced remark'; },
  },
  {
    id: 'unresolved-marker', title: 'Every marker in the notes resolves',
    detail: 'A marker such as [2] must point to an entry in the reference list of its record, and the notes state how long that list is.',
    edit: 'Marker [9] added to the status note',
    breakRecord: (r) => { r.prose.status += ' [9]'; },
  },
  {
    id: 'uncited-note', title: 'Every sentence in the notes has a marker',
    detail: 'Origin, chemistry, pharmacology and status notes cite each sentence. What the sources do not say is written as a gap.',
    edit: 'Markers removed from the first note',
    breakRecord: (r) => { r.prose.why = r.prose.why.replace(/ \[\d+\]/g, ''); },
  },
  {
    id: 'overlong-note', title: 'Notes stay within their word limits',
    detail: 'Each note has a maximum length. A note that is too short fails too, unless it records a gap.',
    edit: 'Status note repeated',
    breakRecord: (r) => { r.prose.status += ` ${r.prose.status}`; },
  },
  {
    id: 'missing-modification-note', title: 'Every modified position is explained',
    detail: 'The notes cover each recorded modification and each non-standard residue, in position order.',
    edit: 'Lys26 note deleted',
    breakRecord: (r) => { r.prose.modifications = r.prose.modifications.filter((m: Draft) => m.position !== 26); },
  },
  {
    id: 'redundant-label', title: 'Family labels carry no redundant suffix',
    detail: 'A family is labelled "GHRH", not "GHRH peptides", and no two families share a label.',
    edit: 'Family relabelled "GHRH peptides"',
    breakFamily: (f) => { f.title = 'GHRH peptides'; },
  },
];
