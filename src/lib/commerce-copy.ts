import type { Compound } from './schema';

type Reg = NonNullable<Compound['commerce']>['regulatory'];

/** Two sentences: what the approved product is, and that this vial is not that product. */
export function regulatorySentences(r: Reg): [string, string] {
  return [r.approval_note.trim(), 'This vial is not that product.'];
}
