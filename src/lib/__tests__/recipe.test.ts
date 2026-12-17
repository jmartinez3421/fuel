import { describe, expect, it } from 'vitest';
import { defaultProfile } from '../../components/ProfileSteps';
import { ensureWeek } from '../planner';
import { buildRecipe, shortName } from '../recipe';
import type { Meal, Profile } from '../../types';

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
  answers: { ...defaultProfile().answers, ajoCebolla: 'si' },
});

const meals = (p: Profile, runs = 15): Meal[] => {
  const out: Meal[] = [];
  for (let r = 0; r < runs; r++) for (const d of Object.values(ensureWeek(p, {}).plans)) out.push(...d.meals);
  return out;
};

describe('recetas', () => {
  it('cada alimento de la comida sale en los pasos y no se cuelan ingredientes no aptos', () => {
    const p = jordi();
    for (const m of meals(p)) {
      const r = buildRecipe(m, p);
      const text = r.steps.join(' ').toLowerCase();
      expect(r.steps.length, m.templateId).toBeGreaterThan(0);
      expect(text).not.toContain('§');
      for (const it of m.items) expect(text, `${r.title}: ${it.foodId}\n${r.steps.join('\n')}`).toContain(shortName(it.foodId).toLowerCase());
      // ajo y cebolla solo si están en la comida (Jordi tiene fructanos marcados)
      if (!m.items.some((i) => i.foodId === 'cebolla')) expect(text).not.toMatch(/cebolla/);
      if (!m.items.some((i) => i.foodId === 'ajo')) expect(text).not.toMatch(/\bajo\b/);
      expect(r.tips.join(' ')).not.toMatch(/diente de ajo laminado/);
      expect(r.ingredients.length).toBe(m.items.length);
    }
  });

  it('sigue la comida editada: los gramos nuevos salen en los pasos', () => {
    const p = jordi();
    const m: Meal = {
      slot: 'comida',
      templateId: 'salteado_arroz',
      target: { kcal: 0, p: 0, c: 0, f: 0 },
      items: [
        { foodId: 'pollo_pechuga', grams: 185, role: 'fixed' },
        { foodId: 'patata', grams: 300, role: 'fixed' },
        { foodId: 'calabacin', grams: 150, role: 'fixed' },
        { foodId: 'aceite_oliva', grams: 10, role: 'fixed' },
      ],
    };
    const r = buildRecipe(m, p);
    // sin arroz ya no es un salteado: pasa a plancha con guarnición
    expect(r.method).toBe('plancha');
    expect(r.steps.join(' ')).toContain('185 g de pollo');
    expect(r.steps.join(' ')).toContain('300 g de patata');
  });

  it('platos nuevos (paella, wok, fajitas, cuscús, poke, chili, wrap): receta propia con todos sus alimentos', () => {
    // sin intolerancias, para que salgan todos los alimentos nuevos
    const p: Profile = { ...jordi(), hasLactoseIntolerance: false, hasFructoseIntolerance: false, answers: defaultProfile().answers };
    const expected: Record<string, string> = {
      paella: 'paella',
      wok_fideos: 'wok',
      fajitas: 'wrap',
      wrap: 'wrap',
      cuscus: 'salteado',
      poke: 'poke',
      chili: 'guiso',
    };
    const seen = new Set<string>();
    for (const m of meals({ ...p, mealsPerDay: Array(7).fill(5) }, 25)) {
      if (!m.templateId || !(m.templateId in expected)) continue;
      seen.add(m.templateId);
      const r = buildRecipe(m, p);
      const text = r.steps.join(' ').toLowerCase();
      expect(r.method, m.templateId).toBe(expected[m.templateId]);
      expect(text).not.toContain('§');
      for (const it of m.items) expect(text, `${r.title}: ${it.foodId}\n${r.steps.join('\n')}`).toContain(shortName(it.foodId).toLowerCase());
      if (m.templateId === 'chili') expect(r.title).toMatch(/^Chili de /);
    }
    expect([...seen].sort()).toEqual(Object.keys(expected).sort());
  });
});
