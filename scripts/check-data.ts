/**
 * Data integrity gate. Run before every build (npm "prebuild") and in CI.
 * Exits 1 on any error; prints warnings (mass deviations > 0.05%) without failing.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { parse } from 'yaml';
import { dateOnly, lastModified } from '../src/lib/seo/lastmod';
import { literature } from '../src/lib/literature';
import { auditCitations } from '../src/lib/citation-audit';
import { timelineEntries, timelineMembers } from '../src/lib/timeline';
import { checkDataset } from '../src/lib/integrity';
import { derive, structureFile } from '../src/lib/compound';
import { modelDifferences } from '../src/lib/prose';
import { SITE_URL } from '../src/lib/seo/site';
import { checkPlates, type PlateLock } from '../src/lib/plate';

const dir = join(process.cwd(), 'src/content/compounds');
const raw = readdirSync(dir)
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => ({ slug: basename(f, '.yaml'), data: parse(readFileSync(join(dir, f), 'utf8')) }));

const fdir = join(process.cwd(), 'src/content/families');
const families = readdirSync(fdir)
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => ({ slug: basename(f, '.yaml'), data: parse(readFileSync(join(fdir, f), 'utf8')) }));

const report = checkDataset(raw, families);
const lock = JSON.parse(readFileSync(join(process.cwd(), 'plates.lock.json'), 'utf8')) as PlateLock;
report.errors.push(...checkPlates(report.compounds.map((c) => ({ slug: c.slug, plate: c.data.plate })), lock));
for (const { slug, data } of report.compounds) {
  const modified = lastModified([`src/content/compounds/${slug}.yaml`]);
  if (modified && dateOnly(modified) > data.lastUpdated) {
    report.warnings.push({ slug, message: `Git change on ${dateOnly(modified)} is newer than lastUpdated (${data.lastUpdated})` });
  }
  const d = derive(data);
  console.log(`  ${slug.padEnd(14)} ${d.formulaString.padEnd(18)} avg ${d.average.toFixed(3)}  mono ${d.monoisotopic.toFixed(4)}`);
}
for (const { slug, data } of report.compounds) {
  const url = data.commerce?.coa_url && new URL(data.commerce.coa_url);
  if (url && url.origin === SITE_URL && !existsSync(join(process.cwd(), 'public', decodeURIComponent(url.pathname)))) {
    report.errors.push({ slug, message: `certificate ${url.pathname} is not in public/` });
  }
}
for (const { slug, data } of report.compounds) {
  const file = data.structure.source === 'pdb' ? structureFile(data.structure) : null;
  if (!file) continue;
  const path = join(process.cwd(), 'public', file);
  if (!existsSync(path)) { report.errors.push({ slug, message: `structure file ${file} is not in public/` }); continue; }
  const differences = modelDifferences(data, readFileSync(path, 'utf8'));
  if (differences.length && !data.prose.structureCaveat) {
    report.errors.push({ slug, message: `prose.structureCaveat: required, the PDB model differs from the compound (${differences.join('; ')})` });
  }
}
try {
  const papers = literature();
  const entries = timelineEntries(timelineMembers(report.compounds));
  const missing = entries.filter(e => !e.publication).map(e => e.id);
  console.log('Structural literature: ' + papers.length + ' papers across ' + entries.length
    + ' PDB entries. Unlisted primary papers: ' + (missing.join(', ') || 'none'));
  const audit = auditCitations();
  console.log('Citation audit: ' + audit.results.length + ' PDB entries against RCSB metadata of ' + audit.checked
    + '. Recorded discrepancies: ' + (audit.discrepancies.map(d => d.id + ' ' + d.field).join(', ') || 'none'));
} catch (error) {
  report.errors.push({ slug: 'structural literature', message: String(error) });
}

for (const w of report.warnings) console.warn(`WARN  ${w.slug}: ${w.message}`);
for (const e of report.errors) console.error(`ERROR ${e.slug}: ${e.message}`);
if (report.errors.length) {
  console.error(`\nData check failed with ${report.errors.length} error(s).`);
  process.exit(1);
}
console.log(`Data check passed (${raw.length} compounds, ${report.warnings.length} warning(s)).`);
