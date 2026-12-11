import { FOOD_BY_ID, OTHER_SHOPS, SHOP_SECTIONS } from '../data/foods';
import type { Food } from '../types';

export interface ShopRow {
  food: Food;
  grams: number;
  /** envases a comprar; null si es a granel o no hay producto en Mercadona */
  packs: number | null;
}

export interface ShopSection {
  section: string;
  rows: ShopRow[];
}

/** Agrupa los gramos totales por sección de Mercadona, en orden de recorrido. */
export function shoppingList(totals: Record<string, number>): ShopSection[] {
  const bySection = new Map<string, ShopRow[]>();
  for (const [id, grams] of Object.entries(totals)) {
    const food = FOOD_BY_ID[id];
    if (!food || grams <= 0) continue;
    const section = food.shop?.section ?? OTHER_SHOPS;
    const packG = food.shop?.packG ?? null;
    const row: ShopRow = { food, grams, packs: packG ? Math.max(1, Math.ceil(grams / packG)) : null };
    bySection.set(section, [...(bySection.get(section) ?? []), row]);
  }
  const order = [...SHOP_SECTIONS, OTHER_SHOPS];
  return [...bySection.entries()]
    .sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
    .map(([section, rows]) => ({ section, rows: rows.sort((x, y) => x.food.name.localeCompare(y.food.name, 'es')) }));
}
