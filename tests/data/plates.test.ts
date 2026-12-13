import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { checkPlates, plateLabel, type PlateLock } from '../../src/lib/plate';

const lock = JSON.parse(readFileSync('plates.lock.json', 'utf8')) as PlateLock;
const current = () =>
  readdirSync('src/content/compounds')
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => ({ slug: f.replace(/\.yaml$/, ''), plate: parse(readFileSync(`src/content/compounds/${f}`, 'utf8')).plate as number | undefined }));

describe('plateLabel', () => {
  it('stamp and prose forms', () => {
    expect(plateLabel(14, 'stamp')).toBe('No.014');
    expect(plateLabel(14)).toBe('Plate 014');
    expect(plateLabel(1, 'prose')).toBe('Plate 001');
    expect(plateLabel(999, 'stamp')).toBe('No.999');
  });
  it('rejects out-of-range numbers', () => {
    expect(() => plateLabel(0)).toThrow();
    expect(() => plateLabel(1000)).toThrow();
    expect(() => plateLabel(1.5)).toThrow();
  });
});

describe('plate lock', () => {
  it('current data matches the lock', () => expect(checkPlates(current(), lock)).toEqual([]));
  it('every compound has a plate', () => expect(current().filter((c) => c.plate === undefined)).toEqual([]));
  it('duplicate number fails', () => {
    const cs = current().map((c) => (c.slug === 'gip' ? { ...c, plate: 10 } : c));
    expect(checkPlates(cs, lock).map((e) => e.message).join('\n')).toMatch(/already used by/);
  });
  it('reassigning a locked number fails', () => {
    const cs = current().map((c) => (c.slug === 'bpc-157' ? { ...c, plate: 12 } : c)).filter((c) => c.slug !== 'semaglutide');
    const m = checkPlates(cs, lock).map((e) => e.message).join('\n');
    expect(m).toMatch(/locked to semaglutide; locked numbers are never reassigned/);
    expect(m).toMatch(/never renumbered/);
  });
  it('unlocked number fails', () => {
    const cs = [...current(), { slug: 'new-thing', plate: Math.max(...Object.keys(lock.plates).map(Number)) + 1 }];
    expect(checkPlates(cs, lock).map((e) => e.message).join('\n')).toMatch(/not in plates\.lock\.json/);
  });
  it('a retired slug keeps its number reserved', () => {
    const cs = current().filter((c) => c.slug !== 'bpc-157').concat({ slug: 'newcomer', plate: 31 });
    expect(checkPlates(cs, lock).map((e) => e.message).join('\n')).toMatch(/locked to bpc-157/);
  });
});
