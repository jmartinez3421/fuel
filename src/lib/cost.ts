import { FOOD_BY_ID, FOODS } from '../data/foods';
import type { Budget, DayPlan, Food, PlanItem, Profile } from '../types';
import { BUDGET } from './nutritionConfig';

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

/** € totales de unos gramos por alimento (la lista de la compra). */
export function totalsCost(totals: Record<string, number>): number {
  return Object.entries(totals).reduce((a, [id, g]) => a + foodCost(FOOD_BY_ID[id], g), 0);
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

/** Penalización por precio al comparar platos (€ por 1.000 kcal × peso del presupuesto). */
export function mealCostPenalty(items: PlanItem[], kcal: number, p: Profile): number {
  const k = BUDGET[budgetOf(p)].mealCost;
  if (!k || kcal <= 0) return 0;
  return (k * itemsCost(items) * 1000) / kcal;
}

/** «12,40 €» */
export function formatEuros(v: number, decimals = 0): string {
  return `${v.toLocaleString('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} €`;
}
