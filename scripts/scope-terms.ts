/**
 * Banned-term list for the compliance guard. The site covers chemistry and
 * structure only. Patterns are case-insensitive and word-bounded.
 */
export const BANNED: { term: string; re: RegExp }[] = [
  ['dose', /\bdoses?\b|\bdosed\b/],
  ['dosing', /\bdosing\b/],
  ['dosage', /\bdosages?\b/],
  ['mg/kg', /\bmg\s*\/\s*kg\b/],
  ['mcg', /\bmcg\b/],
  ['IU per', /\bIU\s+per\b/],
  ['inject', /\binject(s|ed|ing|ion|ions|able)?\b/],
  ['cycle', /\bcycl(e|es|ed|ing)\b/],
  ['protocol', /\bprotocols?\b/],
  ['stack', /\bstack(s|ed|ing)?\b/],
  ['reconstitute', /\breconstitut\w*/],
  ['buy', /\b(buy|buying|purchase)\b/],
  ['price', /\bpric(e|es|ed|ing)\b/],
  ['vendor', /\bvendors?\b|\bsuppliers?\b/],
  ['discount', /\bdiscount\w*/],
  ['heals', /\bheal(s|ing|ed)?\b/],
  ['burns fat', /\bburns?\s+fat\b|\bfat[\s-]+burn\w*/],
  ['anti-aging', /\banti[\s-]?aging\b|\banti[\s-]?ageing\b/],
  ['weight loss', /\bweight[\s-]+loss\b/],
  ['cure', /\bcures?\b/],
].map(([term, re]) => ({ term: term as string, re: new RegExp((re as RegExp).source, 'gi') }));
