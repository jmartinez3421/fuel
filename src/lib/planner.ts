import { FOOD_BY_ID, FOODS } from '../data/foods';
import raw from '../data/alimentos.json';
import type { DayPlan, Food, Macros, Meal, MealSlot, Moment, PlanItem, Profile, Role } from '../types';
import { allowedFoods, maxGrams } from './foodFilter';
import { LACTOSE_MAX_PER_MEAL, SLOTS_BY_COUNT, TRAINING_DAY_CARB_BOOST } from './nutritionConfig';
import { dayTargets, ZERO } from './nutrition';
import { sessionsOn } from './training';
import type { TrainingTime } from '../types';
import { lactoseGrade } from './tolerance';
import { addDays, toISO, weekdayIndex } from './dates';

/* ------------------------------------------------------------------ */
/* Plantillas de comida (spec v2: "Combinaciones con sentido")         */
/* ------------------------------------------------------------------ */

export interface Hole {
  rol: string | string[];
  grupos?: string[];
  solo_ids?: string[];
  min?: number;
  max?: number;
  obligatorio: boolean;
}
export interface MealTemplate {
  id: string;
  nombre: string;
  momentos: string[];
  huecos: Hole[];
}

export const TEMPLATES: MealTemplate[] = (raw as unknown as { plantillas: MealTemplate[] }).plantillas;
export const TEMPLATE_BY_ID: Record<string, MealTemplate> = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

const SLOT_MOMENT: Record<MealSlot, Moment> = {
  desayuno: 'desayuno',
  media_manana: 'snack',
  comida: 'comida',
  merienda: 'snack',
  cena: 'cena',
  recena: 'snack',
};

/** ¿Encaja este alimento en el hueco? solo_ids manda; si no, rol + grupo + momento. */
export function fitsHole(f: Food, h: Hole, moment: Moment): boolean {
  if (h.solo_ids) return h.solo_ids.includes(f.id);
  const roles = Array.isArray(h.rol) ? h.rol : [h.rol];
  if (!roles.includes(f.role)) return false;
  if (h.grupos && !h.grupos.includes(f.group)) return false;
  return f.moments.includes(moment);
}

/* ------------------------------------------------------------------ */
/* Selección con variedad y favoritos                                  */
/* ------------------------------------------------------------------ */

export type Usage = Record<string, number>;

interface Ctx {
  profile: Profile;
  allowed: Food[];
  /** usos de proteína principal en la semana */
  weekly: Usage;
  usedToday: Set<string>;
}

