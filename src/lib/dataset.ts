import { allCompounds, allFamilies } from './compounds';
import { coverageOf, type Coverage } from './coverage';

let cached: Promise<Coverage> | undefined;

/** Coverage of the dataset this build publishes. */
export function datasetCoverage(): Promise<Coverage> {
  cached ??= Promise.all([allCompounds(), allFamilies()])
    .then(([c, f]) => coverageOf(c.map((x) => x.data), f.map((x) => x.data)));
  return cached;
}
