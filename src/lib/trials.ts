/**
 * Registry cross-links. The note records what was retrieved; the page does not
 * repeat outcome or efficacy wording from the registry title.
 */
export interface TrialRecord {
  id: string;
  compounds: string[];
  url: string;
  retrieved: string;
  note: string;
}

export const trials: TrialRecord[] = [
  {
    id: 'NCT07931599',
    compounds: ['semaglutide'],
    url: 'https://clinicaltrials.gov/study/NCT07931599',
    retrieved: '2026-12-17',
    note: 'ClinicalTrials.gov API v2 studies query AREA[InterventionName]semaglutide (pageSize 1) returned NCT07931599 on 2026-12-17.',
  },
];

export function trialsFor(slug: string): TrialRecord[] {
  return trials.filter((t) => t.compounds.includes(slug));
}

export function trialById(id: string): TrialRecord | undefined {
  return trials.find((t) => t.id === id);
}
