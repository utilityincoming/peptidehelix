import { track as recordEvent } from './events';

/** <ph-sequence>: copy button and residue readout for the sequence viewer. */
class PhSequence extends HTMLElement {
  connectedCallback() {
    const copy = this.querySelector<HTMLButtonElement>('[data-copy]')!;
    const track = this.querySelector<HTMLElement>('[data-track]')!;
    const readout = this.querySelector<HTMLElement>('[data-readout]')!;
    const residues = Array.from(track.querySelectorAll<HTMLElement>('[data-note]'));
    let active = -1;
    const show = (index: number) => {
      residues[active]?.classList.remove('active');
      active = Math.max(0, Math.min(residues.length - 1, index));
      residues[active].classList.add('active');
      readout.textContent = residues[active].dataset.note!;
    };

    copy.hidden = readout.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.dataset.sequence!);
        copy.textContent = 'Copied';
        recordEvent('sequence_copy');
      } catch {
        copy.textContent = 'Copy failed. Select the text';
      }
      setTimeout(() => { copy.textContent = 'Copy sequence'; }, 2000);
    });

    track.tabIndex = 0;
    track.addEventListener('focus', () => { if (active < 0) show(0); });
    track.addEventListener('pointerover', (event) => {
      const index = event.target instanceof HTMLElement ? residues.indexOf(event.target) : -1;
      if (index >= 0) show(index);
    });
    track.addEventListener('keydown', (event) => {
      const to = { ArrowRight: active + 1, ArrowLeft: active - 1, ArrowDown: active + 10, ArrowUp: active - 10, Home: 0, End: residues.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      show(to);
    });
  }
}
if (!customElements.get('ph-sequence')) customElements.define('ph-sequence', PhSequence);
