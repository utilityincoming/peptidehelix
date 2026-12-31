/** Validators for search text and compare selections. Kept free of chemistry imports: every page loads them. */

export const MAX_QUERY = 100;
export const MAX_COMPARE = 4;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Accept only a key present in this exact alignment, including insertion columns. */
export function parseSite(input: string | null, columns: readonly { key: string }[]): number {
  return input ? columns.findIndex(column => column.key === input) : -1;
}

/** Compound links use the row's own residue number, never the alignment index. */
export function parseResidue(value: string | null): number | undefined {
  return value && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : undefined;
}

/** Search text: a single line, no control characters, at most MAX_QUERY characters. */
export function parseQuery(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY);
}

/**
 * A comma-separated compare selection from the URL or session storage: well-formed slugs, no
 * repeats, at most four, and only known compounds when `known` is given.
 */
export function parseCompareIds(input: unknown, known?: { has(id: string): boolean }): string[] {
  if (typeof input !== 'string' || input.length > 1024) return [];
  const ids = input.split(',').filter((id) => SLUG.test(id) && (!known || known.has(id)));
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}

/** Carry only the ordered selection and a canonical alignment key between views.
 * Compare checks that the key exists in the restored alignment before using it. */
export function selectionQuery(ids: string[], site: string | null) {
  if (!ids.length) return '';
  const focus = ids.length > 1 && site && /^r\d{4}(?:i\d{3,4})?$/.test(site) ? '&site=' + site : '';
  return '?ids=' + ids.join(',') + focus;
}
