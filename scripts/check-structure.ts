import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { label, states, type StructureState } from '../src/lib/structure';

function attr(tag: string, key: string) {
  return tag.match(new RegExp('\\s' + key + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'))?.slice(1).find(v => v !== undefined);
}

// Check authoring mistakes even in conditional templates, then verify resolved props in dist.
export function checkStructure(path: string, text: string) {
  const html = path.endsWith('.html') && !path.startsWith('src/');
  const errors: string[] = [];
  if (!html && /deposited/i.test(text)) errors.push('retired structure wording');
  const component = path.endsWith('StructureBadge.astro');
  if (!html && !component) {
    const manualBadge = /class(?:Name)?\s*=\s*['"][^'"]*\bbadge\b[^'"]*['"][^>]*>[^<]*(?:structure|pdb|predicted|experimental)/i;
    const manualLabel = /<[^>]+>\s*\{(?:structureLabel|LABEL\[|MARKER\[)/;
    const hardcoded = /[●◐○]|\b(?:Experimental \(PDB |Predicted \(|Sequence only\b|No structure available)/;
    if (manualBadge.test(text) || manualLabel.test(text) || (/\.(astro|html|mdx)$/.test(path) && hardcoded.test(text))) {
      errors.push('use StructureBadge for structure markup');
    }
  }
  for (const [tag] of text.matchAll(/<[a-z][^<>]*>/gi)) {
    const badge = /\b(?:structure|provenance)[-_]?(?:badge|tag|chip|pill|status|label)\b/i.test(attr(tag, 'class') ?? '');
    const state = attr(tag, 'data-structure') ?? (/\sdata-structure(?=[\s/>])/.test(tag) ? '' : undefined);
    if (!html && !component && (badge || /<ProvenanceBadge\b/.test(tag))) errors.push('use StructureBadge');
    if (!html && /<StructureBadge\b/.test(tag) && attr(tag, 'state') === 'experimental' && !attr(tag, 'pdb')?.trim()) errors.push('missing pdb');
    if (html && badge && !state) errors.push('structure badge without a state');
    if (state === undefined || (!html && state.startsWith('{'))) continue;
    if (!states.includes(state as StructureState)) {
      errors.push('invalid data-structure: ' + state);
    } else if (html && badge) {
      try {
        const expected = label(state as StructureState, {
          pdb: attr(tag, 'data-pdb'), model: attr(tag, 'data-model'), confidence: attr(tag, 'data-confidence'),
        });
        if (attr(tag, 'aria-label') !== expected || attr(tag, 'role') !== 'img') errors.push('incorrect accessible label: ' + expected);
      } catch (error) { errors.push(String(error)); }
    } else if (!/\sdata-plate[=\s>]/.test(tag)) errors.push('use StructureBadge outside atlas filter data');
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const root of ['src', 'dist']) {
    for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || (root === 'dist' && !entry.name.endsWith('.html'))) continue;
      const path = join(entry.parentPath, entry.name);
      for (const error of checkStructure(path, readFileSync(path, 'utf8'))) {
        console.error(path, error);
        process.exitCode = 1;
      }
    }
  }
}
