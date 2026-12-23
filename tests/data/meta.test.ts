import { describe, expect, it } from 'vitest';
import { checkMeta } from '../../scripts/check-meta';
import { fitDescription } from '../../src/lib/seo/meta';

const good = 'd'.repeat(150);
const page = (title: string | null, description: string | null, name = 'x', og = title) => ({
  page: name,
  html: `<head>${title === null ? '' : `<title>${title}</title>`}${description === null ? '' : `<meta name="description" content="${description}">`
  }<meta property="og:title" content="${og ?? ''}"><meta name="twitter:title" content="${title ?? ''}"><meta property="og:description" content="${description ?? ''}"><meta name="twitter:description" content="${description ?? ''}"><meta property="og:image:alt" content="a"></head>`,
});

describe('checkMeta', () => {
  it('passes at each limit and counts decoded characters', () => {
    expect(checkMeta([
      page('t'.repeat(60), 'a'.repeat(140), 'a'),
      page(`&amp;${'α'.repeat(59)}`, 'b'.repeat(160), 'b'),
    ])).toEqual([]);
  });

  it.each([
    ['title over 60', page('t'.repeat(61), good), /61 characters, over 60/],
    ['description under 140', page('t', 'd'.repeat(139)), /139 characters/],
    ['description over 160', page('t', 'd'.repeat(161)), /161 characters/],
    ['description equal to title', page('same', 'same'), /repeats the title/],
    ['"build fails" in the title', page('The build fails', good), /title contains "build fails"/],
    ['"build fails" in the description', page('t', `The Build Fails ${'d'.repeat(130)}`), /description contains "build fails"/],
    ['missing title', page(null, good), /title is missing/],
    ['missing description', page('t', null), /description is missing/],
    ['og:title that differs', page('t', good, 'x', 'other'), /og:title differs/],
  ])('fails on %s', (_, input, message) => {
    expect(checkMeta([input]).join('\n')).toMatch(message);
  });

  it('fails when two pages share a title or a description', () => {
    expect(checkMeta([page('t', good, 'a'), page('t', good, 'b')])).toEqual(['b: title is the same as on a', 'b: description is the same as on a']);
  });
});

describe('fitDescription', () => {
  it('takes the first ending that fits, and throws when none does', () => {
    expect(fitDescription('a'.repeat(100), ['b'.repeat(80), 'c'.repeat(45), 'd'.repeat(50)])).toBe(`${'a'.repeat(100)} ${'c'.repeat(45)}`);
    expect(() => fitDescription('short', ['x'])).toThrow(/140–160/);
  });
});
