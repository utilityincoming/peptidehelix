import { anchored, baseline, project } from '../../lib/observer';
import { parseResidue } from '../../lib/query';

const article = document.querySelector<HTMLElement>('#observer');
if (article) init(article);

function init(root: HTMLElement) {
  const anchors = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-anchor]'));
  const sites = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-site]'));
  const lines = root.querySelectorAll<SVGPolylineElement>('[data-trace]');
  const rings = root.querySelectorAll('circle');
  const results = root.querySelectorAll<HTMLElement>('[data-outcome]');
  const params = new URLSearchParams(location.search);
  const chosen = parseResidue(params.get('anchor'));
  let anchor = chosen && chosen <= anchors.length ? chosen - 1 : 5;
  const position = parseResidue(params.get('residue'));
  let site = Math.max(0, baseline.sites.findIndex(s => s.position === position));
  const cache = new Map<number, ReturnType<typeof anchored>>();

  function render(update: boolean) {
    if (!cache.has(anchor)) cache.set(anchor, anchored(anchor));
    const frame = cache.get(anchor)!;
    const { central, scores } = frame;
    const traces = frame.models.map(m => project(m, Number(root.dataset.scale)));
    anchors.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === anchor));
      if (i === anchor) results[i].setAttribute('aria-current', 'true');
      else results[i].removeAttribute('aria-current');
      lines[i].setAttribute('points', traces[i].map(p => p.join(',')).join(' '));
      rings[i].setAttribute('cx', String(traces[i][site][0]));
      rings[i].setAttribute('cy', String(traces[i][site][1]));
    });
    root.querySelector('[data-fixed]')!.setAttribute('points', lines[anchor].getAttribute('points')!);
    root.querySelector('[data-winner]')!.setAttribute('points', lines[central].getAttribute('points')!);
    root.querySelector('[data-current]')!.textContent = String(anchor + 1);
    root.querySelector('[data-central]')!.textContent = String(central + 1);
    root.querySelector('[data-distance]')!.textContent = scores[central].toFixed(2) + ' Å';
    sites.forEach((button, i) => {
      const bar = button.querySelector('rect')!;
      const spread = frame.sites[i].spread;
      const height = 60 * spread / Number(root.dataset.maximum);
      bar.setAttribute('height', String(height));
      bar.setAttribute('y', String(64 - height));
      button.setAttribute('aria-pressed', String(i === site));
      button.setAttribute('aria-label', button.dataset.label + ', ' + spread.toFixed(2) + ' angstroms');
    });
    const name = sites[site].dataset.label!;
    root.querySelector('[data-name]')!.textContent = name;
    root.querySelector('[data-readout]')!.textContent = name + ' · Anchor 1 gives ' +
      baseline.sites[site].spread.toFixed(2) + ' Å.' + (anchor === 0 ? '' :
        ' Anchor ' + (anchor + 1) + ' gives ' + frame.sites[site].spread.toFixed(2) + ' Å.');
    if (update) {
      const url = new URL(location.href);
      url.searchParams.set('anchor', String(anchor + 1));
      url.searchParams.set('residue', String(frame.sites[site].position));
      history.replaceState(history.state, '', url);
    }
  }
  render(false);
  for (const button of [...anchors, ...sites]) {
    button.disabled = false;
    button.addEventListener('click', () => {
      if (button.dataset.anchor) anchor = anchors.indexOf(button);
      else site = sites.indexOf(button);
      render(true);
    });
  }
}
