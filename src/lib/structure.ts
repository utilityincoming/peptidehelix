import type { Compound } from './schema';

export const WHEEL_MAX = 36;
export const hasWheel = (c: Compound, length: number) => c.helix.relevant && length <= WHEEL_MAX;

export type StructureState = 'experimental' | 'predicted' | 'sequence' | 'none';

export const LABEL: Record<StructureState, string> = {
  experimental: 'Experimental (PDB {pdb})',
  predicted: 'Predicted ({model}, {confidence})',
  sequence: 'Sequence only',
  none: 'No structure available',
};
export const MARKER: Record<StructureState, string> = {
  experimental: '●', predicted: '◐', sequence: '·', none: '○',
};
export const states = Object.keys(LABEL) as StructureState[];

export interface StructureExtra { pdb?: string; model?: string; confidence?: string }

export function label(state: StructureState, extra: StructureExtra = {}): string {
  if (!Object.hasOwn(LABEL, state)) throw new Error(`Unknown structure state: ${state}`);
  return LABEL[state].replace(/\{(\w+)\}/g, (_, key: keyof StructureExtra) => {
    const value = extra[key]?.trim();
    if (!value) throw new Error(`${state} structure requires ${key}`);
    return value;
  });
}

/** Translate the stored source, including sequence-only records, at the display boundary. */
export function structureProps(s: Compound['structure']): StructureExtra & { state: StructureState } {
  switch (s.source) {
    case 'pdb': return { state: 'experimental', pdb: s.id };
    case 'predicted': return { state: 'predicted', model: s.model, confidence: s.confidence };
    case 'none': return { state: s.sequenceOnly ? 'sequence' : 'none' };
  }
}

export function structureLabel(s: Compound['structure']): string {
  const props = structureProps(s);
  return label(props.state, props);
}
