/** Rasterise a self-contained SVG at double resolution within the canvas budget. */
export async function serializeFigure(figure: SVGSVGElement, png: boolean) {
  const width = figure.width.baseVal.value;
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
