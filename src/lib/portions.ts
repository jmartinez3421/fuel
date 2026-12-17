import { FOOD_BY_ID } from '../data/foods';
import type { PlanItem } from '../types';

/** Cantidad de un alimento para mostrar: unidades (con sus gramos), ml o g. */
export function gramsLabel(item: PlanItem) {
  const f = FOOD_BY_ID[item.foodId];
  if (f?.unit) {
    const n = Math.round((item.grams / f.unit.g) * 10) / 10;
    return { main: `${n}`, unit: `${f.unit.name}${n === 1 ? '' : 's'} · ${item.grams} g` };
  }
  const ml = f && (f.id.startsWith('leche') || f.id.startsWith('bebida') || f.id === 'kefir' || f.id.startsWith('zumo'));
  return { main: `${item.grams}`, unit: ml ? 'ml' : 'g' };
}
