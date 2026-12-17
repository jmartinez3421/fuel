import { describe, expect, it } from 'vitest';
import { defaultProfile } from '../../components/ProfileSteps';
import { FOOD_BY_ID } from '../../data/foods';
import { checkFood } from '../foodFilter';
import { computeTargets } from '../nutrition';
import { COOKING_OIL } from '../nutritionConfig';
import { ensureWeek, fitsHole, generateDay, mainCarb, mealKey, mealLactose, mealOptions, regenerateMeal, replaceMeal, SLOT_MOMENT, solveQuantities, sumItems, swapItem, TEMPLATE_BY_ID } from '../planner';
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
  it('con muchas kcal y raciones realistas el día no se queda corto (±10 %), también en dieta básica', () => {
    for (const simpleDiet of [false, true])
      for (const meals of [3, 4]) {
        const p: Profile = { ...jordi(), weightKg: 90, goal: 'ganar', pace: 'rapido', workType: 'fisico', simpleDiet, mealsPerDay: Array(7).fill(meals) };
        for (let run = 0; run < 5; run++)
          for (const d of Object.values(ensureWeek(p, {}).plans)) {
            const t = sumItems(d.meals.flatMap((m) => m.items));
            expect((d.target.kcal - t.kcal) / d.target.kcal, `${meals} tomas, básica=${simpleDiet}: ${Math.round(t.kcal)} de ${d.target.kcal}`).toBeLessThan(0.1);
          }
      }
  });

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
          // con 2 comidas (≈1.400 kcal cada una) no se llega con raciones realistas: la app avisa al elegirlo
          expect(Math.abs(t.kcal - d.target.kcal) / d.target.kcal, `${dietStyle} ${n}`).toBeLessThan(n === 2 ? 0.2 : 0.12);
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

describe('cantidades realistas', () => {
  const allMeals = (p: Profile, weeks: number) =>
    Array.from({ length: weeks }, () => Object.values(ensureWeek(p, {}).plans)).flat().flatMap((d) => d.meals);

  it('caso real: arroz + filete + zanahoria + aceite para ~1.000 kcal no pone 224 g de arroz ni 30 g de aceite', () => {
    const items = [
      { foodId: 'ternera_magra', grams: 0, role: 'p' as const },
      { foodId: 'arroz_blanco', grams: 0, role: 'c' as const },
      { foodId: 'zanahoria', grams: 0, role: 'fixed' as const },
      { foodId: 'aceite_oliva', grams: 0, role: 'f' as const },
    ];
    const res = solveQuantities(items, { kcal: 1000, p: 45, c: 135, f: 30 }, jordi());
    const g = Object.fromEntries(res.map((i) => [i.foodId, i.grams]));
    expect(g.arroz_blanco).toBeLessThanOrEqual(175);
    expect(g.aceite_oliva).toBeLessThanOrEqual(COOKING_OIL.maxG);
    expect(g.ternera_magra).toBeLessThanOrEqual(200);
  });

  it('ningún alimento pasa de su ración máxima por comida', () => {
    for (const m of allMeals(jordi(), 15))
      for (const it of m.items) {
        const f = FOOD_BY_ID[it.foodId];
        expect(it.grams, `${m.slot} ${it.foodId}`).toBeLessThanOrEqual(f.max);
        if (/^(arroz|pasta)/.test(f.id)) expect(it.grams, it.foodId).toBeLessThanOrEqual(175);
      }
  });

  it('el aceite se reparte: cada plato cocinado lleva 5–15 g y ninguna comida lo concentra', () => {
    const p = jordi();
    for (let run = 0; run < 15; run++) {
      for (const d of Object.values(ensureWeek(p, {}).plans)) {
        const oil = d.meals.map((m) => m.items.filter((i) => i.foodId === COOKING_OIL.id).reduce((a, i) => a + i.grams, 0));
        for (const g of oil) if (g > 0) expect(g).toBeGreaterThanOrEqual(COOKING_OIL.minG);
        for (const g of oil) expect(g).toBeLessThanOrEqual(COOKING_OIL.maxG);
        for (const m of d.meals) {
          const tpl = m.templateId ? TEMPLATE_BY_ID[m.templateId] : undefined;
          const needsOil = tpl?.huecos.some((h) => h.cocina && h.solo_ids?.length === 1);
          if (needsOil) expect(m.items.some((i) => i.foodId === COOKING_OIL.id), `${m.templateId} sin aceite`).toBe(true);
        }
      }
    }
  });

  it('si no llega con raciones normales, añade acompañamiento o alimentos más calóricos (y aun así cuadra el día)', () => {
    // 95 kg, volumen: ~3.500 kcal en 4 comidas
    const p: Profile = { ...jordi(), weightKg: 95, heightCm: 188, goal: 'ganar', pace: 'rapido' };
    for (let run = 0; run < 10; run++)
      for (const d of Object.values(ensureWeek(p, {}).plans)) {
        const t = sumItems(d.meals.flatMap((m) => m.items));
        expect(Math.abs(t.kcal - d.target.kcal) / d.target.kcal, `${d.date} ${t.kcal} / ${d.target.kcal}`).toBeLessThan(0.12);
        // comidas de más de 1.000 kcal: la ración máxima crece como mucho un 30 %
        for (const m of d.meals)
          for (const it of m.items) {
            const f = FOOD_BY_ID[it.foodId];
            expect(it.grams).toBeLessThanOrEqual(f.group === 'cereales' ? f.max : f.max * 1.3 + 5);
          }
      }
  });

  it('las comidas son platos cocinables: cada alimento está en un hueco de su plato', () => {
    for (const m of allMeals(jordi(), 10)) {
      const tpl = TEMPLATE_BY_ID[m.templateId!];
      expect(tpl, m.templateId).toBeTruthy();
      for (const it of m.items) {
        const h = tpl.huecos[it.hole!];
        expect(h && fitsHole(FOOD_BY_ID[it.foodId], h, SLOT_MOMENT[m.slot]), `${tpl.id}: ${it.foodId}`).toBe(true);
      }
      // una sola proteína principal de carne/pescado por plato
      const animal = m.items.filter((i) => ['carnes', 'pescados'].includes(FOOD_BY_ID[i.foodId].group) && !FOOD_BY_ID[i.foodId].tags.includes('embutido'));
      expect(animal.length, `${tpl.id}: ${m.items.map((i) => i.foodId)}`).toBeLessThanOrEqual(1);
    }
  });

  it('al cambiar un alimento no arrastra el tope del anterior', () => {
    const it = swapItem(jordi(), { foodId: 'pan_trigo', grams: 60, role: 'c', extra: true, maxG: 60 }, 'arroz_blanco');
    expect(it.maxG).toBeUndefined();
  });
});

