import { FOOD_BY_ID, FOODS } from '../data/foods';
import type { Budget, DayPlan, Food, PlanItem, Profile, ShopItem } from '../types';
import { BUDGET } from './nutritionConfig';
import { buyAmount } from './shopping';

/** Presupuesto del perfil; sin valor se comporta como antes («libre»). */
export const budgetOf = (p: Profile): Budget => p.budget ?? 'libre';

/** € aproximados de unos gramos de un alimento (0 si no tiene precio). */
export function foodCost(food: Food | undefined, grams: number): number {
  return food?.pricePerKg ? (food.pricePerKg * grams) / 1000 : 0;
}

export const itemCost = (it: PlanItem) => foodCost(FOOD_BY_ID[it.foodId], it.grams);

export function itemsCost(items: PlanItem[]): number {
  return items.reduce((a, it) => a + itemCost(it), 0);
}

export function dayCost(d: DayPlan): number {
  return d.meals.reduce((a, m) => a + itemsCost(m.items), 0);
}

/** € que se pagan en caja por la compra de unos gramos por alimento (envases enteros). */
export function totalsCost(totals: Record<string, number>): number {
  return Object.entries(totals).reduce((a, [id, g]) => a + (shopPrice(FOOD_BY_ID[id], g) ?? 0), 0);
}

/**
 * Lo que cuesta lo que aporta cada alimento en su papel: € por gramo de
 * proteína en las proteínas y lácteos, € por kcal en hidratos y grasas, y € por
 * kg en fruta y verdura (que van en ración fija).
 */
type Metric = 'p' | 'kcal' | 'kg';
function metricOf(f: Food): Metric {
  if (f.role === 'proteina' || f.role === 'lacteo') return f.p >= 2 ? 'p' : 'kcal';
  if (f.role === 'fruta' || f.role === 'verdura' || f.role === 'condimento') return 'kg';
  return 'kcal';
}
function rawCost(f: Food, m: Metric): number | null {
  if (!f.pricePerKg) return null;
  if (m === 'p') return f.p > 0 ? f.pricePerKg / f.p : null;
  if (m === 'kcal') return f.kcal > 0 ? f.pricePerKg / f.kcal : null;
  return f.pricePerKg;
}

/** Mediana de cada medida para poder comparar alimentos de distinto tipo en un mismo hueco. */
const MEDIAN: Record<Metric, number> = (() => {
  const out = {} as Record<Metric, number>;
  for (const m of ['p', 'kcal', 'kg'] as Metric[]) {
    const v = FOODS.filter((f) => metricOf(f) === m)
      .map((f) => rawCost(f, m))
      .filter((x): x is number => x !== null)
      .sort((a, b) => a - b);
    out[m] = v.length ? v[Math.floor(v.length / 2)] : 1;
  }
  return out;
})();

/** Coste relativo de un alimento frente a los de su tipo (1 = normal, <1 = barato). */
export function relativeCost(f: Food): number {
  const m = metricOf(f);
  const c = rawCost(f, m);
  if (c === null) return 1;
  return Math.min(5, Math.max(0.2, c / MEDIAN[m]));
}

/** Factor por el que se multiplica la probabilidad de elegir un alimento según el presupuesto. */
export function cheapWeight(f: Food, p: Profile): number {
  const alpha = BUDGET[budgetOf(p)].alpha;
  return alpha ? relativeCost(f) ** -alpha : 1;
}

/** Preferencia por lo que ya está en la compra de la semana (envases ya abiertos). */
export function reuseWeight(p: Profile): number {
  return BUDGET[budgetOf(p)].reuse;
}

/** Penalización por precio al comparar platos (€ por 1.000 kcal × peso del presupuesto). */
export function mealCostPenalty(items: PlanItem[], kcal: number, p: Profile): number {
  const k = BUDGET[budgetOf(p)].mealCost;
  if (!k || kcal <= 0) return 0;
  return (k * itemsCost(items) * 1000) / kcal;
}

/**
 * Lo que se paga en caja por comprar unos gramos: envases enteros si el
 * producto va envasado, unidades enteras si se compra por piezas y el peso
 * justo si va a granel. null si no hay precio.
 */
export function shopPrice(food: Food | undefined, grams: number): number | null {
  if (!food?.pricePerKg || grams <= 0) return null;
  const { count } = buyAmount(food, grams);
  if (food.shop?.packG && food.packPrice) return count * food.packPrice;
  if (food.unit && food.unit.name !== 'vaso') return (count * food.unit.g * food.pricePerKg) / 1000;
  return (grams * food.pricePerKg) / 1000;
}

/** Precio de un artículo de una lista real: solo los que vienen de la dieta. */
export function shopItemPrice(it: ShopItem): number | null {
  return it.foodId && it.grams ? shopPrice(FOOD_BY_ID[it.foodId], it.grams) : null;
}

/** Total y lo que queda por comprar de una lista (solo artículos con precio). */
export function listPrice(items: ShopItem[]): { total: number; pending: number; priced: number } {
  let total = 0;
  let pending = 0;
  let priced = 0;
  for (const it of items) {
    const v = shopItemPrice(it);
    if (v === null) continue;
    priced++;
    total += v;
    if (!it.completed) pending += v;
  }
  return { total, pending, priced };
}

/** «12,40 €» */
export function formatEuros(v: number, decimals = 0): string {
  return `${v.toLocaleString('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} €`;
}
