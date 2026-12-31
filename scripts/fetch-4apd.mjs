import { writeFileSync } from 'node:fs';
// Regenerate the 4APD Cα snapshot from the complete RCSB file.
const response = await fetch('https://files.rcsb.org/download/4APD.pdb');
if (!response.ok) throw new Error('4APD ' + response.status);
const source = await response.text();
const models = source.split(/^MODEL +/m).slice(1).map((block, i) => {
  if (Number(block.split('\n')[0]) !== i + 1) throw new Error('Model order');
  const atoms = block.split('ENDMDL')[0].split('\n').filter(l =>
    l.startsWith('ATOM  ') && l.slice(12, 16).trim() === 'CA' && l[21] === 'A');
  if (atoms.length !== 31) throw new Error('Chain length');
  return atoms.map((l, j) => {
    if (Number(l.slice(22, 26)) !== j + 7) throw new Error('Residue order');
    return [30, 38, 46].map(offset => Number(l.slice(offset, offset + 8)));
  });
});
if (models.length !== 20) throw new Error('Model count');
writeFileSync('src/lib/4apd.json', '[\n' + models.map(m => '  ' + JSON.stringify(m)).join(',\n') + '\n]\n');
