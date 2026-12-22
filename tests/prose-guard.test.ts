import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scanFile, summary, type Config } from '../scripts/check-prose';

const root = join(__dirname, '..');
const cfg: Config = JSON.parse(readFileSync(join(root, 'ruo.rules.json'), 'utf8'));
const record = 'src/content/compounds/x.yaml';
const page = 'src/pages/compounds/x.astro';
const ids = (rel: string, text: string) => scanFile(rel, text, cfg).map((h) => h.ruleId);

describe('prose guard', () => {
  it('keeps every out-of-scope rule an error on every surface', () => {
    for (const id of ['dose-explicit', 'route', 'frequency', 'cycle', 'vendor-comparison', 'affiliate']) {
      expect(cfg.rules.find((r) => r.id === id)).toMatchObject({ scope: 'global', severity: 'error' });
    }
    expect(ids('src/components/CommercePanel.astro', '<!-- commerce:start -->\n<p data-ruo="panel">5 mg/day, orally, once weekly</p>')).toEqual(['dose-explicit', 'route', 'frequency']);
  });

  it('errors on the route and efficacy fixtures of the scope check', () => {
    for (const f of readdirSync(join(root, 'lint/scope/fixtures')).filter((n) => /fail-(route|prose-efficacy)/.test(n))) {
      const hits = scanFile(record, readFileSync(join(root, 'lint/scope/fixtures', f), 'utf8'), cfg);
      expect(hits.some((h) => h.severity === 'error'), f).toBe(true);
    }
  });

  it('looks for a citation inside the same record entry, not the next one', () => {
    const cited = 'mass:\n  value: 3483 Da\n  citation:\n    url: https://doi.org/10.1/x';
    const other = 'notes:\n  - Weighs 3483 Da.\n  - See PMID 1.';
    expect(ids(record, cited)).toEqual([]);
    expect(ids(record, other)).toEqual(['uncited-value']);
    expect(ids(page, '<p>Mass 3483 Da, <a href="https://doi.org/10.1/x">source</a></p>')).toEqual([]);
  });

  it('checks the research-use label once, in the product panel', () => {
    expect(ids('src/components/CommercePanel.astro', '<section></section>')).toEqual(['ruo-disclaimer']);
    expect(ids('src/components/CommercePanel.astro', '<p data-ruo="panel">x</p>\n<p>y</p>')).toEqual([]);
    expect(ids(page, '<p>text</p>')).toEqual([]);
  });

  it('ignores code and the commerce block for reference-only rules', () => {
    expect(ids(page, '---\nconst price = 1;\n---\n<script>const price = 2;</script>\n<p>text</p>')).toEqual([]);
    expect(ids(record, 'commerce:\n  price:\n    currency: USD\nsummary: The price is here.')).toEqual(['price-leak']);
  });

  it('accepts a pragma only with a reason, and only for the next line', () => {
    const line = '<p>once weekly</p>';
    expect(ids(page, `<!-- ruo:ignore-next-line -->\n${line}`)).toEqual(['frequency']);
    expect(ids(page, `<!-- ruo:ignore-next-line -- quoted title -->\n${line}\n${line}`)).toEqual(['frequency']);
    expect(ids(page, `<!-- ruo:allow frequency -->\n${line}`)).toEqual(['frequency']);
    expect(ids(page, `<!-- ruo:allow frequency -- quoted title -->\n${line}`)).toEqual([]);
  });

  it('writes a summary the workflow can find again', () => {
    expect(summary([], 'report')).toContain('<!-- ruo-report -->');
    expect(summary(scanFile(record, 'summary: Taken orally.', cfg), 'block')).toContain('1 error(s)');
  });
});
