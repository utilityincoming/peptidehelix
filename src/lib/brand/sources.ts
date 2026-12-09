import * as M from './mark';

/** SVG sources, committed so dev and tests work without a build. */
export const brandSources: Record<string, string> = {
  'logo-mark.svg': M.markSvg('colour'),
  'logo-mono.svg': M.markSvg('mono'),
  'logo-reversed.svg': M.markSvg('reversed'),
  'logo-horizontal.svg': M.horizontalSvg('colour'),
  'logo-horizontal-reversed.svg': M.horizontalSvg('reversed'),
  'avatar.svg': M.avatarSvg(),
  'favicon.svg': M.favicon16Svg(),
  'favicon-32.svg': M.markSvg('colour'),
  'icon.svg': M.appIconSvg(),
  'icon-maskable.svg': M.maskableIconSvg(),
};
