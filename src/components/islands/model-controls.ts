import { selectedPosition, selectPosition } from './residue-selection';

type Atom = { resi: number; resn: string };
export interface InteractiveViewer {
  selectedAtoms(selection: object): Atom[];
  setClickable(selection: object, enabled: boolean, handler: (atom: Atom) => void): void;
  setStyle(selection: object, style: object): void;
  addStyle(selection: object, style: object): void;
  addSurface(type: string, style: object): Promise<number>;
  removeAllSurfaces(): void;
  setWidth(width: number): void;
  setHeight(height: number): void;
  pngURI(): string;
  zoomTo(): void;
  render(): void;
  resize(): void;
  getView(): number[];
  setView(view: number[], noLink: boolean): void;
}

function downloadModel(viewer: InteractiveViewer, stage: HTMLElement, slug: string) {
  // 3Dmol upscales to at least 2x even on standard-density displays.
  const scale = 2400 / Math.max(stage.clientWidth, stage.clientHeight) / Math.max(2, window.devicePixelRatio);
  const link = document.createElement('a');
  try {
    viewer.setWidth(Math.round(stage.clientWidth * scale));
    viewer.setHeight(Math.round(stage.clientHeight * scale));
    viewer.render();
    link.href = viewer.pngURI();
    link.download = slug + '.png';
    link.click();
  } finally {
    viewer.resize();
    viewer.render();
  }
}

