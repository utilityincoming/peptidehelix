import { describe, expect, it } from 'vitest';
import { parseFormulaDelta, parseMass, parseSequence, MAX_SEQUENCE_LENGTH } from '../../src/lib/chem';
import { DEFAULT_MASS_CHECK, MAX_URL_STATE, readMassCheckState, writeMassCheckState } from '../../src/lib/urlstate';

describe('parseSequence', () => {
  it('rejects empty and whitespace-only', () => {
    expect(parseSequence('')).toMatchObject({ ok: false, error: 'Enter a sequence.' });
    expect(parseSequence(' \n\t ')).toMatchObject({ ok: false });
  });
  it('upper-cases lowercase', () => expect(parseSequence('gepp')).toEqual({ ok: true, tokens: ['G', 'E', 'P', 'P'] }));
  it('strips whitespace and digits (FASTA-style numbering)', () => {
    expect(parseSequence('1 GEPPP 6\nGKPAD')).toEqual({ ok: true, tokens: [...'GEPPPGKPAD'] });
  });
  it('names the bad character and its position', () => {
    const r = parseSequence('GEPXB');
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.error).toContain('"X" (U+0058) at position 4');
  });
  it('rejects punctuation and HTML', () => {
    const r = parseSequence('GE<script>');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('position 3');
  });
  it('rejects unicode lookalikes', () => {
    for (const s of ['GАG' /* Cyrillic A */, 'GΑG' /* Greek Alpha */, 'GＡG' /* fullwidth A */, 'G​G' /* zero-width space */, 'GℹG']) {
      const r = parseSequence(s);
      expect(r.ok, s).toBe(false);
      if (!r.ok) expect(r.error).toContain('position 2');
    }
  });
  it('reports zero-width chars by code point, not as an invisible glyph', () => {
    const r = parseSequence('G​G');
    if (!r.ok) expect(r.error).toContain('U+200B at position 2');
  });
  it('accepts supported tokens case-insensitively', () => {
    expect(parseSequence('h[aib]eg')).toEqual({ ok: true, tokens: ['H', '[Aib]', 'E', 'G'] });
  });
  it('rejects unsupported and unclosed tokens', () => {
    expect(parseSequence('H[Xyz]E').ok).toBe(false);
    expect(parseSequence('H[AibE').ok).toBe(false);
  });
  it('enforces the length cap', () => {
    expect(parseSequence('A'.repeat(MAX_SEQUENCE_LENGTH)).ok).toBe(true);
    const r = parseSequence('A'.repeat(MAX_SEQUENCE_LENGTH + 1));
    expect(r.ok).toBe(false);
  });
  it('rejects non-strings', () => {
    for (const v of [null, undefined, 42, {}, []]) expect(parseSequence(v).ok).toBe(false);
  });
});

describe('parseMass', () => {
  it('accepts plain decimals', () => {
    expect(parseMass('3355.71')).toEqual({ ok: true, value: 3355.71 });
    expect(parseMass(' 1419 ')).toEqual({ ok: true, value: 1419 });
  });
  it.each(['', 'abc', 'NaN', 'Infinity', '-5', '+5', '0', '0.0', '1e3', '1E400', '0x10', '1,419.5', '1.2.3', '.5', '5.', '50000', '99999.9', '١٢٣'])(
    'rejects %j',
    (s) => expect(parseMass(s).ok).toBe(false),
  );
  it('rejects non-finite numbers', () => {
    expect(parseMass(NaN).ok).toBe(false);
    expect(parseMass(Infinity).ok).toBe(false);
  });
});

describe('parseFormulaDelta', () => {
  it('accepts empty as no modification', () => expect(parseFormulaDelta('')).toMatchObject({ ok: true, formula: {} }));
  it('parses compositions and negatives', () => {
    expect(parseFormulaDelta('C35H61N3O12')).toMatchObject({ ok: true, formula: { C: 35, H: 61, N: 3, O: 12 } });
    expect(parseFormulaDelta('H-2 O-1')).toMatchObject({ ok: true, formula: { H: -2, O: -1 } });
    expect(parseFormulaDelta('NaH-1')).toMatchObject({ ok: true, formula: { Na: 1, H: -1 } });
  });
  it.each(['Xx2', 'c2', 'C2<b>', 'C99999', 'H-', 'C'.repeat(65), 'С2' /* Cyrillic */])('rejects %j', (s) => expect(parseFormulaDelta(s).ok).toBe(false));
  it('names the position', () => {
    const r = parseFormulaDelta('C2Q3');
    if (!r.ok) expect(r.error).toContain('position 3');
  });
});

describe('URL state', () => {
  it('round-trips valid state', () => {
    const s = { seq: 'GEPPPGKPADDAGLV', mass: '1419.5', kind: 'mono' as const, tol: '0.02', amidated: true, mod: 'C35H61N3O12', input: 'mz' as const, mz: '710.8', charge: '2' };
    expect(readMassCheckState(writeMassCheckState(s))).toEqual(s);
  });
  it('drops invalid params individually', () => {
    expect(readMassCheckState('seq=GEP%3Cb%3E&mass=1419.5&kind=evil&mod=Zz9')).toEqual({ ...DEFAULT_MASS_CHECK, mass: '1419.5' });
  });
  it('ignores over-long state', () => {
    expect(readMassCheckState('seq=' + 'A'.repeat(MAX_URL_STATE))).toEqual(DEFAULT_MASS_CHECK);
  });

  // Deterministic PRNG so failures are reproducible.
  let seed = 0x5eed;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const pieces = ['seq', 'mass', 'kind', 'tol', 'amide', 'mod', 'in', 'mz', 'z', 'C35H61', 'Xx', 'H-', '-2', '=', '&', '%', '%ZZ', '%00', '%E0%A4', '[', ']', '<script>', '"', "'", '\u0000', '\uD800', '😀', 'А', '1e309', '-1', 'NaN', '__proto__', 'constructor', '?', '#', '+', ' ', 'mono', 'avg', 'neutral', '0', '9', '42', 'GEPP', '[Aib]', '[[', '9'.repeat(40)];
  const fuzz = Array.from({ length: 200 }, () => Array.from({ length: 1 + Math.floor(rand() * 20) }, () => pieces[Math.floor(rand() * pieces.length)]).join(''));
  it.each(fuzz.map((f, i) => [i, f]))('fuzz #%i never throws and stays valid', (_i, input) => {
    const s = readMassCheckState(input);
    expect(['avg', 'mono']).toContain(s.kind);
    expect(['neutral', 'mz']).toContain(s.input);
    expect(s.charge === 'auto' || /^[1-8]$/.test(s.charge)).toBe(true);
    if (s.seq) expect(parseSequence(s.seq).ok).toBe(true);
    if (s.mass) expect(parseMass(s.mass).ok).toBe(true);
    if (s.mz) expect(parseMass(s.mz).ok).toBe(true);
    if (s.mod) expect(parseFormulaDelta(s.mod).ok).toBe(true);
  });
  it('non-string input falls back', () => {
    for (const v of [null, undefined, 1, {}, Symbol.iterator]) expect(readMassCheckState(v)).toEqual(DEFAULT_MASS_CHECK);
  });
});
