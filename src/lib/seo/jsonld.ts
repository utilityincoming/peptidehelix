import type { Compound } from '../schema';
import type { Derived } from '../compound';
import { ORG_ID, ORG_SAME_AS, SITE_DESCRIPTION, SITE_NAME, SITE_URL, WEBSITE_ID, abs } from './site';

type Node = Record<string, unknown>;
export interface Crumb { name: string; path: string }

/** Sitewide publisher. Only facts shown on the site; sameAs only when real profiles exist. */
export function organizationNode(): Node {
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    description: SITE_DESCRIPTION,
    logo: { '@type': 'ImageObject', url: abs('/icon-512.png'), width: 512, height: 512 },
    ...(ORG_SAME_AS.length ? { sameAs: ORG_SAME_AS } : {}),
  };
}

export function websiteNode(): Node {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    description: SITE_DESCRIPTION,
    inLanguage: 'en',
    publisher: { '@id': ORG_ID },
  };
}

export function breadcrumbNode(pageUrl: string, crumbs: Crumb[]): Node {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${pageUrl}#breadcrumb`,
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.path) })),
  };
}

export interface PageNodeInput {
  type: 'WebPage' | 'CollectionPage' | 'AboutPage';
  url: string;
  name: string;
  description: string;
  image: string;
  hasBreadcrumb: boolean;
  /** @id of the entity the page is about (e.g. a compound's MolecularEntity). */
  mainEntityId?: string;
  /** @ids of entities the page is about, when it has no single main entity (e.g. a comparison). */
  aboutIds?: string[];
  dateModified?: string | null;
}

export function webPageNode(p: PageNodeInput): Node {
  return {
    '@type': p.type,
    '@id': p.url,
    url: p.url,
    name: p.name,
    description: p.description,
    inLanguage: 'en',
    isPartOf: { '@id': WEBSITE_ID },
    publisher: { '@id': ORG_ID },
    primaryImageOfPage: { '@type': 'ImageObject', url: p.image },
    ...(p.hasBreadcrumb ? { breadcrumb: { '@id': `${p.url}#breadcrumb` } } : {}),
    ...(p.mainEntityId ? { mainEntity: { '@id': p.mainEntityId }, about: { '@id': p.mainEntityId } } : {}),
    ...(!p.mainEntityId && p.aboutIds?.length ? { about: p.aboutIds.map((id) => ({ '@id': id })) } : {}),
    ...(p.dateModified ? { dateModified: p.dateModified } : {}),
  };
}

/** One @graph per page, with the sitewide nodes first. */
export function graph(nodes: Node[]): Node {
  return { '@context': 'https://schema.org', '@graph': nodes };
}

/** Serialise for a <script type="application/ld+json"> data block; `<` escaped so text cannot close the tag. */
export const serializeJsonLd = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c');

export const moleculeId = (pageUrl: string) => `${pageUrl}#molecule`;

/**
 * schema.org MolecularEntity for a compound page. Only computed or cited
 * values; sameAs lists the cited database records.
 */
export function compoundJsonLd(c: Compound, d: Derived, url: string, description: string): Node {
  const sameAs = [...new Set(c.references.filter((r) => r.source === 'pubchem').map((r) => r.url))];
  return {
    '@type': 'MolecularEntity',
    '@id': moleculeId(url),
    url,
    name: c.name,
    ...(c.aliases.length ? { alternateName: c.aliases } : {}),
    description,
    hasRepresentation: { '@type': 'PropertyValue', name: 'Amino acid sequence', value: c.sequence },
    subjectOf: [...new Set([
      c.sequenceCitation.url,
      ...c.references.filter(r => r.source === 'uniprot' || r.source === 'pdb').map(r => r.url),
      ...(c.structure.source === 'pdb' ? [`https://www.rcsb.org/structure/${c.structure.id}`, c.structure.citation.url] : []),
    ])].map(source => ({ '@type': 'CreativeWork', url: source })),
    molecularFormula: d.formulaString,
    molecularWeight: { '@type': 'QuantitativeValue', value: Number(d.average.toFixed(2)), unitCode: 'D43', unitText: 'Da' },
    monoisotopicMolecularWeight: { '@type': 'QuantitativeValue', value: Number(d.monoisotopic.toFixed(4)), unitCode: 'D43', unitText: 'Da' },
    ...(sameAs.length ? { sameAs } : {}),
  };
}

// commerce:start
/** Product node with offers, only for compounds that carry a `commerce` record. */
export function productJsonLd(c: Compound, url: string): Node | null {
  const k = c.commerce;
  if (!k) return null;
  const availability = { in_stock: 'InStock', out_of_stock: 'OutOfStock', preorder: 'PreOrder' }[k.availability];
  return {
    '@type': 'Product',
    '@id': `${url}#product`,
    name: `${c.name} (${k.size})`,
    about: { '@id': moleculeId(url) },
    offers: { '@type': 'Offer', url, price: k.price.amount.toFixed(2), priceCurrency: k.price.currency, availability: `https://schema.org/${availability}` },
  };
}
// commerce:end

/** ItemList of compound pages, in the order the page lists them. */
export function compoundListNode(id: string, items: { name: string; path: string }[]): Node {
  return {
    '@type': 'ItemList',
    '@id': id,
    numberOfItems: items.length,
    itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: abs(x.path) })),
  };
}
