/**
 * Registry cross-links. Fields are copied from the ClinicalTrials.gov API v2 study
 * record. Intervention descriptions that state administration are not copied.
 * The note records what was retrieved; the page does not repeat outcome wording
 * from the registry title.
 */
export interface TrialRecord {
  id: string;
  compounds: string[];
  url: string;
  retrieved: string;
  note: string;
  status: string;
  phase: string;
  enrolment: string;
  interventions: string[];
  scope: string;
}

export const trials: TrialRecord[] = [
  {
    id: 'NCT07931599',
    compounds: ['semaglutide'],
    url: 'https://clinicaltrials.gov/study/NCT07931599',
    retrieved: '2026-12-17',
    note: 'ClinicalTrials.gov API v2 study NCT07931599, retrieved 2026-12-17. overallStatus RECRUITING, phases PHASE3, enrollmentInfo count 1060 type ESTIMATED. Intervention names: Zenagamtide, Semaglutide, Placebo zenagamtide, Placebo semaglutide. Intervention description text was read and omitted.',
    status: 'Recruiting',
    phase: 'Phase 3',
    enrolment: '1,060 estimated',
    interventions: ['Zenagamtide', 'Semaglutide', 'Placebo zenagamtide', 'Placebo semaglutide'],
    scope: 'This page records registry status, phase, enrolment and named interventions.',
  },
];

export function trialsFor(slug: string): TrialRecord[] {
  return trials.filter((t) => t.compounds.includes(slug));
}

export function trialById(id: string): TrialRecord | undefined {
  return trials.find((t) => t.id === id);
}
