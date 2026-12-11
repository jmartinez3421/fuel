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

export interface BuyAmount {
  /** número que se muestra grande (unidades o peso) */
  amount: string;
  unit: string;
  /** formato del producto o nota */
  detail: string;
  /** envases o unidades a comprar (para la lista real); 1 si va a peso */
  count: number;
}

/** Cómo se muestra lo que hay que comprar de un alimento para unos gramos dados. */
export function buyAmount(food: Food, grams: number): BuyAmount {
  const packG = food.shop?.packG ?? null;
  const packs = packG ? Math.max(1, Math.ceil(grams / packG)) : null;
  const detail = food.shop
    ? packs
      ? `${packs} × ${food.shop.format}`
      : food.shop.format
    : food.note ?? 'No se vende en Mercadona';
  if (food.unit && food.unit.name !== 'vaso') {
    const n = Math.max(1, Math.ceil(grams / food.unit.g));
    return { amount: String(n), unit: plural(food.unit.name, n), detail, count: packs ?? n };
  }
  const kg = grams >= 1000;
  return {
    amount: kg ? (grams / 1000).toFixed(1).replace('.', ',') : String(Math.round(grams)),
    unit: kg ? 'kg' : 'g',
    detail,
    count: packs ?? 1,
  };
}

export function plural(name: string, n: number) {
  if (n === 1) return name;
  return /[aeiouáéíóú]$/i.test(name) ? `${name}s` : `${name}es`;
}
