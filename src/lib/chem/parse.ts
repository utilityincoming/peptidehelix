import { RESIDUES } from './residues';

const TOKEN_RE = /\[[A-Za-z0-9]+\]|[A-Z]/g;

/** Split a sequence like "H[Aib]EGT" into residue tokens. Throws on unknown residues. */
export function tokenize(seq: string): string[] {
  const clean = seq.replace(/\s+/g, '');
  const tokens = clean.match(TOKEN_RE) ?? [];
  if (tokens.join('') !== clean) throw new Error('Sequence contains characters that are not residue codes');
  for (const t of tokens) if (!RESIDUES[t]) throw new Error(`Unknown residue "${t}"`);
  return tokens;
}

/** Like tokenize, but upper-cases one-letter input and returns an error instead of throwing. */
export function safeTokenize(seq: string): { tokens: string[] } | { error: string } {
  const normalised = seq.replace(/\s+/g, '').replace(/[a-z](?![^[]*\])/g, (c) => c.toUpperCase());
  try {
    const tokens = tokenize(normalised);
    if (tokens.length === 0) return { error: 'Enter a sequence' };
    return { tokens };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
