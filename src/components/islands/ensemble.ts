import { parseResidue } from '../../lib/query';
import type { ensemble } from '../../lib/ensemble';

const article = document.querySelector<HTMLElement>('[data-stats]');
if (article) init(article);

function init(root: HTMLElement) {
  const { sites, scores }: Pick<ReturnType<typeof ensemble>, 'sites' | 'scores'> = JSON.parse(root.dataset.stats!);
  const lines = Array.from(root.querySelectorAll<SVGPolylineElement>('[data-model]'));
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-site]'));
  const model = root.querySelector<HTMLSelectElement>('[data-choice]')!;
  const count = root.querySelector<HTMLInputElement>('[data-count]')!;
  const pin = root.querySelector<SVGCircleElement>('[data-pin]')!;
  const pick = root.querySelector<HTMLButtonElement>('[data-pick]')!;
  const url = new URL(location.href);
  function valid(key: string, fallback: number) {
    const value = parseResidue(url.searchParams.get(key));
    return value && value <= lines.length ? value : fallback;
  }
  model.value = String(valid('model', 1));
  count.value = String(valid('count', lines.length));
  const position = parseResidue(url.searchParams.get('residue'));
  let index = Math.max(0, sites.findIndex(s => s.position === position));

  function draw(update = true) {
    const current = model.selectedIndex;
    let remaining = count.valueAsNumber - 1;
    lines.forEach((line, i) => line.setAttribute('visibility',
      i !== current && remaining-- > 0 ? 'visible' : 'hidden'));
    root.querySelector('[data-focus]')!.setAttribute('points', lines[current].getAttribute('points')!);
    const point = lines[current].points.getItem(index);
    pin.setAttribute('cx', String(point.x));
    pin.setAttribute('cy', String(point.y));
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    const site = sites[index];
    const name = 'Model ' + model.value;
    root.querySelector('[data-caption]')!.textContent = name + ' of ' + lines.length;
    root.querySelector('[data-total]')!.textContent = count.value;
    root.querySelector('[data-result]')!.textContent = buttons[index].dataset.name + ' · ' + name +
      ' lies ' + site.distances[current].toFixed(2) + ' Å from the mean position. Full ensemble spread ' + site.spread.toFixed(2) + ' Å.';
    root.querySelector('[data-score]')!.textContent = name + ' · Mean distance to the other models ' + scores[current].toFixed(2) + ' Å';
    if (update) {
      const next = new URL(location.href);
      next.searchParams.set('model', model.value);
      next.searchParams.set('count', count.value);
      next.searchParams.set('residue', String(site.position));
      next.hash = 'ensemble';
      history.replaceState(history.state, '', next);
    }
  }

  model.addEventListener('change', () => draw());
  count.addEventListener('input', () => draw());
  root.querySelector('[data-solo]')!.addEventListener('click', () => { count.value = '1'; draw(); });
  root.querySelector('[data-all]')!.addEventListener('click', () => { count.value = count.max; draw(); });
  buttons.forEach((button, i) => {
    button.disabled = false;
    button.addEventListener('click', () => { index = i; draw(); });
  });
  pick.addEventListener('click', () => {
    model.value = pick.dataset.pick!;
    count.value = count.max;
    draw();
    const section = root.querySelector<HTMLElement>('#ensemble')!;
    section.focus();
    section.scrollIntoView();
  });
  draw(false);
  pick.hidden = false;
  root.querySelector<HTMLElement>('[data-controls]')!.hidden = false;
}
