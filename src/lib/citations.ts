import type { Citation } from './schema';

/**
 * Citation format rules. Zod guarantees a citation is present and has an https URL; this checks that
 * the identifier is well formed for its source and that the URL opens that same identifier.
 * Nothing here opens the source: a passing citation is well formed, not proof of what the source says.
 */

/** Crossref's recommended DOI pattern, without trailing sentence punctuation. */
const DOI = /^10\.\d{4,9}\/[-._;()/:A-Za-z0-9<>]*[A-Za-z0-9)>]$/;
const PMID = /^[1-9]\d{0,7}$/;
const PDB = /^[0-9][A-Za-z0-9]{3}$/;
/** https://www.uniprot.org/help/accession_numbers */
const UNIPROT = /^([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2})$/;
/** "CID 56843331", optionally followed by a bracketed note. */
const PUBCHEM = /^CID ([1-9]\d*)( \([^)]+\))?$/;
const DRUGBANK = /^DB\d{5}$/;
const SET_ID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/;

function safeDecode(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}

/** Problems with one citation, or an empty list. */
export function citationErrors(c: Citation): string[] {
  const { source, id } = c;
  if (id.trim() === '' || id !== id.trim()) return [`${source} citation has a blank or padded id "${id}"`];
  let url: URL;
  try { url = new URL(c.url); } catch { return [`${source} ${id}: "${c.url}" is not a URL`]; }
  if (!url.href.startsWith('https://') || url.username || url.password || url.port) return [`${source} ${id}: expected a plain HTTPS source URL`];
  const path = safeDecode(url.pathname);
  const host = url.hostname.replace(/^www\./, '');
  const link = (ok: boolean) => (ok ? [] : [`${source} ${id}: link ${c.url} does not open this identifier`]);

  switch (source) {
    case 'doi':
      if (!DOI.test(id)) return [`malformed DOI "${id}"`];
      return link(host === 'doi.org' && path.toLowerCase() === `/${id.toLowerCase()}`);
    case 'pmid':
      if (!PMID.test(id)) return [`malformed PMID "${id}"`];
      return link(host === 'pubmed.ncbi.nlm.nih.gov' && path.replace(/\/$/, '') === `/${id}`);
    case 'pdb':
      if (!PDB.test(id)) return [`malformed PDB ID "${id}"`];
      return link(host === 'rcsb.org' && path.toUpperCase() === `/STRUCTURE/${id.toUpperCase()}`);
    case 'uniprot':
      if (!UNIPROT.test(id)) return [`malformed UniProt accession "${id}"`];
      return link(host === 'uniprot.org' && (path === `/uniprotkb/${id}` || path === `/uniprotkb/${id}/entry`));
    case 'pubchem': {
      const cid = id.match(PUBCHEM)?.[1];
      if (!cid) return [`malformed PubChem id "${id}" (expected "CID 12345")`];
      return link(host === 'pubchem.ncbi.nlm.nih.gov' && path === `/compound/${cid}`);
    }
    case 'drugbank':
      if (!DRUGBANK.test(id)) return [`malformed DrugBank id "${id}"`];
      return link((host === 'drugbank.com' || host.endsWith('.drugbank.com')) && path.endsWith(`/${id}`));
    case 'fda-label': {
      const linked = url.searchParams.get('setid')?.toLowerCase().match(SET_ID)?.[0];
      if (host !== 'dailymed.nlm.nih.gov' || !linked) return [`fda-label ${id}: link has no DailyMed set ID`];
      const named = id.toLowerCase().match(SET_ID)?.[0];
      return link(!named || named === linked);
    }
    case 'other': {
      const accession = id.match(/^ChEMBL (CHEMBL\d+)$/)?.[1];
      if (accession) return link(url.hostname === 'www.ebi.ac.uk' && [
        `/chembl/compound_report_card/${accession}/`, `/chembl/web_components/explore/compound/${accession}`,
      ].includes(path));
      if (host === 'doi.org') return [`${id}: use the DOI source type for a DOI link`];
      return [];
    }
  }
}

export interface LocatedCitation { path: string; citation: Citation }

/** Every citation object anywhere in a record, with the field it sits in. */
export function collectCitations(value: unknown, path = ''): LocatedCitation[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => collectCitations(v, `${path}[${i}]`));
  if (value === null || typeof value !== 'object') return [];
  const o = value as Record<string, unknown>;
  if (typeof o.source === 'string' && typeof o.id === 'string' && typeof o.url === 'string') {
    return [{ path, citation: o as unknown as Citation }];
  }
  return Object.entries(o).flatMap(([k, v]) => collectCitations(v, path ? `${path}.${k}` : k));
}
