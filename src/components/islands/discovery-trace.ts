import { track } from './events';

const figure = document.querySelector<HTMLElement>('#featured-trace')!;
const buttons = [...figure.querySelectorAll<HTMLButtonElement>('[data-residue]')];
const ring = figure.querySelector<SVGCircleElement>('[data-ring]')!;
const output = figure.querySelector('output')!;
const inspect = figure.querySelector<HTMLAnchorElement>('[data-inspect]')!;
const atoms = new Map([...figure.querySelectorAll<SVGCircleElement>('[data-atom]')].map(atom => [atom.dataset.atom, atom]));

function select(button: HTMLButtonElement) {
  for (const other of buttons) {
    other.tabIndex = other === button ? 0 : -1;
    other.setAttribute('aria-pressed', String(other === button));
  }
  const point = atoms.get(button.dataset.residue);
  ring.setAttribute('visibility', point ? 'visible' : 'hidden');
  if (point) {
    ring.setAttribute('cx', point.getAttribute('cx')!);
    ring.setAttribute('cy', point.getAttribute('cy')!);
  }
  output.textContent = button.dataset.summary!;
  const url = new URL(inspect.href);
  url.searchParams.set('site', button.dataset.site!);
  inspect.href = url.href;
  track('home_residue_select');
}

for (const [i, button] of buttons.entries()) {
  button.disabled = false;
  button.addEventListener('click', () => select(button));
  button.addEventListener('keydown', event => {
    const columns = getComputedStyle(button.parentElement!).gridTemplateColumns.split(' ').length;
    const moves: Record<string, number> = {
      ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + columns, ArrowUp: i - columns,
      Home: 0, End: buttons.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (!buttons[next]) return;
    select(buttons[next]);
    buttons[next].focus();
  });
  atoms.get(button.dataset.residue)?.addEventListener('click', () => select(button));
  document.querySelector<HTMLButtonElement>('[data-jump="' + button.dataset.residue + '"]')?.addEventListener('click', () => {
    select(button);
    figure.scrollIntoView({ block: 'center' });
    button.focus({ preventScroll: true });
  });
}
for (const jump of document.querySelectorAll<HTMLButtonElement>('[data-jump]')) jump.hidden = false;
