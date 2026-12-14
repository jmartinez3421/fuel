import { describe, expect, it } from 'vitest';
import { defaultProfile } from '../../components/ProfileSteps';
import { FOOD_BY_ID, FOODS } from '../../data/foods';
import { checkFood } from '../foodFilter';
import { dayCost, listPrice, relativeCost, shopPrice } from '../cost';
import { addFood, addManual, newList } from '../lists';
import { generateDay, mealLactose, sumItems } from '../planner';
import { addDays } from '../dates';
import type { Budget, Profile } from '../../types';

const jordi = (budget: Budget): Profile => ({
  ...defaultProfile(),
  name: 'Test',
  age: 30,
  heightCm: 180,
  weightKg: 80,
  goal: 'mantener',
  sessions: [['tarde'], ['tarde'], [], ['tarde'], ['tarde'], [], []],
  workType: 'sentado',
  hasLactoseIntolerance: true,
  hasFructoseIntolerance: true,
  fructose: 'moderada',
  budget,
});

function weeks(budget: Budget, n: number) {
  const p = jordi(budget);
  const days = [];
  for (let w = 0; w < n; w++) {
    const weekly = {};
    for (let i = 0; i < 7; i++) days.push(generateDay(p, addDays(new Date(2026, 11, 14), i), weekly));
  }
  return { p, days, cost: days.reduce((a, d) => a + dayCost(d), 0) / n };
}

describe('presupuesto', () => {
  it('todos los alimentos tienen precio', () => {
    expect(FOODS.filter((f) => !f.pricePerKg).map((f) => f.id)).toEqual([]);
  });

  it('pollo, huevo y legumbres salen baratos por proteína; salmón y jamón, caros', () => {
    for (const id of ['pollo_pechuga', 'huevo', 'lentejas_cocidas']) expect(relativeCost(FOOD_BY_ID[id]), id).toBeLessThan(1);
    for (const id of ['salmon', 'jamon_serrano', 'gambas']) expect(relativeCost(FOOD_BY_ID[id]), id).toBeGreaterThan(1);
  });

  it('«Ajustado» abarata la semana claramente y sigue cuadrando macros e intolerancias', () => {
    const libre = weeks('libre', 6);
    const ajustado = weeks('ajustado', 6);
    expect(ajustado.cost).toBeLessThan(libre.cost * 0.85);
    for (const d of ajustado.days) {
      const t = sumItems(d.meals.flatMap((m) => m.items));
      expect(Math.abs(t.kcal - d.target.kcal) / d.target.kcal).toBeLessThan(0.1);
      expect(t.p).toBeGreaterThan(d.target.p * 0.88);
      for (const m of d.meals) {
        expect(mealLactose(m.items)).toBeLessThanOrEqual(6.01);
        for (const it of m.items) expect(checkFood(FOOD_BY_ID[it.foodId], ajustado.p).ok, it.foodId).toBe(true);
      }
    }
  });

  it('la lista de la compra cuenta envases enteros y no pone precio a lo añadido a mano', () => {
    expect(shopPrice(FOOD_BY_ID['pollo_pechuga'], 600)).toBeCloseTo(2 * FOOD_BY_ID['pollo_pechuga'].packPrice!, 2);
    expect(shopPrice(FOOD_BY_ID['arroz_blanco'], 300)).toBeCloseTo(FOOD_BY_ID['arroz_blanco'].packPrice!, 2);
    const l = addManual(addFood(newList('Compra'), 'pollo_pechuga', 600), 'Papel de cocina');
    const m = listPrice(l.items);
    expect(m.priced).toBe(1);
    expect(m.total).toBeCloseTo(2 * FOOD_BY_ID['pollo_pechuga'].packPrice!, 2);
  });
});
