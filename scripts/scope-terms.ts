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
  ['vendor', /\bvendors?\b|\bsuppliers?\b/],
  ['heals', /\bheal(s|ing|ed)?\b/],
  ['burns fat', /\bburns?\s+fat\b|\bfat[\s-]+burn\w*/],
  ['anti-aging', /\banti[\s-]?aging\b|\banti[\s-]?ageing\b/],
  ['weight loss', /\bweight[\s-]+loss\b/],
  ['cure', /\bcures?\b/],
  ['route', /\b(subcutaneous(ly)?|intramuscular(ly)?|intranasal(ly)?)\b/],
  ['frequency', /\b(once|twice)\s+(a\s+)?(daily|weekly|day|week)\b|\btimes\s+(a|per)\s+(day|week)\b/],
  ['efficacy', /\b(supports|promotes|proven\s+to)\b/],
  ['best peptide for', /\bbest\s+peptides?\s+for\b/],
  ['affiliate', /\baffiliate\w*/],
].map(([term, re]) => ({ term: term as string, re: new RegExp((re as RegExp).source, 'gi') }));

/**
 * Commerce terms: banned in prose. A `commerce:` YAML block or a `commerce:start` / `commerce:end`
 * region is the marked exception the fixtures use to prove the ban. Compound records do not sell.
 */
export const COMMERCE: { term: string; re: RegExp }[] = [
  ['buy', /\b(buy|buying|purchase)\b/],
  ['price', /\bpric(e|es|ed|ing)\b/],
  ['discount', /\bdiscount\w*/],
  ['in stock', /\b(in|out\s+of)\s+stock\b/],
  ['certificate of analysis', /\bcertificate\s+of\s+analysis\b|\bCoA\b/],
].map(([term, re]) => ({ term: term as string, re: new RegExp((re as RegExp).source, 'gi') }));
