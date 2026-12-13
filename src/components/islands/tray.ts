export {};
const tray = document.querySelector<HTMLElement>('.compare-tray')!;
const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('[data-compare]'));
const selected = new Set<HTMLInputElement>();
function update() {
  tray.hidden = selected.size === 0;
  const names = Array.from(selected, box => box.dataset.compare);
  tray.querySelector('span')!.textContent = names.join(' · ') + (selected.size === 1 ? ' — choose at least one more' : ' · ' + selected.size + '/4');
  for (const box of boxes) box.disabled = !box.checked && selected.size === 4;
  const link = tray.querySelector('a')!;
  link.hidden = selected.size < 2;
  link.href = '/compare?ids=' + Array.from(selected, box => box.value).join(',');
}
for (const box of boxes) {
  box.parentElement!.hidden = false;
  box.addEventListener('change', () => {
    if (box.checked) selected.add(box);
    else selected.delete(box);
    update();
  });
}
tray.querySelector('button')!.addEventListener('click', () => {
  for (const box of selected) box.checked = false;
  selected.clear();
  update();
});
window.addEventListener('pageshow', () => {
  for (const box of boxes) if (box.checked) selected.add(box);
  update();
});
