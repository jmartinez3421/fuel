import { FOODS } from '../data/foods';
import type { Food, Profile } from '../types';
import { fructoseGrade, lactoseGrade, tagFilters } from './tolerance';

const TAG_REASON: Record<string, string> = {
  fructanos: 'Fructanos (ajo, cebolla…)',
  trigo: 'Trigo',
  gos: 'Legumbres (GOS)',
  sorbitol: 'Sorbitol',
};

export interface FoodVerdict {
  ok: boolean;
  reason?: string;
  /** Ración máxima por comida si es "limitado" para este perfil. */
  maxPerMeal?: number;
}

const STYLE_RANK: Record<string, number> = { vegano: 0, vegetariano: 1, pescetariano: 2, omnivoro: 3 };
const PROFILE_RANK: Record<Profile['dietStyle'], number> = {
  vegano: 0,
  vegetariano: 1,
  pescetariano: 2,
  sin_cerdo: 3,
  omnivoro: 3,
};

/** ¿Puede este perfil comer este alimento? (spec: filtros duros + preferencias) */
export function checkFood(food: Food, p: Profile, ignorePrefs = false): FoodVerdict {
  if (!ignorePrefs) {
    const pref = p.foodPrefs[food.id];
    if (pref === 'no_gusta') return { ok: false, reason: 'No te gusta' };
    if (pref === 'sienta_mal') return { ok: false, reason: 'Te sienta mal' };
  }
  for (const a of food.allergens) if ((p.allergies as string[]).includes(a)) return { ok: false, reason: `Alergia: ${a}` };

  const minRank = Math.min(...food.styles.map((s) => STYLE_RANK[s] ?? 3));
  if (minRank > PROFILE_RANK[p.dietStyle]) return { ok: false, reason: 'No encaja con tu estilo de dieta' };
  if (p.dietStyle === 'sin_cerdo' && food.tags.includes('cerdo')) return { ok: false, reason: 'Sin cerdo' };

  let maxPerMeal: number | undefined;
  const limit = (g: number) => (maxPerMeal = Math.min(maxPerMeal ?? Infinity, g));
  const lactose = lactoseGrade(p);
  if (lactose) {
    if (food.lactose === 'no_apto') {
      if (lactose !== 'leve') return { ok: false, reason: 'Lactosa' };
      limit(food.typical);
    }
    if (food.lactose === 'limitado') {
      if (lactose === 'estricta') return { ok: false, reason: 'Lactosa' };
      if (lactose === 'moderada' && food.maxServing) limit(food.maxServing);
    }
  }
  const fructose = fructoseGrade(p);
  if (fructose) {
    if (food.fructose === 'no_apto') return { ok: false, reason: 'Fructosa' };
    if (food.fructose === 'limitado') {
      if (fructose === 'estricta') return { ok: false, reason: 'Fructosa' };
      if (food.maxServing) limit(food.maxServing);
    }
  }
  const filters = tagFilters(p);
  for (const tag of food.tags) {
    const f = filters[tag];
    if (f === 'si') return { ok: false, reason: TAG_REASON[tag] ?? tag };
    if (f === 'aveces') limit(Math.max(food.min, Math.round(food.typical * 0.5 / 5) * 5));
  }
  return { ok: true, maxPerMeal };
}

export function allowedFoods(p: Profile): Food[] {
  return FOODS.filter((f) => checkFood(f, p).ok);
}

/**
 * Máximo en gramos que el generador puede poner de este alimento en una comida.
 * `scale` agranda la ración realista en comidas muy grandes (nunca los límites
 * por intolerancia).
 */
export function maxGrams(food: Food, p: Profile, scale = 1): number {
  const v = checkFood(food, p, true);
  const max = scale > 1 ? Math.round((food.max * scale) / 5) * 5 : food.max;
  return Math.min(max, v.maxPerMeal ?? Infinity);
}