describe('dieta básica', () => {
  const basic = (): Profile => ({ ...jordi(), simpleDiet: true });

  it('cada toma lleva el mismo hidrato base toda la semana y varían las proteínas', () => {
    for (let run = 0; run < 10; run++) {
      const days = Object.values(ensureWeek(basic(), {}).plans);
      for (const slot of ['desayuno', 'comida', 'merienda', 'cena'] as const) {
        const carbs = new Set(days.map((d) => mainCarb(d.meals.find((m) => m.slot === slot)!)));
        expect(carbs.size, `${slot}: ${[...carbs]}`).toBe(1);
      }
      const proteins = new Set(
        days.flatMap((d) => d.meals.filter((m) => m.slot === 'comida' || m.slot === 'cena')).flatMap((m) => m.items.filter((i) => i.role === 'p').map((i) => i.foodId)),
      );
      expect(proteins.size).toBeGreaterThanOrEqual(4);
      for (const d of days) {
        const t = sumItems(d.meals.flatMap((m) => m.items));
        expect(Math.abs(t.kcal - d.target.kcal) / d.target.kcal).toBeLessThan(0.1);
      }
    }
  });

  it('respeta el hidrato de los días que se conservan', () => {
    const { plans } = ensureWeek(basic(), {});
    const first = Object.keys(plans).sort()[0];
    plans[first] = { ...plans[first], edited: true };
    const comida = mainCarb(plans[first].meals.find((m) => m.slot === 'comida')!);
    const { plans: again } = ensureWeek(basic(), plans, { regenerateGenerated: true });
    for (const d of Object.values(again)) expect(mainCarb(d.meals.find((m) => m.slot === 'comida')!)).toBe(comida);
  });

  it('«Otra opción» mantiene el hidrato y cambia el resto', () => {
    const p = basic();
    const day = generateDay(p, new Date());
    const i = day.meals.findIndex((m) => m.slot === 'comida');
    const carb = mainCarb(day.meals[i]);
    for (let k = 0; k < 10; k++) expect(mainCarb(regenerateMeal(p, day, i).meals[i])).toBe(carb);
  });

  it('«Otra opción» propone varias alternativas distintas para elegir', () => {
    const p = jordi();
    const day = generateDay(p, new Date());
    const i = day.meals.findIndex((m) => m.slot === 'comida');
    const opts = mealOptions(p, day, i);
    expect(opts.length).toBeGreaterThanOrEqual(3);
    const keys = opts.map(mealKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain(mealKey(day.meals[i]));
    for (const m of opts) {
      expect(m.slot).toBe('comida');
      expect(Math.abs(sumItems(m.items).kcal - m.target.kcal)).toBeLessThan(m.target.kcal * 0.35);
    }
    const next = replaceMeal(day, i, opts[1]);
    expect(next.meals[i]).toBe(opts[1]);
    expect(next.edited).toBe(true);
    expect(next.meals.filter((_, j) => j !== i)).toEqual(day.meals.filter((_, j) => j !== i));
  });

  it('en dieta básica las alternativas mantienen el hidrato', () => {
    const p = basic();
    const day = generateDay(p, new Date());
    const i = day.meals.findIndex((m) => m.slot === 'comida');
    const carb = mainCarb(day.meals[i]);
    for (const m of mealOptions(p, day, i)) expect(mainCarb(m)).toBe(carb);
  });

  it('sin la opción, los hidratos de la comida varían', () => {
    const carbs = new Set(Object.values(ensureWeek(jordi(), {}).plans).map((d) => mainCarb(d.meals.find((m) => m.slot === 'comida')!)));
    expect(carbs.size).toBeGreaterThan(1);
  });
});
