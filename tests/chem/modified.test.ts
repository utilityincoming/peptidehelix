import { describe, expect, it } from 'vitest';
import { addFormulas, averageMass, formatFormula, molecularFormula, monoisotopicMass, parseFormula, MOD_DELTAS, tokenize } from '../../src/lib/chem';

describe('semaglutide (non-standard residue + lipidation)', () => {
  const backbone = 'H[Aib]EGTFTSDVSSYLEGQAAKEFIAWLVRGRG';
  // Lys26 side chain: C18 diacid–γGlu–OEG–OEG; composition of the added acyl group.
  const sideChain = parseFormula('C35H61N3O12');
  it('tokenizes bracketed residues', () => expect(tokenize(backbone)).toHaveLength(31));
  it('formula matches FDA label / PubChem CID 56843331: C187H291N45O59', () => {
    expect(formatFormula(molecularFormula(backbone, [sideChain]))).toBe('C187H291N45O59');
  });
  it('average mass matches FDA label (4113.58 g/mol)', () => {
    expect(Math.abs(averageMass(backbone, [sideChain]) - 4113.58)).toBeLessThan(0.1);
  });
  it('monoisotopic mass matches PubChem (4111.1153770)', () => {
    expect(Math.abs(monoisotopicMass(backbone, [sideChain]) - 4111.115377)).toBeLessThan(0.001);
  });
});

describe('amidation', () => {
  it('GLP-1(7-36)NH2 formula matches PubChem CID 16133831: C149H226N40O45', () => {
    const f = molecularFormula('HAEGTFTSDVSSYLEGQAAKEFIAWLVKGR', [MOD_DELTAS.amidation]);
    expect(formatFormula(f)).toBe('C149H226N40O45');
  });
  it('mono mass matches PubChem 3295.6625752', () => {
    expect(Math.abs(monoisotopicMass('HAEGTFTSDVSSYLEGQAAKEFIAWLVKGR', [MOD_DELTAS.amidation]) - 3295.6625752)).toBeLessThan(0.001);
  });
  it('addFormulas sums counts', () => expect(addFormulas({ C: 1 }, { C: 2, H: 1 })).toEqual({ C: 3, H: 1 }));
});
