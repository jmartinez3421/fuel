import type { Meal, PlanItem } from '../types';

/**
 * Cambia el orden de las comidas del día arrastrando una a otra posición.
 * Cada posición conserva su momento del día (slot) y su objetivo de macros:
 * lo que se mueve es el contenido (alimentos, plantilla, tanda, hecha).
 * Así, llevar la merienda arriba la convierte en el desayuno.
 */
export function reorderMeals(meals: Meal[], from: number, to: number): Meal[] {
  if (from === to || !meals[from] || to < 0 || to >= meals.length) return meals;
  const contents = meals.slice();
  const [moved] = contents.splice(from, 1);
  contents.splice(to, 0, moved);
  return contents.map((c, i) => ({ ...c, slot: meals[i].slot, target: meals[i].target }));
}

/**
 * Mueve un alimento a otra comida (o a otra posición de la misma).
 * `toIndex` cuenta las filas de destino sin el alimento que se mueve.
 * Si cambia de comida pasa a ser fijo: ya no ocupa un hueco de la plantilla.
 */
export function moveFood(meals: Meal[], from: { meal: number; item: number }, toMeal: number, toIndex: number): Meal[] {
  const src = meals[from.meal];
  if (!src?.items[from.item] || !meals[toMeal]) return meals;
  if (toMeal === from.meal && toIndex === from.item) return meals;
  const next = meals.map((m) => ({ ...m, items: m.items.slice() }));
  const [it] = next[from.meal].items.splice(from.item, 1);
  const moved: PlanItem = toMeal === from.meal ? it : { ...it, role: 'fixed', hole: undefined };
  const list = next[toMeal].items;
  list.splice(Math.max(0, Math.min(toIndex, list.length)), 0, moved);
  return next;
}
