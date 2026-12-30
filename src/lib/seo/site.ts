/** Sitewide identity used by meta tags, JSON-LD, the sitemap and llms.txt. */
export const SITE_URL = 'https://peptidehelix.com';
export const SITE_NAME = 'PeptideHelix';
/** Shown in the footer, so the Organization description matches visible text. */
export const SITE_DESCRIPTION =
  'A non-commercial atlas of peptide sequences, PDB structures, helical wheels and computed properties. Each record links to its sources and lists known gaps.';
export const DISCLAIMER = 'For research and education, not medical advice.';
export const MAINTAINER = 'PeptideHelix maintainer';
export const CONTACT_EMAIL = 'maintainer@peptidehelix.com';

/** Licence for the compiled data and text. Source records, code, and the name and mark are not covered. */
export const DATA_LICENSE = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' } as const;

/** Stable JSON-LD node ids. Never change these once published. */
export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

/**
 * Official profiles of PeptideHelix on other sites, for Organization.sameAs.
 * Deliberately empty: add a URL only once the profile exists and is controlled by the site owner.
 */
export const ORG_SAME_AS: string[] = [];

export const abs = (path: string): string => new URL(path, SITE_URL).href;
