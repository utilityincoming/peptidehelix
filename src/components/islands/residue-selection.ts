/** Shared state uses the compound's numbering, even before the model is loaded. */
export function selectedPosition(record: HTMLElement): number | undefined {
  const value = record.dataset.selectedPosition;
  return value === undefined ? undefined : Number(value);
}

export function selectPosition(record: HTMLElement, position?: number) {
  if (position === selectedPosition(record)) return;
  if (position === undefined) {
    delete record.dataset.selectedPosition;
  } else {
    if (!Number.isInteger(position) || !record.querySelector(`[data-track] [data-position="${position}"]`)) return;
    record.dataset.selectedPosition = String(position);
  }
  record.dispatchEvent(new Event('residue-change'));
}
