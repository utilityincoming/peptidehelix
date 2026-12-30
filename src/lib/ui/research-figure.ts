import { bars, metrics } from './comparison-figure';
import type { Research } from './research-data';

const ns = 'http://www.w3.org/2000/svg';
const width = 1440;
const block = 24;
const ink = '#142732';
const teal = '#096961';

export function researchFigure(data: Research) {
  const figure = document.createElementNS(ns, 'svg');
  const plates = data.rows.map(row => row.plate);
  figure.setAttribute('font-family', 'Arial, sans-serif');
  function draw(tag: string, attrs: Record<string, string | number>, value?: string) {
    const node = document.createElementNS(ns, tag);
    for (const [name, v] of Object.entries(attrs)) node.setAttribute(name, String(v));
    if (value) node.textContent = value;
    figure.append(node);
    return node;
  }
  const text = (x: number, y: number, value: string, size = 16, fill = ink) =>
    draw('text', { x, y, fill, 'font-size': size }, value);
  draw('title', {}, 'PeptideHelix comparison · ' + data.focus);
  const background = draw('rect', { width, fill: '#fff' });
  text(36, 46, 'PeptideHelix   /   ' + data.focus, 28);
  text(36, 84, 'Figure 1. Aligned sequences · reference numbering · shaded changes · ◆ annotation · – gap · outline marks selection', 18, teal);
  let y = 122;
  for (let start = 0; start < data.columns.length; start += block) {
    const columns = data.columns.slice(start, start + block);
    text(36, y, 'Columns ' + (start + 1) + '–' + (start + columns.length), 14, teal);
    columns.forEach((col, i) => text(284 + i * 46, y, col.label || '·', 14));
    data.rows.forEach(({ plate, cells, facts }, row) => {
      const top = y + 36 + row * 36;
      text(36, top, plate.data.name + ' ' + data.cite(facts.sequence), 15);
      cells.slice(start, start + block).forEach((cell, i) => {
        const x = 284 + i * 46;
        if (cell.kind !== 'same' || cell.notes.length) draw('rect', { x: x - 5, y: top - 22, width: 44, height: 30, fill: '#dbf2ed' });
        text(x, top, cell.code, cell.code.length > 3 ? 12 : 16);
        if (plate.pdb && cell.number !== null) {
          draw('line', { x1: x - 2, x2: x + 35, y1: top + 6, y2: top + 6, stroke: teal,
            'stroke-width': 2, 'stroke-dasharray': cell.pdbNumber === null ? '4 3' : 'none' });
        }
        if (cell.notes.length) text(x + 28, top - 10, '◆', 9, teal);
      });
    });
    if (data.index >= start && data.index < start + columns.length) {
      draw('rect', { x: 278 + (data.index - start) * 46, y: y - 20, width: 45, height: plates.length * 36 + 32,
        fill: 'none', stroke: ink, 'stroke-width': 2, 'data-selected': data.columns[data.index].key });
    }
    y += 36 * plates.length + 56;
  }
  function paragraph(value: string, size = 15) {
    // Split long identifiers as well as prose so the right margin survives export.
    const limit = Math.floor((width - 72) / (size * .79));
    for (let rest = value; rest;) {
      const space = rest.lastIndexOf(' ', limit);
      const end = rest.length <= limit ? rest.length : space > limit / 2 ? space : limit;
      text(36, y, rest.slice(0, end), size);
      rest = rest.slice(end).trimStart();
      y += size + 7;
    }
  }
  if (plates.some(p => p.pdb)) paragraph('Cα underlines · solid for present, dashed for missing. Gaps and records without PDB coordinates have no line.', 14);
  for (const { plate, focus, facts, context } of data.rows) {
    const terminal = plate.data.modifications.filter(m => m.blocksNTerm || m.type === 'amidation');
    if (terminal.length) paragraph(plate.data.name + ' · ' + plate.facts.termini);
    if (plate.pdb) {
      const { id, chain, positions, length, method } = plate.pdb;
      paragraph(plate.data.name + ' · PDB ' + id + (chain ? ' chain ' + chain : '') + ' · ' +
        positions.length + '/' + length + ' Cα · ' + method + ' ' + data.cite(facts.structure));
      if (context) {
        paragraph(context.dates + ' ' + data.cite(context.record) + ' ' + data.cite(context.article) + ' · ' + context.ranges, 14);
        if (plate.structureNote) paragraph(plate.structureNote, 14);
      }
    } else paragraph(plate.data.name + ' · ' + plate.facts.structure);
    if (!focus) continue;
    const position = focus.number === null ? '' : focus.code + focus.number + ' · ';
    const pdb = plate.pdb && focus.number !== null ? ' · PDB ' + plate.pdb.id +
      (plate.pdb.chain ? ' chain ' + plate.pdb.chain : '') +
      (focus.pdbNumber === null ? '' : ' residue ' + focus.pdbNumber) + ' ' + data.cite(facts.structure) : '';
    paragraph(plate.data.name + ' · ' + position + focus.coverage + pdb);
    for (const m of focus.notes) paragraph(m.description + ' ' + data.cite(m.source));
  }
  if (plates.some(p => p.pdb)) paragraph('Cα coverage describes the backbone only. A modification may be absent from the PDB model.', 14);
  y += 22;
  text(36, y, 'Figure 2. Computed properties · Δ from the first row · independent scale for each property', 18, teal);
  y += 40;
  const step = 52 + plates.length * 30;
  metrics.forEach((metric, index) => {
    const x = 36 + (index % 2) * 700;
    const top = y + Math.floor(index / 2) * step;
    text(x, top, metric, 17, teal);
    const chart = bars(plates, index);
    chart.forEach((bar, i) => {
      const line = top + 28 + i * 30;
      text(x, line, plates[i].data.name, 14);
      draw('rect', { x: x + 220 + bar.start * 235, y: line - 12, width: bar.width * 235, height: 11, fill: teal });
      draw('rect', { x: x + 220 + bar.zero * 235, y: line - 15, width: 1, height: 17, fill: ink });
      const delta = Number(bar.label) - Number(chart[0].label);
      const places = bar.label.split('.')[1]?.length ?? 0;
      const suffix = i && Number.isFinite(delta) ? '  (Δ ' + (delta > 0 ? '+' : '') + delta.toFixed(places) + ')' : '';
      text(x + 470, line, bar.label + suffix, 14);
    });
  });
  y += step * 3;
  text(36, y, 'Sources and reproducible comparison link', 18, teal);
  y += 28;
  data.bibliography.forEach((ref, i) => paragraph('[' + (i + 1) + '] ' + ref.label + ' · ' + ref.url, 13));
  y += 10;
  paragraph(data.url);
  figure.setAttribute('width', String(width));
  figure.setAttribute('height', String(y + 16));
  figure.setAttribute('viewBox', '0 0 ' + width + ' ' + (y + 16));
  background.setAttribute('height', String(y + 16));
  return figure;
}

export async function figureFile(data: Research, png: boolean) {
  const figure = researchFigure(data);
  const xml = new XMLSerializer().serializeToString(figure);
  if (!png) return new Blob([xml], { type: 'image/svg+xml' });
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  await image.decode();
  const canvas = document.createElement('canvas');
  const scale = Math.min(2, 8192 / image.naturalHeight, Math.sqrt(16_000_000 / (width * image.naturalHeight)));
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(image.naturalHeight * scale);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(), 'image/png'));
}
