import { describe, expect, it } from 'vitest';
import { moveFood, reorderMeals } from '../reorder';
import type { Meal } from '../../types';

const t = (kcal: number) => ({ kcal, p: 0, c: 0, f: 0 });
const meals = (): Meal[] => [
  { slot: 'desayuno', templateId: 'a', target: t(500), items: [{ foodId: 'avena', grams: 60, role: 'c', hole: 0 }] },
  { slot: 'comida', templateId: 'b', target: t(800), items: [{ foodId: 'arroz', grams: 80, role: 'c', hole: 1 }, { foodId: 'pollo', grams: 150, role: 'p', hole: 0 }] },
  { slot: 'merienda', templateId: 'c', done: true, target: t(300), items: [{ foodId: 'platano', grams: 120, role: 'c', hole: 0 }] },
  { slot: 'cena', templateId: 'd', target: t(700), items: [] },
];

describe('reorderMeals', () => {
  it('la merienda pasa a ser el desayuno y el resto baja una posición', () => {
    const out = reorderMeals(meals(), 2, 0);
    expect(out.map((m) => m.slot)).toEqual(['desayuno', 'comida', 'merienda', 'cena']);
    expect(out.map((m) => m.templateId)).toEqual(['c', 'a', 'b', 'd']);
    expect(out[0].items[0].foodId).toBe('platano');
    expect(out[0].done).toBe(true);
    expect(out[0].target.kcal).toBe(500);
    expect(out[2].target.kcal).toBe(300);
  });
  it('sin cambio devuelve lo mismo', () => {
    const m = meals();
    expect(reorderMeals(m, 1, 1)).toBe(m);
  });
});

describe('moveFood', () => {
  it('mueve un alimento a otra comida en la posición indicada y lo fija', () => {
    const out = moveFood(meals(), { meal: 1, item: 1 }, 0, 0);
    expect(out[0].items.map((i) => i.foodId)).toEqual(['pollo', 'avena']);
    expect(out[0].items[0].role).toBe('fixed');
    expect(out[0].items[0].hole).toBeUndefined();
    expect(out[1].items.map((i) => i.foodId)).toEqual(['arroz']);
  });
  it('reordena dentro de la misma comida sin tocar su hueco', () => {
    const out = moveFood(meals(), { meal: 1, item: 0 }, 1, 1);
    expect(out[1].items.map((i) => i.foodId)).toEqual(['pollo', 'arroz']);
    expect(out[1].items[1].role).toBe('c');
  });
  it('puede soltarse en una comida vacía', () => {
    const out = moveFood(meals(), { meal: 2, item: 0 }, 3, 0);
    expect(out[3].items.map((i) => i.foodId)).toEqual(['platano']);
    expect(out[2].items).toEqual([]);
  });
});
