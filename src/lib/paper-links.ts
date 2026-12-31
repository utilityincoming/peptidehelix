import releases from './pdb-releases.json';

// Keep the original first-release anchors, including for papers covering several entries.
export function paperHref(doi: string) {
  const entry = releases.find(r => r.publication?.doi.toLowerCase() === doi.toLowerCase());
  if (!entry) throw new Error('Missing PDB release for ' + doi);
  return '/literature#paper-' + entry.id;
}
