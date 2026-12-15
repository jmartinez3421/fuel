import { describe, expect, it } from 'vitest';
import { defaultProfile } from '../../components/ProfileSteps';
import { addDays, toISO } from '../dates';
import { batchPosition, ensureWeek, generateDay, isCooked, mealKey, rateMeal, sumItems, syncBatches } from '../planner';
import { buildBatchRecipe } from '../recipe';
import type { DayPlan, Profile } from '../../types';

const base = (): Profile => ({
  ...defaultProfile(),
  name: 'Test',
  age: 30,
  heightCm: 180,
  weightKg: 80,
  goal: 'mantener',
  sessions: [['tarde'], ['tarde'], [], ['tarde'], ['tarde'], [], []],
  hasLactoseIntolerance: true,
  hasFructoseIntolerance: true,
  fructose: 'moderada',
});

const main = (d: DayPlan) => d.meals.filter((m) => m.slot === 'comida' || m.slot === 'cena');

describe('cocinar por tandas', () => {
  it('con tandas de 2 días, comida y cena se repiten con los mismos gramos y el día cuadra', () => {
    const p = { ...base(), batchDays: 2 };
    const { plans } = ensureWeek(p, {});
    const keys = Object.keys(plans).sort();
    let followers = 0;
    for (let i = 1; i < keys.length; i++) {
      const d = plans[keys[i]];
      const prev = plans[keys[i - 1]];
      for (const m of main(d)) {
        if (!isCooked(m)) continue;
        followers++;
        const src = prev.meals.find((x) => x.slot === m.slot)!;
        expect(m.items).toEqual(src.items);
        expect(m.batch!.cookedOn).toBe(src.batch!.cookedOn);
        expect(m.batch!.n).toBe(src.batch!.n + 1);
      }
      const t = sumItems(d.meals.flatMap((m) => m.items));
      expect(Math.abs(t.kcal - d.target.kcal) / d.target.kcal, keys[i]).toBeLessThan(0.12);
    }
    expect(followers).toBeGreaterThanOrEqual(4);
  });

  it('el día de cocinar, la receta es para todos los tuppers', () => {
    const p = { ...base(), batchDays: 3 };
    let date = new Date();
    while (batchPosition(p, date).pos !== 0) date = addDays(date, 1);
    const d = generateDay(p, date);
    const m = main(d).find((x) => x.batch)!;
    expect(m.batch).toMatchObject({ n: 1, of: 3, cookedOn: toISO(date) });
    const r = buildBatchRecipe(m, p);
    expect(r.steps.at(-1)).toMatch(/Reparte en 3 tuppers/);
    const next = generateDay(p, addDays(date, 1), undefined, undefined, undefined, undefined, d);
    const tup = next.meals.find((x) => x.slot === m.slot)!;
    expect(buildBatchRecipe(tup, p).steps[0]).toMatch(/tupper 2 de 3/);
  });

  it('si cambias lo que cocinas, los tuppers de los días siguientes cambian con ello', () => {
    const p = { ...base(), batchDays: 2 };
    let date = new Date();
    while (batchPosition(p, date).pos !== 0) date = addDays(date, 1);
    const d1 = generateDay(p, date);
    const d2 = generateDay(p, addDays(date, 1), undefined, undefined, undefined, undefined, d1);
    const mi = d1.meals.findIndex((m) => m.batch);
    const edited: DayPlan = { ...d1, edited: true, meals: d1.meals.map((m, i) => (i === mi ? { ...m, items: m.items.map((it) => ({ ...it, grams: it.grams + 10 })) } : m)) };
    const out = syncBatches(p, { [d1.date]: edited, [d2.date]: d2 }, d1.date);
    const tup = out[d2.date].meals.find((m) => m.slot === d1.meals[mi].slot)!;
    expect(tup.items).toEqual(edited.meals[mi].items);
  });

  it('sin tandas no hay tuppers', () => {
    const { plans } = ensureWeek(base(), {});
    expect(Object.values(plans).flatMap((d) => d.meals).some((m) => m.batch)).toBe(false);
  });
});

describe('valorar comidas', () => {
  it('una comida que no gusta no se vuelve a proponer', () => {
    let p = base();
    const day = generateDay(p, new Date());
    const meal = main(day)[0];
    p = rateMeal(p, meal, 'no_gusta', 'x');
    const key = mealKey(meal);
    for (let i = 0; i < 4; i++) {
      const { plans } = ensureWeek(p, {});
      for (const d of Object.values(plans)) for (const m of d.meals) expect(mealKey(m)).not.toBe(key);
    }
  });

  it('una favorita vuelve a salir en la semana, como mucho 2 veces', () => {
    let p = base();
    const day = generateDay(p, new Date());
    const meal = main(day)[0];
    p = rateMeal(p, meal, 'favorita', 'x');
    const key = mealKey(meal);
    let weeksWithIt = 0;
    for (let i = 0; i < 6; i++) {
      const { plans } = ensureWeek(p, {});
      const n = Object.values(plans).flatMap((d) => d.meals).filter((m) => mealKey(m) === key).length;
      expect(n).toBeLessThanOrEqual(2);
      if (n > 0) weeksWithIt++;
    }
    expect(weeksWithIt).toBeGreaterThanOrEqual(4);
  });
});
