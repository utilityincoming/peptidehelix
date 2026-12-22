import { checkDataset, type Issue } from './integrity';
import { DEMO_FAMILY, DEMO_SLUG, type Rule } from './rules';
import type { Family } from './schema';

type Raw = { slug: string; data: unknown };

/** Run the real checker over a copy of the dataset with one rule broken, and return its errors. */
export function demonstrate(rule: Rule, records: Raw[], families: Raw[]): Issue[] {
  const rs = structuredClone(records), fs = structuredClone(families);
  rule.breakRecord?.(rs.find((r) => r.slug === DEMO_SLUG)!.data);
  rule.breakFamily?.(fs.find((f) => f.slug === DEMO_FAMILY)!.data as Family);
  return checkDataset(rs, fs).errors;
}
