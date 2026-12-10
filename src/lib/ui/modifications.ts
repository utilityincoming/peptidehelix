import type { Compound } from '../schema';

type Modification = Compound['modifications'][number];

function priority(mod: Modification) {
  if (mod.type === 'deletion') return 2;
  const isPrimary = mod.type === 'substitution' || mod.type === 'lipidation' ||
    mod.residueLabel || mod.blocksSideChain || mod.blocksNTerm;
  return isPrimary ? 0 : 1;
}

/** Display groups only. Positions in deletion ranges belong to the parent peptide. */
export function modificationGroups(modifications: Modification[]) {
  const sorted = [...modifications].sort((a, b) =>
    priority(a) - priority(b) || (a.position ?? Infinity) - (b.position ?? Infinity));
  const groups: Modification[][] = [];
  for (const mod of sorted) {
    const previous = groups.at(-1)?.at(-1);
    if (mod.type === 'deletion' && previous?.type === 'deletion' &&
        previous.position !== null && mod.position === previous.position + 1) {
      groups[groups.length - 1].push(mod);
    } else {
      groups.push([mod]);
    }
  }
  return groups.map(group => {
    const first = group[0];
    let position = String(first.position ?? 'Terminal');
    let description = first.description;
    if (group.length > 1) {
      const end = group[group.length - 1].position;
      position = `${first.position}–${end}`;
      const sourceRange = `${first.position}-${end}`;
      description = description.includes(sourceRange)
        ? description.replace(sourceRange, position)
        : `Parent residues ${position} removed`;
    }
    const label = first.residueLabel
      ? `${first.residueLabel}${position} stereochemistry`
      : `${position} ${first.type}`;
    return {
      label, description, primary: priority(first) === 0,
      citations: [...new Map(group.map(m => [m.citation.url, m.citation])).values()],
    };
  });
}
