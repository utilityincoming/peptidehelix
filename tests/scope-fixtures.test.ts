import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scan } from '../scripts/scope-scan';

const dir = join(__dirname, '..', 'lint', 'scope', 'fixtures');
describe('scope lint fixtures', () => {
  for (const f of readdirSync(dir)) {
    it(f, () => {
      const hits = scan(`src/content/compounds/${f}`, readFileSync(join(dir, f), 'utf8'));
      if (f.startsWith('fail-')) expect(hits.length).toBeGreaterThan(0);
      else expect(hits).toEqual([]);
    });
  }
});
