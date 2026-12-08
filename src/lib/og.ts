import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { CLASS_INFO, displayCode, residueClass } from './ui/residue-class';

const require = createRequire(import.meta.url);
const font = (w: number) => readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${w}-normal.woff`));
const FONTS = [
  { name: 'Inter', data: font(400), weight: 400 as const, style: 'normal' as const },
  { name: 'Inter', data: font(700), weight: 700 as const, style: 'normal' as const },
];

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });

/** 1200×630 PNG: title, subtitle and a sequence strip coloured by residue class. */
export async function renderOg(opts: { title: string; subtitle: string; tokens?: string[]; footer: string }): Promise<Uint8Array> {
  const MAX = 40;
  const tokens = (opts.tokens ?? []).slice(0, MAX);
  const strip = tokens.length
    ? h('div', { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 36, width: 1072 }, [
        ...tokens.map((t) => {
          const c = CLASS_INFO[residueClass(t)].fill;
          const label = displayCode(t);
          return h('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, border: `3px solid ${c}`, borderRadius: 6, color: c, fontSize: label.length > 1 ? 14 : 22, fontWeight: 700, background: '#fff' }, label);
        }),
        ...(opts.tokens && opts.tokens.length > MAX ? [h('div', { display: 'flex', alignItems: 'center', fontSize: 22, color: '#475569' }, `+${opts.tokens.length - MAX}`)] : []),
      ])
    : h('div', { display: 'flex' }, '');
  const tree = h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxSizing: 'border-box', width: 1200, height: 630, padding: 64, background: '#fbfbf9', fontFamily: 'Inter', color: '#14213d' }, [
    h('div', { display: 'flex', flexDirection: 'column' }, [
      h('div', { display: 'flex', fontSize: 26, color: '#0b6e69', fontWeight: 700 }, 'PeptideHelix'),
      h('div', { display: 'flex', fontSize: 64, fontWeight: 700, marginTop: 24, lineHeight: 1.1 }, opts.title),
      h('div', { display: 'flex', fontSize: 28, color: '#475569', marginTop: 12 }, opts.subtitle),
      strip,
    ]),
    h('div', { display: 'flex', fontSize: 24, color: '#334155' }, opts.footer),
  ]);
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: FONTS });
  return new Resvg(svg).render().asPng();
}
