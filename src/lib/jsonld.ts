import type { Compound } from './schema';
import type { Derived } from './compound';

/**
 * schema.org MolecularEntity for a compound page. Only computed or cited
 * values; sameAs lists the cited database records.
 */
export function compoundJsonLd(c: Compound, d: Derived, url: string, description: string): Record<string, unknown> {
  const sameAs = [...new Set(c.references.filter((r) => ['pubchem', 'uniprot', 'pdb'].includes(r.source)).map((r) => r.url))];
  return {
    '@context': 'https://schema.org',
    '@type': 'MolecularEntity',
    '@id': url,
    url,
    name: c.name,
    ...(c.aliases.length ? { alternateName: c.aliases } : {}),
    description,
    molecularFormula: d.formulaString,
    molecularWeight: { '@type': 'QuantitativeValue', value: Number(d.average.toFixed(2)), unitCode: 'D43', unitText: 'Da' },
    monoisotopicMolecularWeight: { '@type': 'QuantitativeValue', value: Number(d.monoisotopic.toFixed(4)), unitCode: 'D43', unitText: 'Da' },
    ...(sameAs.length ? { sameAs } : {}),
  };
}
