import { tokenize } from './chem/parse';
import { structureProps } from './structure';
import { classIds } from './classes';
import { collectCitations } from './citations';
import type { CompoundEntry } from './compounds';
import { plateLabel } from './plate';

/** Filter value for a receptor target: one token, because data attributes are space-separated lists. */
export const targetValue = (target: string) => target.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** The data attributes the atlas filters read from each card. */
export function facetsOf({ data: c }: CompoundEntry) {
  const length = tokenize(c.sequence).length;
  return {
    length: length <= 10 ? 'short' : length <= 20 ? 'medium' : length <= 30 ? 'long' : 'over30',
    family: c.family ?? 'other',
    receptor: c.receptorProfile?.targets.map(targetValue).join(' ') ?? 'none',
    structure: structureProps(c.structure).state,
    chemistry: classIds(c).join(' '),
    search: [
      c.name, ...c.aliases, c.class, c.sequence, ...(c.receptorProfile?.targets ?? []),
      c.plate !== undefined ? plateLabel(c.plate) : '',
      ...new Set(collectCitations(c).map((x) => x.citation.id)),
    ].join(' '),
  };
}
