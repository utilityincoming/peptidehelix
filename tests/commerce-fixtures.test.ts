import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { commerceSchema } from '../src/lib/schema';

describe('commerce fixtures', () => {
  it('fail-commerce-missing-coa fails schema', () => {
    const raw = parse(readFileSync(join(__dirname, '..', 'lint/scope/fixtures/fail-commerce-missing-coa.yaml'), 'utf8')) as { commerce: unknown };
    const parsed = commerceSchema.safeParse(raw.commerce);
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues.some((i) => i.path.join('.') === 'coa_url')).toBe(true);
  });
});
