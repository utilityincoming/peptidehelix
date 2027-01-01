import { average, full, points, shortest, total } from '../../lib/average';
import { parseResidue } from '../../lib/query';

const root = document.querySelector<HTMLElement>('#average');
if (root) init(root);

function init(article: HTMLElement) {
  const slider = article.querySelector<HTMLInputElement>('input[type=range]')!;
  const compare = article.querySelector<HTMLInputElement>('input[type=checkbox]')!;
  const buttons = Array.from(article.querySelectorAll<HTMLButtonElement>('[data-pair]'));
  const params = new URLSearchParams(location.search);
  const count = parseResidue(params.get('models'));
  slider.value = String(count && count <= total ? count : total);
  compare.checked = params.get('overlay') === '1';
  const start = parseResidue(params.get('pair'));
  let selected = full.pairs.find(p => p.position === start) ?? shortest;

  function render(update: boolean) {
    const n = slider.valueAsNumber;
    const { trace, pairs, below } = average(n);
    const index = full.pairs.indexOf(selected);
    const pair = pairs[index];
    const label = buttons[index].dataset.label!;
    article.querySelector('[data-count]')!.textContent = String(n);
    article.querySelectorAll('[data-source]').forEach((line, i) =>
      line.setAttribute('visibility', i < n ? 'visible' : 'hidden'));
    article.querySelector('[data-reference]')!.setAttribute('visibility', compare.checked ? 'visible' : 'hidden');
    article.querySelector('[data-mean]')!.setAttribute('points', points(trace));
    article.querySelectorAll('circle').forEach((ring, i) => {
      ring.setAttribute('cx', String(trace[index + i][0]));
      ring.setAttribute('cy', String(trace[index + i][1]));
    });
    article.querySelector('[data-name]')!.textContent = label;
    article.querySelector('[data-typical]')!.textContent = pair.typical.toFixed(2) + ' Å';
    article.querySelector('[data-length]')!.textContent = pair.length.toFixed(2) + ' Å';
    article.querySelector('[data-actual]')!.textContent = pair.actual.toFixed(2) + ' Å';
    article.querySelector('[data-first]')!.setAttribute('width', String(60 * pair.typical));
    article.querySelector('[data-second]')!.setAttribute('width', String(60 * pair.length));
    buttons.forEach((button, i) => {
      const bar = button.querySelector('rect')!;
      const height = 16 * pairs[i].loss;
      bar.setAttribute('height', String(height));
      bar.setAttribute('y', String(64 - height));
      button.setAttribute('aria-pressed', String(i === index));
      button.setAttribute('aria-label', button.dataset.label + ', shortening ' + pairs[i].loss.toFixed(2) + ' angstroms');
    });
    article.querySelector('[data-summary]')!.textContent = label + ' · Shortening ' + pair.loss.toFixed(2) +
      ' Å. In ' + below + ' of ' + pairs.length + ' pairs the mean trace falls below the shortest corresponding distance in the included models.';
    if (update) {
      const url = new URL(location.href);
      url.searchParams.set('models', slider.value);
      url.searchParams.set('pair', String(pair.position));
      if (compare.checked) url.searchParams.set('overlay', '1');
      else url.searchParams.delete('overlay');
      history.replaceState(history.state, '', url);
    }
  }

  render(false);
  slider.addEventListener('input', () => render(true));
  compare.addEventListener('change', () => render(true));
  article.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach(button =>
    button.addEventListener('click', () => {
      slider.value = button.dataset.jump!;
      render(true);
    }));
  buttons.forEach((button, i) => {
    button.disabled = false;
    button.addEventListener('click', () => { selected = full.pairs[i]; render(true); });
  });
  article.querySelector<HTMLElement>('[data-tools]')!.hidden = false;
  article.querySelector<HTMLElement>('[data-compare]')!.hidden = false;
}
