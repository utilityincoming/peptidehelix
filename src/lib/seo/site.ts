/** Sitewide identity used by meta tags, JSON-LD, the sitemap and llms.txt. */
export const SITE_URL = 'https://peptidehelix.com';
export const SITE_NAME = 'PeptideHelix';
/** Same wording as the footer, so the Organization description matches visible text. */
export const SITE_DESCRIPTION =
  'A structure-first reference for research peptides: 3D models, helical wheels and residue-level properties computed from cited sequences.';
export const DISCLAIMER = 'Written for research and education.';
export const MAINTAINER = 'PeptideHelix maintainer';
export const CONTACT_EMAIL = 'maintainer@peptidehelix.com';

/** Stable JSON-LD node ids. Never change these once published. */
export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

/**
 * Official profiles of PeptideHelix on other sites, for Organization.sameAs.
 * Deliberately empty: add a URL only once the profile exists and is controlled by the site owner.
 */
export const ORG_SAME_AS: string[] = [];

export const abs = (path: string): string => new URL(path, SITE_URL).href;