export function setupModel(root: HTMLElement, viewer: InteractiveViewer, colorfunc: (atom: Atom) => string) {
  const tools = root.querySelector<HTMLElement>('.model-tools')!;
  const inspector = root.querySelector<HTMLElement>('.model-inspect')!;
  const note = inspector.querySelector('output')!;
  const mode = tools.querySelector('select')!;
  const stage = root.querySelector<HTMLElement>('[data-role="stage"]')!;
  const slug = root.dataset.slug!;
  const offset = Number(root.dataset.offset);
  const chain = new Map(viewer.selectedAtoms({ atom: 'CA' }).map(atom => [atom.resi - offset, atom]));
  const buttons = Array.from(inspector.querySelectorAll('button'));
  const row = document.querySelector<HTMLElement>(`#alignment [data-row="${CSS.escape(slug)}"]`);
  const record = root.closest<HTMLElement>('[data-residue-explorer]');
  const events = new AbortController();
  const options = { signal: events.signal };
  const full = tools.querySelector<HTMLButtonElement>('[data-full]')!;
  const initial = viewer.getView();
  mode.value = 'mixed';
  let position: number | undefined;
  let surface = false;

  tools.hidden = inspector.hidden = false;
  for (const button of buttons) {
    if (!chain.has(Number(button.dataset.position))) {
      button.classList.add('unresolved');
      if (!button.title.endsWith(' · no coordinates')) button.title += ' · no coordinates';
    }
  }

  function paint() {
    const cartoon = { color: '#138779', thickness: 0.5 };
    const styles: Record<string, object> = {
      mixed: { cartoon, stick: { radius: .14, colorfunc } },
      ribbon: { cartoon: { colorfunc } },
      atoms: { stick: { radius: .15 }, sphere: { scale: .25 } },
      surface: { stick: { radius: .1, colorfunc } },
    };
    viewer.setStyle({}, styles[mode.value]);
    if (mode.value === 'ribbon') viewer.addStyle({ atom: ['N', 'CA', 'C'] }, { stick: { radius: .13, colorfunc } });
    if (position !== undefined && chain.has(position)) {
      viewer.addStyle({ resi: position + offset }, { sphere: { scale: .57, color: '#e47713' }, stick: { radius: .24, color: '#e47713' } });
    }
    viewer.render();
  }

  function inspect(next?: number) {
    position = next;
    const atom = next === undefined ? undefined : chain.get(next);
    note.textContent = next === undefined ? `${chain.size} of ${buttons.length} residues modeled` :
      atom ? `${atom.resn} ${next} · PDB ${atom.resi}` : `Residue ${next} · no coordinates`;
    for (const button of buttons) {
      const active = Number(button.dataset.position) === next;
      button.setAttribute('aria-pressed', String(active));
      if (active) inspector.querySelector('.model-sequence')!.scrollLeft = button.offsetLeft - inspector.clientWidth / 2;
    }
    row?.querySelectorAll<HTMLElement>('[data-position]').forEach(token => {
      token.classList.toggle('model-active', Number(token.dataset.position) === next);
    });
    paint();
  }

  // Alignment gaps have no residue on that model, so clear its previous highlight.
  function linkColumn(next: number) {
    if (record) return selectPosition(record, next);
    inspect(next);
    const cell = row?.querySelector(`[data-position="${next}"]`)?.closest('td');
    if (cell) row?.closest('table')?.dispatchEvent(new CustomEvent('inspect-column', { detail: cell.cellIndex }));
  }
  row?.closest('table')?.addEventListener('inspect-column', event => {
    const column = (event as CustomEvent<number>).detail;
    const token = row.children[column]?.querySelector<HTMLElement>('[data-position]');
    const next = token ? Number(token.dataset.position) : undefined;
    if (next !== position) inspect(next);
  }, options);
  function select(event: Event) {
    if (!(event.target instanceof Element)) return;
    const token = event.target.closest<HTMLElement>('[data-position]');
    if (token && Number(token.dataset.position) !== position) linkColumn(Number(token.dataset.position));
  }
  record?.addEventListener('residue-change', () => inspect(selectedPosition(record)), options);
  for (const target of [inspector, row]) {
    target?.addEventListener('click', select, options);
    if (record) continue;
    target?.addEventListener('focusin', select, options);
    target?.addEventListener('pointerover', select, options);
  }
  viewer.setClickable({}, true, atom => {
    if (chain.has(atom.resi - offset)) linkColumn(atom.resi - offset);
  });
  mode.addEventListener('change', async () => {
    if (surface) viewer.removeAllSurfaces();
    surface = mode.value === 'surface';
    paint();
    if (!surface) return;
    mode.disabled = true;
    note.textContent = 'Computing molecular surface…';
    try {
      await viewer.addSurface('MS', { opacity: .75, colorfunc });
      if (!events.signal.aborted) inspect(position);
    } catch {
      viewer.removeAllSurfaces();
      mode.value = 'mixed';
      paint();
      note.textContent = 'Surface unavailable. Showing ribbon and sticks.';
    } finally {
      mode.disabled = false;
    }
  }, options);
  tools.querySelector('[data-fit]')!.addEventListener('click', () => {
    viewer.setView(initial, true);
    viewer.zoomTo();
    if (record && position !== undefined) selectPosition(record);
    else inspect();
  }, options);
  tools.querySelector('[data-png]')!.addEventListener('click', () => {
    try { downloadModel(viewer, stage, slug); }
    catch { note.textContent = 'PNG export unavailable on this device.'; }
  }, options);
  const updateFull = () => {
    full.textContent = document.fullscreenElement === root || root.classList.contains('expanded') ? 'Exit fullscreen' : 'Fullscreen';
  };
  full.addEventListener('click', async () => {
    if (document.fullscreenElement === root) await document.exitFullscreen();
    else if (root.classList.contains('expanded')) root.classList.remove('expanded');
    else {
      try { await root.requestFullscreen(); }
      catch { root.classList.add('expanded'); }
    }
    updateFull();
  }, options);
  document.addEventListener('fullscreenchange', updateFull, options);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      root.classList.remove('expanded');
      updateFull();
    }
  }, options);
  const resize = new ResizeObserver(() => viewer.resize());
  resize.observe(stage);
  inspect(record ? selectedPosition(record) : undefined);
  return () => {
    events.abort();
    resize.disconnect();
    tools.hidden = inspector.hidden = true;
    row?.querySelector('.model-active')?.classList.remove('model-active');
  };
}
