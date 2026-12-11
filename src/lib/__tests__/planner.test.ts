import { describe, expect, it } from 'vitest';
import { defaultProfile } from '../../components/ProfileSteps';
import { FOOD_BY_ID } from '../../data/foods';
import { checkFood } from '../foodFilter';
import { computeTargets } from '../nutrition';
import { ensureWeek, mealLactose, sumItems } from '../planner';
import type { Profile } from '../../types';

const jordi = (): Profile => ({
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
});

describe('nutrición', () => {
  it('ejemplo de la spec: 80 kg, 180 cm, 30 años, 4 entrenos ≈ 2.760 kcal', () => {
    const t = computeTargets(jordi());
    expect(Math.abs(t.avg.kcal - 2760)).toBeLessThan(30);
    expect(t.avg.p).toBe(160);
  });
});

describe('filtros', () => {
  it('lactosa moderada + fructosa: fuera leche entera, manzana, miel y melocotón (sorbitol "no lo sé")', () => {
    const p = jordi();
    for (const id of ['leche_entera', 'manzana', 'miel', 'melocoton', 'queso_fresco'])
      expect(checkFood(FOOD_BY_ID[id], p).ok, id).toBe(false);
    for (const id of ['leche_sin_lactosa', 'platano', 'arroz_blanco', 'queso_curado'])
      expect(checkFood(FOOD_BY_ID[id], p).ok, id).toBe(true);
    expect(checkFood(FOOD_BY_ID['yogur_natural'], p).maxPerMeal).toBe(125);
  });
});

describe('generador', () => {
  it('genera 7 días que respetan intolerancias, lactosa por comida y se acercan a los macros', () => {
    const p = jordi();
    for (let run = 0; run < 20; run++) {
      const { plans } = ensureWeek(p, {});
      const days = Object.values(plans);
      expect(days.length).toBe(7);
      for (const d of days) {
        for (const m of d.meals) {
          expect(m.items.length, `${d.date} ${m.slot}`).toBeGreaterThan(0);
          expect(mealLactose(m.items)).toBeLessThanOrEqual(6.01);
          for (const it of m.items) expect(checkFood(FOOD_BY_ID[it.foodId], p).ok, it.foodId).toBe(true);
        }
        const t = sumItems(d.meals.flatMap((m) => m.items));
        expect(Math.abs(t.kcal - d.target.kcal) / d.target.kcal, `${d.date} kcal ${t.kcal} vs ${d.target.kcal}`).toBeLessThan(0.1);
      }
    }
  });

  it('no regenera días editados y completa los que faltan', () => {
    const p = jordi();
    const { plans } = ensureWeek(p, {});
    const first = Object.keys(plans).sort()[0];
    plans[first] = { ...plans[first], edited: true };
    const { plans: again, created } = ensureWeek(p, plans, { regenerateGenerated: true });
    expect(again[first]).toBe(plans[first]);
    expect(created).toBe(6);
  });
});

describe('perfiles variados', () => {
  it('2–6 comidas, estilos y alergias: sin comidas vacías', () => {
    const styles = ['omnivoro', 'sin_cerdo', 'pescetariano', 'vegetariano'] as const;
    for (const n of [2, 3, 4, 5, 6])
      for (const dietStyle of styles) {
        const p: Profile = {
          ...jordi(),
          dietStyle,
          mealsPerDay: Array(7).fill(n),
          allergies: n === 5 ? ['huevo', 'frutos_cascara'] : [],
          answers: { ...jordi().answers, ajoCebolla: 'si', legumbres: 'si', trigo: 'aveces' },
        };
        const { plans } = ensureWeek(p, {});
        for (const d of Object.values(plans)) {
          expect(d.meals.length).toBe(n);
          for (const m of d.meals) expect(m.items.length, `${dietStyle} ${n} ${m.slot}`).toBeGreaterThan(0);
          const t = sumItems(d.meals.flatMap((m) => m.items));
          expect(Math.abs(t.kcal - d.target.kcal) / d.target.kcal, `${dietStyle} ${n}`).toBeLessThan(n === 2 ? 0.22 : 0.12);
        }
      }
  });
});

describe('doble sesión', () => {
  it('cuenta las sesiones en el gasto y da más hidratos al día doble sin cambiar el total semanal', () => {
    const base = jordi();
    const doble: Profile = { ...base, sessions: [['manana', 'tarde'], [], ['manana', 'tarde'], [], ['tarde'], [], []] };
    const t = computeTargets(doble);
    const c2 = t.forSessions(2).c, c1 = t.forSessions(1).c, c0 = t.forSessions(0).c;
    expect(c2).toBeGreaterThan(c1);
    expect(c1).toBeGreaterThan(c0);
    const week = 2 * c2 + c1 + 4 * c0;
    expect(Math.abs(week - 7 * t.avg.c)).toBeLessThan(5);
    const { plans } = ensureWeek(doble, {});
    const lunes = Object.values(plans).find((d) => d.sessions === 2);
    expect(lunes).toBeTruthy();
    expect(lunes!.target.c).toBe(c2);
  });
});
