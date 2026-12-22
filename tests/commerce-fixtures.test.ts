import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import checkout from '../api/checkout';
import { commerceSchema } from '../src/lib/schema';

const variant = { sku: 'X-1MG', label: '1 mg', price: { amount: 1, currency: 'USD' } };
const documented = {
  status: 'in_stock', variant, coa_url: 'https://example.com/lot-1.pdf',
  batch_lot: 'LOT-1', purity_pct: '99.1', test_lab: 'Example Laboratory', tested_on: '2026-01-02',
};
const failing = (k: unknown) => {
  const r = commerceSchema.safeParse(k);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('commerce fixtures', () => {
  it('fail-commerce-missing-coa fails schema', () => {
    const raw = parse(readFileSync(join(__dirname, '..', 'lint/scope/fixtures/fail-commerce-missing-coa.yaml'), 'utf8')) as { commerce: unknown };
    expect(commerceSchema.safeParse(raw.commerce).success).toBe(false);
    const { status, variant: v } = raw.commerce as { status: string; variant: { price: { amount: number } } };
    expect(failing({ ...documented, status, variant: v, coa_url: undefined })).toEqual(['coa_url']);
  });
});

describe('in_stock needs a documented lot', () => {
  it('accepts a complete lot, and an undocumented item only when out of stock', () => {
    expect(failing(documented)).toEqual([]);
    expect(failing({ status: 'out_of_stock', variant })).toEqual([]);
    expect(failing({ status: 'in_stock', variant })).toEqual(['coa_url', 'batch_lot', 'purity_pct', 'test_lab', 'tested_on']);
  });
  it('rejects placeholders and a certificate link that is a page', () => {
    for (const field of ['batch_lot', 'purity_pct', 'test_lab', 'tested_on']) {
      expect(failing({ ...documented, [field]: 'not on file' })).toContain(field);
      expect(failing({ ...documented, status: 'out_of_stock', [field]: 'not on file' })).toContain(field);
    }
    expect(failing({ ...documented, coa_url: 'https://peptidehelix.com/compounds/bpc-157#coa' })).toContain('coa_url');
  });
});

describe('checkout', () => {
  it('refuses both items: 400 when no longer listed, 409 when listed without a documented lot', async () => {
    for (const [slug, sku] of [['bpc-157', 'BPC157-5MG'], ['ghk-cu', 'GHKCU-50MG']]) {
      const record = parse(readFileSync(join(__dirname, `../src/content/compounds/${slug}.yaml`), 'utf8')) as { commerce?: { status: string } };
      if (record.commerce?.status === 'in_stock') continue;
      let code = 0;
      await checkout({ method: 'POST', body: { sku } }, { status: (c) => { code = c; return { json: () => {} }; }, redirect: (c) => { code = c; } });
      expect(code, sku).toBe(record.commerce ? 409 : 400);
    }
  });
});