function pick(list: Food[], ctx: Ctx, mainProtein: boolean): Food | undefined {
  let pool = list;
  // spec: misma proteína principal máx. 1 vez/día y 3 veces/semana (si hay alternativas)
  if (mainProtein) {
    const filtered = pool.filter((f) => !ctx.usedToday.has(f.id) && (ctx.weekly[f.id] ?? 0) < 3);
    if (filtered.length) pool = filtered;
  } else {
    const filtered = pool.filter((f) => !ctx.usedToday.has(f.id));
    if (filtered.length) pool = filtered;
  }
  if (!pool.length) return undefined;
  const weights = pool.map((f) => {
    let w = 1 / (1 + (ctx.weekly[f.id] ?? 0));
    if (ctx.profile.foodPrefs[f.id] === 'favorito') w *= 3;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/* ------------------------------------------------------------------ */
/* Cantidades                                                          */
/* ------------------------------------------------------------------ */

export function itemMacros(item: PlanItem): Macros {
  const f = FOOD_BY_ID[item.foodId];
  if (!f) return ZERO;
  const k = item.grams / 100;
  return { kcal: f.kcal * k, p: f.p * k, c: f.c * k, f: f.f * k };
}

export function sumItems(items: PlanItem[]): Macros {
  return items.reduce(
    (acc, it) => {
      const m = itemMacros(it);
      return { kcal: acc.kcal + m.kcal, p: acc.p + m.p, c: acc.c + m.c, f: acc.f + m.f };
    },
    { ...ZERO },
  );
}

export function mealLactose(items: PlanItem[]): number {
  return items.reduce((a, it) => a + ((FOOD_BY_ID[it.foodId]?.lactoseG ?? 0) * it.grams) / 100, 0);
}

/** Redondeo spec: múltiplos de 5 g o unidades enteras. */
export function roundGrams(food: Food, g: number, max = food.max): number {
  const step = food.unit?.g ?? 5;
  const r = Math.round(g / step) * step;
  return Math.min(max, Math.max(food.min, r));
}

/** Ajusta gramos: proteína → P, hidrato → H, grasa → G; lo fijo queda en su ración típica. */
export function solveQuantities(items: PlanItem[], target: Macros, p: Profile): PlanItem[] {
  const out = items.map((i) => ({ ...i }));
  for (const it of out) {
    if (it.role === 'fixed' && it.grams === 0) {
      const f = FOOD_BY_ID[it.foodId];
      it.grams = roundGrams(f, f.unit?.g ?? f.typical, maxGrams(f, p));
    }
  }
  for (let iter = 0; iter < 8; iter++) {
    for (const role of ['p', 'c', 'f'] as const) {
      const it = out.find((x) => x.role === role);
      if (!it) continue;
      const food = FOOD_BY_ID[it.foodId];
      const per = food[role] / 100;
      if (per <= 0) continue;
      const others = sumItems(out.filter((x) => x !== it));
      it.grams = Math.min(maxGrams(food, p), Math.max(0, (target[role] - others[role]) / per));
    }
  }
  let res = out
    .filter((it) => !(it.role === 'f' && it.grams < FOOD_BY_ID[it.foodId].min * 0.6))
    .map((it) => ({ ...it, grams: roundGrams(FOOD_BY_ID[it.foodId], it.grams, maxGrams(FOOD_BY_ID[it.foodId], p)) }));

  // Límite de lactosa por comida según grado
  const grade = lactoseGrade(p);
  if (grade) {
    const cap = LACTOSE_MAX_PER_MEAL[grade];
    for (let guard = 0; guard < 5 && mealLactose(res) > cap; guard++) {
      const worst = [...res].sort(
        (a, b) => FOOD_BY_ID[b.foodId].lactoseG * b.grams - FOOD_BY_ID[a.foodId].lactoseG * a.grams,
      )[0];
      const f = FOOD_BY_ID[worst.foodId];
      const rest = mealLactose(res.filter((x) => x !== worst));
      const allowedG = Math.floor((((cap - rest) / f.lactoseG) * 100) / 5) * 5;
      if (allowedG < f.min) res = res.filter((x) => x !== worst);
      else res = res.map((x) => (x === worst ? { ...x, grams: allowedG } : x));
    }
  }
  return res;
}

/* ------------------------------------------------------------------ */
/* Reparto del día                                                     */
/* ------------------------------------------------------------------ */

const SLOT_HOUR: Record<MealSlot, number> = {
  desayuno: 8,
  media_manana: 11,
  comida: 14,
  merienda: 17.5,
  cena: 21,
  recena: 23,
};
const TRAIN_HOUR = { manana: 9.5, mediodia: 13, tarde: 18.5, noche: 21.5 };

export function slotsForDay(p: Profile, date: Date): Array<[MealSlot, number]> {
  const n = Math.min(6, Math.max(2, p.mealsPerDay[weekdayIndex(date)] ?? 4));
  return SLOTS_BY_COUNT[n];
}

export function sessionsForDay(p: Profile, date: Date) {
  return sessionsOn(p, weekdayIndex(date));
}

/** Objetivo por comida: kcal por %, proteína a partes iguales, hidratos cargados alrededor del entreno. */
export function splitTargets(day: Macros, slots: Array<[MealSlot, number]>, sessions: TrainingTime[]): Macros[] {
  const n = slots.length;
  // proteína: igual, comidas pequeñas (≤10 %) máx. 20 g y el resto lo compensa
  const prot = slots.map(() => day.p / n);
  const small = slots.map(([, w]) => w <= 0.1);
  let excess = 0;
  prot.forEach((v, i) => {
    if (small[i] && v > 20) {
      excess += v - 20;
      prot[i] = 20;
    }
  });
  const bigCount = small.filter((s) => !s).length || 1;
  prot.forEach((_, i) => {
    if (!small[i]) prot[i] += excess / bigCount;
  });

  const carbW = slots.map(([, w]) => w);
  const fatW = slots.map(([, w]) => w);
  // Antes y después de cada sesión: más hidratos; la comida previa, menos grasa
  for (const time of sessions) {
    const h = TRAIN_HOUR[time];
    const pre = slots.map(([s]) => SLOT_HOUR[s]).reduce((best, hr, i) => (hr <= h - 0.5 && hr >= h - 4 ? i : best), -1);
    const post = slots.findIndex(([s]) => SLOT_HOUR[s] >= h + 0.5);
    const bump = TRAINING_DAY_CARB_BOOST / 2 / 1.5; // ~5 % de los hidratos del día a cada una
    const totalW = slots.reduce((a, [, w]) => a + w, 0);
    for (const i of [pre, post]) if (i >= 0) carbW[i] += bump * totalW;
    if (pre >= 0) {
      const moved = fatW[pre] * 0.4;
      fatW[pre] -= moved;
      const others = fatW.length - 1 || 1;
      fatW.forEach((_, i) => i !== pre && (fatW[i] += moved / others));
    }
  }
  const cw = carbW.reduce((a, b) => a + b, 0);
  const fw = fatW.reduce((a, b) => a + b, 0);
  return slots.map((_, i) => {
    const c = (day.c * carbW[i]) / cw;
    const f = (day.f * fatW[i]) / fw;
    return { kcal: prot[i] * 4 + c * 4 + f * 9, p: prot[i], c, f };
  });
}

const isMainSlot = (slot: MealSlot) => slot === 'comida' || slot === 'cena';

/** Papel de cada alimento en el cálculo de gramos: una proteína, un hidrato y una grasa ajustables. */
function assignRoles(foods: Food[]): Role[] {
  const roles: Role[] = foods.map(() => 'fixed');
  const first = (pred: (f: Food) => boolean) => foods.findIndex(pred);
  let ip = first((f) => f.role === 'proteina');
  if (ip < 0) ip = first((f) => f.role === 'lacteo');
  if (ip >= 0) roles[ip] = 'p';
  let ic = first((f, ) => f.role === 'carbohidrato');
  if (ic < 0) ic = foods.findIndex((f, i) => f.role === 'fruta' && roles[i] === 'fixed');
  if (ic >= 0 && roles[ic] === 'fixed') roles[ic] = 'c';
  const iF = foods.findIndex((f, i) => f.role === 'grasa' && roles[i] === 'fixed');
  if (iF >= 0) roles[iF] = 'f';
  return roles;
}

function holeCandidates(h: Hole, moment: Moment, ctx: Ctx, exclude: Set<string>): Food[] {
  return ctx.allowed.filter((f) => fitsHole(f, h, moment) && !exclude.has(f.id));
}

function tryTemplate(tpl: MealTemplate, slot: MealSlot, target: Macros, ctx: Ctx, includeOptional: boolean): Meal | null {
  const moment = SLOT_MOMENT[slot];
  const foods: Food[] = [];
  const holes: number[] = [];
  for (let hi = 0; hi < tpl.huecos.length; hi++) {
    const h = tpl.huecos[hi];
    if (!h.obligatorio && !includeOptional) continue;
    const lo = h.min ?? 1;
    const count = h.max ? lo + Math.floor(Math.random() * (h.max - lo + 1)) : 1;
    for (let k = 0; k < count; k++) {
      const isMainP = isMainSlot(slot) && (Array.isArray(h.rol) ? h.rol.includes('proteina') : h.rol === 'proteina');
      const food = pick(holeCandidates(h, moment, ctx, new Set(foods.map((f) => f.id))), ctx, isMainP);
      if (!food) {
        if (h.obligatorio && k < lo) return null;
        break;
      }
      foods.push(food);
      holes.push(hi);
    }
  }
  const roles = assignRoles(foods);
  const items: PlanItem[] = foods.map((f, i) => ({ foodId: f.id, grams: 0, role: roles[i], hole: holes[i] }));
  return { slot, templateId: tpl.id, items: solveQuantities(items, target, ctx.profile), target };
}

/** Error de una propuesta frente a su objetivo (kcal y proteína pesan más). */
function mealError(m: Meal): number {
  const t = sumItems(m.items);
  const k = Math.abs(t.kcal - m.target.kcal) / Math.max(1, m.target.kcal);
  const p = Math.abs(t.p - m.target.p) / Math.max(1, m.target.p);
  const c = Math.abs(t.c - m.target.c) / Math.max(1, m.target.c);
  return k + 0.5 * p + 0.3 * c;
}

/**
 * Rellena plantillas (spec v2). Prueba varias combinaciones posibles y se queda
 * con una de las que mejor encajan con el objetivo, con algo de azar para variar.
 */
export function buildMeal(slot: MealSlot, target: Macros, ctx: Ctx, forceTemplate?: string): Meal {
  const moment = SLOT_MOMENT[slot];
  let templates = TEMPLATES.filter((t) => t.momentos.includes(moment));
  if (forceTemplate) templates = templates.filter((t) => t.id === forceTemplate);
  const candidates: Meal[] = [];
  for (let attempt = 0; attempt < 16; attempt++) {
    const tpl = templates[Math.floor(Math.random() * templates.length)];
    if (!tpl) break;
    const m = tryTemplate(tpl, slot, target, ctx, attempt % 3 !== 2);
    if (m && m.items.length) candidates.push(m);
  }
  if (!candidates.length) return { slot, items: [], target };
  const scored = candidates.map((m) => ({ m, e: mealError(m) })).sort((a, b) => a.e - b.e);
  const good = scored.filter((x) => x.e <= scored[0].e + 0.06);
  const chosen = good[Math.floor(Math.random() * good.length)].m;
  for (const it of chosen.items) {
    if (it.role === 'p') ctx.weekly[it.foodId] = (ctx.weekly[it.foodId] ?? 0) + 1;
    if (it.role !== 'f') ctx.usedToday.add(it.foodId);
  }
  return chosen;
}

/**
 * Ajuste final del día: lo que falte o sobre de cada macro se reparte entre
 * los alimentos ajustables de todas las comidas (dentro de sus máximos), dando
 * más peso a comida y cena.
 */
function balanceDay(p: Profile, meals: Meal[], target: Macros): Meal[] {
  const out = meals.map((m) => ({ ...m, items: m.items.map((i) => ({ ...i })) }));
  for (let round = 0; round < 3; round++) {
    for (const role of ['p', 'c', 'f'] as const) {
      for (let pass = 0; pass < 4; pass++) {
        const total = sumItems(out.flatMap((m) => m.items));
        let diff = target[role] - total[role];
        if (Math.abs(diff) < target[role] * 0.03) break;
        const adjustable = out.flatMap((m) =>
          m.items
            .filter((i) => i.role === role)
            .filter((i) => {
              const f = FOOD_BY_ID[i.foodId];
              return diff > 0 ? i.grams < maxGrams(f, p) : i.grams > f.min;
            })
            .map((i) => ({ i, w: isMainSlot(m.slot) ? 2 : 1 })),
        );
        if (!adjustable.length) break;
        const wsum = adjustable.reduce((a, x) => a + x.w, 0);
        for (const { i, w } of adjustable) {
          const f = FOOD_BY_ID[i.foodId];
          const per = f[role] / 100;
          if (per <= 0) continue;
          const next = roundGrams(f, i.grams + (diff * w) / wsum / per, maxGrams(f, p));
          i.grams = next;
        }
        diff = target[role] - sumItems(out.flatMap((m) => m.items))[role];
      }
    }
  }
  // Si las grasas de alimentos fijos (salmón, quesos…) desvían las kcal, se corrige con hidratos y grasas ajustables.
  for (const role of ['c', 'f'] as const) {
    const diff = target.kcal - sumItems(out.flatMap((m) => m.items)).kcal;
    if (Math.abs(diff) < target.kcal * 0.05) break;
    const adjustable = out.flatMap((m) =>
      m.items
        .filter((i) => i.role === role)
        .filter((i) => {
          const f = FOOD_BY_ID[i.foodId];
          return diff > 0 ? i.grams < maxGrams(f, p) : i.grams > f.min;
        })
        .map((i) => ({ i, w: isMainSlot(m.slot) ? 2 : 1 })),
    );
    const wsum = adjustable.reduce((a, x) => a + x.w, 0);
    // solo se corrige lo que pasa del 4 %, para no desbalancear los macros
    const fix = diff - Math.sign(diff) * target.kcal * 0.04;
    for (const { i, w } of adjustable) {
      const f = FOOD_BY_ID[i.foodId];
      if (f.kcal <= 0) continue;
      i.grams = roundGrams(f, i.grams + (fix * w) / wsum / (f.kcal / 100), maxGrams(f, p));
    }
  }
  return out;
}

function makeCtx(p: Profile, weekly: Usage, usedToday = new Set<string>()): Ctx {
  const allowed = allowedFoods(p).filter((f) => p.proteinPowder || f.group !== 'suplementos');
  return { profile: p, allowed, weekly, usedToday };
}

export function generateDay(p: Profile, date: Date, weekly: Usage = {}): DayPlan {
  const sessions = sessionsForDay(p, date);
  const training = sessions.length > 0;
  const target = dayTargets(p, sessions.length);
  const slots = slotsForDay(p, date);
  const targets = splitTargets(target, slots, sessions);
  const ctx = makeCtx(p, weekly);
  const meals = balanceDay(p, slots.map(([s], i) => buildMeal(s, targets[i], ctx)), target);
  return { date: toISO(date), training, sessions: sessions.length, target, meals, edited: false, generatedAt: new Date().toISOString() };
}

/** Rehace una sola toma manteniendo su objetivo (la marca como editada). */
export function regenerateMeal(p: Profile, day: DayPlan, index: number): DayPlan {
  const used = new Set(day.meals.flatMap((m, i) => (i === index ? [] : m.items.map((x) => x.foodId))));
  const weekly: Usage = {};
  for (const it of day.meals[index].items) weekly[it.foodId] = 5; // evita repetir lo mismo
  const meals = day.meals.slice();
  meals[index] = buildMeal(day.meals[index].slot, day.meals[index].target, makeCtx(p, weekly, used));
  return { ...day, meals, edited: true };
}

/**
 * Spec: al abrir la app, revisar hoy…hoy+6 y generar solo los días sin plan.
 * Con `regenerateGenerated` se rehacen también los días en estado "generado"
 * (p. ej. tras cambiar el perfil); los "editados" nunca se tocan.
 */
export function ensureWeek(
  p: Profile,
  plans: Record<string, DayPlan>,
  opts: { regenerateGenerated?: boolean } = {},
): { plans: Record<string, DayPlan>; created: number } {
  const next: Record<string, DayPlan> = {};
  const today = new Date();
  const cutoff = toISO(addDays(today, -30));
  for (const [k, v] of Object.entries(plans)) if (k >= cutoff) next[k] = v;

  const keys = Array.from({ length: 7 }, (_, i) => toISO(addDays(today, i)));
  const toCreate = keys.filter((k) => !next[k] || (opts.regenerateGenerated && !next[k].edited));

  const weekly: Usage = {};
  for (const k of keys)
    if (next[k] && !toCreate.includes(k))
      for (const m of next[k].meals) for (const it of m.items) if (it.role === 'p') weekly[it.foodId] = (weekly[it.foodId] ?? 0) + 1;

  for (const k of toCreate) {
    const i = keys.indexOf(k);
    next[k] = generateDay(p, addDays(today, i), weekly);
  }
  return { plans: next, created: toCreate.length };
}

/** Días futuros que se rehacerían al cambiar el perfil. */
export function regenerableDays(plans: Record<string, DayPlan>): number {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => toISO(addDays(today, i))).filter((k) => plans[k] && !plans[k].edited).length;
}

/* ------------------------------------------------------------------ */
/* Edición                                                             */
/* ------------------------------------------------------------------ */

/** Spec: al cambiar un alimento, solo alternativas del mismo hueco de la plantilla. */
export function alternativesFor(p: Profile, meal: Meal, item: PlanItem): Food[] {
  const current = FOOD_BY_ID[item.foodId];
  const tpl = meal.templateId ? TEMPLATE_BY_ID[meal.templateId] : undefined;
  const hole = tpl && item.hole !== undefined ? tpl.huecos[item.hole] : undefined;
  const inMeal = new Set(meal.items.map((i) => i.foodId));
  return addableFoods(p).filter((f) => {
    if (f.id === current.id || inMeal.has(f.id)) return false;
    if (hole) return fitsHole(f, hole, SLOT_MOMENT[meal.slot]);
    return f.role === current.role;
  });
}

/** Spec: al cambiar un alimento se recalcula la cantidad para mantener los macros. */
export function swapItem(p: Profile, item: PlanItem, newFoodId: string): PlanItem {
  const oldF = FOOD_BY_ID[item.foodId];
  const newF = FOOD_BY_ID[newFoodId];
  const key = item.role === 'fixed' ? 'kcal' : item.role;
  const amount = (oldF[key] * item.grams) / 100;
  const per = newF[key] / 100;
  const grams = per > 0 ? roundGrams(newF, amount / per, maxGrams(newF, p)) : roundGrams(newF, newF.typical);
  return { ...item, foodId: newFoodId, grams };
}

export function addableFoods(p: Profile): Food[] {
  return allowedFoods(p).filter((f) => p.proteinPowder || f.group !== 'suplementos');
}

export { FOODS };
