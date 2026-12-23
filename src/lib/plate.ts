/**
 * Plate numbers: an editorial catalogue index (not chemistry, so no citation).
 * Every compound is a numbered specimen plate; numbers are locked in plates.lock.json.
 */

/** "014" for 14. */
export const plateDigits = (n: number): string => String(n).padStart(3, '0');

/**
 * Plate label. `stamp` → "No.014" (inside the numbered stamp); `prose` → "Plate 014".
 */
export function plateLabel(n: number, style: 'stamp' | 'prose' = 'prose'): string {
  if (!Number.isInteger(n) || n < 1 || n > 999) throw new RangeError(`plate number out of range: ${n}`);
  return style === 'stamp' ? `No.${plateDigits(n)}` : `Plate ${plateDigits(n)}`;
}

/** Alt text for a compound's link-preview image: "Plate 012 · Semaglutide". */
export const plateAlt = (c: { plate?: number; name: string }): string =>
  c.plate === undefined ? c.name : `${plateLabel(c.plate)} · ${c.name}`;

export interface PlateLock { plates: Record<string, string> }

/**
 * Check compound plate numbers against the lock. Returns error messages keyed by slug.
 *  - plate numbers are unique;
 *  - a locked number belongs to exactly the slug it was locked to (never reassigned);
 *  - a locked slug keeps its number (never renumbered);
 *  - every assigned number is in the lock (so it is locked before it ships).
 */
export function checkPlates(
  compounds: { slug: string; plate?: number }[],
  lock: PlateLock,
): { slug: string; message: string }[] {
  const errors: { slug: string; message: string }[] = [];
  const lockByNum = new Map<number, string>();
  const lockBySlug = new Map<string, number>();
  for (const [k, slug] of Object.entries(lock.plates)) {
    const n = Number(k);
    if (!/^\d{3}$/.test(k) || !Number.isInteger(n) || n < 1) {
      errors.push({ slug: 'plates.lock', message: `invalid plate key "${k}" (expected three digits)` });
      continue;
    }
    if (lockBySlug.has(slug)) errors.push({ slug, message: `locked to two plates (${plateDigits(lockBySlug.get(slug)!)} and ${k})` });
    lockByNum.set(n, slug);
    lockBySlug.set(slug, n);
  }
  const seen = new Map<number, string>();
  for (const { slug, plate } of compounds) {
    if (plate === undefined) continue;
    const label = plateDigits(plate);
    if (seen.has(plate)) errors.push({ slug, message: `plate ${label} already used by ${seen.get(plate)}` });
    seen.set(plate, slug);
    const owner = lockByNum.get(plate);
    if (owner === undefined) errors.push({ slug, message: `plate ${label} is not in plates.lock.json; add "${label}": "${slug}"` });
    else if (owner !== slug) errors.push({ slug, message: `plate ${label} is locked to ${owner}; locked numbers are never reassigned` });
    const locked = lockBySlug.get(slug);
    if (locked !== undefined && locked !== plate) errors.push({ slug, message: `locked as plate ${plateDigits(locked)}, now ${label}; plates are never renumbered` });
  }
  for (const [slug, n] of lockBySlug) {
    const c = compounds.find((x) => x.slug === slug);
    if (c && c.plate === undefined) errors.push({ slug, message: `locked as plate ${plateDigits(n)} but has no plate number` });
  }
  return errors;
}
