import { strToU8, zipSync } from 'fflate';
import releases from '../../lib/pdb-releases.json';
import { SITE_URL, DISCLAIMER } from '../../lib/seo/site';
import { alignmentCsv, propertiesCsv, bibliographyText, type Research } from '../../lib/ui/research-data';
import { figureFile } from '../../lib/ui/research-figure';

export async function researchBundle(data: Research) {
  const files: Record<string, Uint8Array> = {};
  const bibliography = new Map(data.bibliography.map(ref => [ref.url, ref]));
  const records = [];
  for (const { plate } of data.rows) {
    const { pdb, structurePath, slug } = plate;
    const entry = releases.find(r => r.id === pdb?.id);
    if (pdb && (!entry || !structurePath)) throw new Error('Missing PDB provenance for ' + slug);
    if (pdb) bibliography.set(pdb.url, { label: 'PDB ' + pdb.id, url: pdb.url });
    if (entry?.publication) {
      const url = 'https://doi.org/' + entry.publication.doi;
      bibliography.set(url, { label: 'DOI ' + entry.publication.doi, url });
    }
    let file = null;
    if (structurePath) {
      const url = new URL(structurePath, location.origin);
      if (url.origin !== location.origin || !url.pathname.startsWith('/structures/')) throw new Error('Invalid structure path');
      file = url.pathname.slice(1);
      if (!files[file]) {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Missing structure file');
        files[file] = new Uint8Array(await response.arrayBuffer());
      }
      if (pdb) {
        // Bind the downloaded bytes to the exact extract used to compute Cα coverage.
        const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(files[file]));
        const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
        if (hex !== pdb.sha256) throw new Error('Coordinate mismatch for ' + slug);
      } else if (!/^(ATOM {2}|HETATM)/m.test(new TextDecoder().decode(files[file]))) {
        throw new Error('Missing coordinates');
      }
    }
    records.push({
      slug, name: plate.data.name, updated: plate.updated, url: SITE_URL + '/compounds/' + slug,
      structure: plate.facts.structure, note: plate.structureNote, file, source: plate.facts.sources.structure,
      pdb: pdb ?? null, release: entry?.release ?? null, primaryPublication: entry?.publication ?? null,
    });
  }
  const report = { ...data, bibliography: [...bibliography.values()] };
  files['manifest.json'] = strToU8(JSON.stringify({
    comparison: data.url, focus: data.focus, reference: records[0].slug, records,
    methodology: SITE_URL + '/methodology', scope: DISCLAIMER,
    notes: 'Coordinate files are viewer extracts. Cα coverage does not imply that modifications are resolved. Null publication fields indicate unavailable or inapplicable PDB metadata.',
  }, null, 2));
  files['comparison.svg'] = new Uint8Array(await (await figureFile(report, false)).arrayBuffer());
  files['alignment.csv'] = strToU8(alignmentCsv(data));
  files['properties.csv'] = strToU8(propertiesCsv(data));
  files['references.bib'] = strToU8(bibliographyText(report, 'bib'));
  files['references.ris'] = strToU8(bibliographyText(report, 'ris'));
  return new Blob([new Uint8Array(zipSync(files))], { type: 'application/zip' });
}
