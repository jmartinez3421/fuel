import { FOOD_BY_ID, FOODS } from '../data/foods';
import raw from '../data/alimentos.json';
import { PLATOS, type Hole, type MealTemplate } from '../data/platos';
import type { DayPlan, Food, Macros, Meal, MealRating, MealSlot, Moment, PlanItem, Profile, Role } from '../types';
import { allowedFoods, maxGrams } from './foodFilter';
import {
  BATCH_MAX_DAYS,
  BIG_MEAL,
  COOKING_OIL,
  FAVORITE_MEAL,
  LACTOSE_MAX_PER_MEAL,
  LEFTOVER_WEIGHT,
  PERISHABLE_DAYS,
  SLOTS_BY_COUNT,
  TRAINING_DAY_CARB_BOOST,
} from './nutritionConfig';
import { dayTargets, ZERO } from './nutrition';
import { sessionsOn } from './training';
import type { TrainingTime } from '../types';
import { lactoseGrade } from './tolerance';
import { addDays, fromISO, toISO, weekdayIndex } from './dates';
import { cheapWeight, mealCostPenalty, reuseWeight } from './cost';

/* ------------------------------------------------------------------ */
/* Platos (combinaciones cocinables, ver data/platos.ts)               */
/* ------------------------------------------------------------------ */

export type { Hole, MealTemplate };

/** Platos que usa el generador. */
export const TEMPLATES: MealTemplate[] = PLATOS;
/** Las plantillas antiguas siguen aquí para mostrar el nombre de planes ya guardados. */
const LEGACY_TEMPLATES = (raw as unknown as { plantillas: MealTemplate[] }).plantillas;
export const TEMPLATE_BY_ID: Record<string, MealTemplate> = Object.fromEntries(
  [...LEGACY_TEMPLATES, ...PLATOS].map((t) => [t.id, t]),
);

export const SLOT_MOMENT: Record<MealSlot, Moment> = {
  desayuno: 'desayuno',
  media_manana: 'snack',
  comida: 'comida',
  merienda: 'snack',
  cena: 'cena',
  recena: 'snack',
};

const ALL_SLOTS: MealSlot[] = ['desayuno', 'media_manana', 'comida', 'merienda', 'cena', 'recena'];

/** ¿Encaja este alimento en el hueco? solo_ids manda; si no, rol + grupo + momento. */
export function fitsHole(f: Food, h: Hole, moment: Moment): boolean {
  if (h.solo_ids) return h.solo_ids.includes(f.id);
  const roles = h.rol === undefined ? [f.role] : Array.isArray(h.rol) ? h.rol : [h.rol];
  if (!roles.includes(f.role)) return false;
  if (h.grupos && !h.grupos.includes(f.group)) return false;
  return f.moments.includes(moment);
}

/* ------------------------------------------------------------------ */
/* Selección con variedad y favoritos                                  */
/* ------------------------------------------------------------------ */

export type Usage = Record<string, number>;

/**
 * Envases abiertos de alimentos que caducan pronto: gramos que quedan y último
 * día (nº de día) en que se pueden comer. Se comparte entre los días de la semana.
 */
export type Pantry = Map<string, { left: number; until: number }>;

/** Días anteriores a hoy que se miran para saber qué envases siguen abiertos. */
const PANTRY_LOOKBACK = 6;

const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

/** ¿Queda en la nevera un envase abierto de este alimento que hay que gastar? */
function hasLeftover(ctx: { pantry: Pantry }, f: Food): boolean {
  const o = ctx.pantry.get(f.id);
  return !!o && o.left >= f.min;
}

/** Apunta lo que se come de un alimento perecedero: gasta lo abierto y, si no llega, abre envases nuevos. */
export function consume(pantry: Pantry, foodId: string, grams: number, day: number): void {
  const f = FOOD_BY_ID[foodId];
  const shelf = PERISHABLE_DAYS[foodId];
  const packG = f?.shop?.packG;
  if (!shelf || !packG || grams <= 0) return;
  const open = pantry.get(foodId);
  let left = (open?.left ?? 0) - grams;
  let until = open?.until ?? day;
  while (left < 0) {
    left += packG;
    until = day + shelf - 1;
  }
  if (left < f.min) pantry.delete(foodId);
  else pantry.set(foodId, { left, until });
}

/** Al empezar un día se tira lo que ya ha caducado. */
export function expirePantry(pantry: Pantry, day: number): void {
  for (const [id, o] of pantry) if (o.until < day) pantry.delete(id);
}
/** Dieta básica: hidrato base fijo para cada toma (id del alimento). */
export type CarbBase = Partial<Record<MealSlot, string>>;

interface Ctx {
  profile: Profile;
  allowed: Food[];
  /** usos de proteína principal en la semana */
  weekly: Usage;
  usedToday: Set<string>;
  base?: CarbBase;
  /** alimentos que ya salen en la semana (para aprovechar envases con presupuesto) */
  basket: Set<string>;
  /** envases abiertos que caducan pronto */
  pantry: Pantry;
  /** nº del día que se está generando */
  day: number;
}

function weightedPick<T>(list: T[], weight: (x: T) => number): T | undefined {
  if (!list.length) return undefined;
  const weights = list.map(weight);
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r <= 0) return list[i];
  }
  return list[list.length - 1];
}

function pick(list: Food[], ctx: Ctx, mainProtein: boolean): Food | undefined {
  let pool = list;
  // spec: misma proteína principal máx. 1 vez/día y 3 veces/semana (si hay alternativas)
  if (mainProtein) {
    const filtered = pool.filter((f) => !ctx.usedToday.has(f.id) && (ctx.weekly[f.id] ?? 0) < 3);
    if (filtered.length) pool = filtered;
  } else {
    // lo que queda de un envase abierto se puede repetir en el día
    const filtered = pool.filter((f) => !ctx.usedToday.has(f.id) || hasLeftover(ctx, f));
    if (filtered.length) pool = filtered;
  }
  return weightedPick(pool, (f) => {
    let w = 1 / (1 + (ctx.weekly[f.id] ?? 0));
    if (ctx.profile.foodPrefs[f.id] === 'favorito') w *= 3;
    // con presupuesto, los alimentos que dan su macro más barato salen más, y lo
    // que ya está en la compra de la semana se aprovecha antes de abrir otro envase
    if (!mainProtein && ctx.basket.has(f.id)) w *= reuseWeight(ctx.profile);
    // un envase abierto que caduca pronto (lechuga, espinacas, pan…) se gasta antes
    if (hasLeftover(ctx, f)) w *= LEFTOVER_WEIGHT;
    return w * cheapWeight(f, ctx.profile);
  });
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

const isOil = (id: string) => id === COOKING_OIL.id;
/** Mínimo que no se quita nunca: el aceite de cocinar. */
const floorOf = (f: Food) => (isOil(f.id) ? COOKING_OIL.minG : 0);

type Key = 'p' | 'c' | 'f' | 'kcal';

/**
 * Comidas muy grandes (pocas tomas al día con muchas kcal): las raciones
 * realistas crecen un poco, hasta un 30 %, pero nunca el aceite ni el arroz o la pasta.
 */
export function portionScale(mealKcal: number): number {
  return Math.min(BIG_MEAL.maxScale, Math.max(1, mealKcal / BIG_MEAL.kcal));
}

/** Tope de un alimento en una comida (el realista, o el propio del plato si es menor). */
function capOf(it: PlanItem, p: Profile, scale = 1): number {
  const f = FOOD_BY_ID[it.foodId];
  const scalable = !isOil(f.id) && !BIG_MEAL.fixedGroups.includes(f.group);
  return Math.min(maxGrams(f, p, scalable ? scale : 1), it.maxG ?? Infinity);
}

/** Tope en gramos que impone un hueco con `escala` (unidades enteras si las hay). */
function holeCap(f: Food, h: Hole | undefined): number | undefined {
  if (!h?.escala) return undefined;
  const g = f.typical * h.escala;
  return f.unit ? Math.max(f.unit.g, Math.floor(g / f.unit.g) * f.unit.g) : Math.max(f.min, Math.round(g / 5) * 5);
}

/**
 * Reparte `need` (gramos de un macro, o kcal) entre varios alimentos en
 * proporción a su ración típica y sin pasar de su tope realista. Así, si hay
 * arroz y pan, sube un poco cada uno en lugar de disparar el arroz.
 */
function waterFill(group: PlanItem[], need: number, key: Key, p: Profile, scale = 1): void {
  const per = (it: PlanItem) => FOOD_BY_ID[it.foodId][key] / 100;
  const usable = group.filter((it) => per(it) > 0);
  const settled = new Map<PlanItem, number>();
  let settledAmount = 0;
  for (let guard = 0; guard <= usable.length; guard++) {
    const active = usable.filter((it) => !settled.has(it));
    if (!active.length) break;
    const denom = active.reduce((a, it) => a + FOOD_BY_ID[it.foodId].typical * per(it), 0);
    const s = Math.max(0, (need - settledAmount) / denom);
    let clipped = false;
    for (const it of active) {
      const f = FOOD_BY_ID[it.foodId];
      const g = s * f.typical;
      const cap = capOf(it, p, scale);
      const lo = floorOf(f);
      if (g > cap || g < lo) {
        const v = g > cap ? cap : lo;
        settled.set(it, v);
        settledAmount += v * per(it);
        clipped = true;
      }
    }
    if (!clipped || guard === usable.length) {
      for (const it of active) if (!settled.has(it)) it.grams = s * FOOD_BY_ID[it.foodId].typical;
      break;
    }
  }
  for (const [it, v] of settled) it.grams = v;
}

/**
 * Ajusta gramos: proteínas → P, hidratos → H, grasas → G (si hay varios del
 * mismo papel, se reparten); lo fijo queda en su ración típica. Nada pasa de su
 * ración máxima realista.
 */
export function solveQuantities(items: PlanItem[], target: Macros, p: Profile): PlanItem[] {
  const out = items.map((i) => ({ ...i }));
  const food = (it: PlanItem) => FOOD_BY_ID[it.foodId];
  const scale = portionScale(target.kcal);
  for (const it of out) {
    if (it.role === 'fixed' && it.grams === 0) it.grams = roundGrams(food(it), food(it).unit?.g ?? food(it).typical, capOf(it, p));
  }
  for (let iter = 0; iter < 10; iter++) {
    for (const role of ['p', 'c', 'f'] as const) {
      const group = out.filter((x) => x.role === role);
      if (!group.length) continue;
      const others = sumItems(out.filter((x) => x.role !== role));
      waterFill(group, target[role] - others[role], role, p, scale);
    }
  }
  // Si los topes o lo fijo dejan la comida corta o larga de kcal: primero hidratos
  // (o grasa si sobra) y nunca se quita proteína.
  const diff0 = target.kcal - sumItems(out).kcal;
  const order: Role[] = diff0 > 0 ? ['c', 'f', 'p'] : ['f', 'c'];
  for (const role of order) {
    const diff = target.kcal - sumItems(out).kcal;
    if (Math.abs(diff) < target.kcal * 0.03) break;
    const group = out.filter((x) => x.role === role);
    if (!group.length) continue;
    waterFill(group, sumItems(group).kcal + diff, 'kcal', p, scale);
  }

  const tiny = (it: PlanItem) => it.grams < food(it).min * 0.6;
  let res = out
    .filter((it) => {
      if (it.role === 'fixed' || isOil(it.foodId) || !tiny(it)) return true;
      // una grasa que ya no hace falta, o un segundo alimento del mismo papel casi a cero, sobra
      if (it.role === 'f') return false;
      return !out.some((o) => o !== it && o.role === it.role && !tiny(o));
    })
    .map((it) => ({ ...it, grams: roundGrams(food(it), it.grams, capOf(it, p, scale)) }));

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

/** Papel de cada alimento en el cálculo de gramos. */
function assignRoles(foods: Food[]): Role[] {
  const hasProt = foods.some((f) => f.role === 'proteina');
  const hasCarb = foods.some((f) => f.role === 'carbohidrato');
  return foods.map((f) => {
    switch (f.role) {
      case 'proteina':
        return 'p';
      case 'lacteo':
        return hasProt ? 'fixed' : 'p';
      case 'carbohidrato':
        return 'c';
      case 'fruta':
        return hasCarb ? 'fixed' : 'c';
      case 'grasa':
        return 'f';
      default:
        return 'fixed';
    }
  });
}

function holeCandidates(h: Hole, moment: Moment, ctx: Ctx, exclude: Set<string>): Food[] {
  return ctx.allowed.filter((f) => fitsHole(f, h, moment) && !exclude.has(f.id));
}

function buildItems(foods: Food[], holes: number[], tpl?: MealTemplate): PlanItem[] {
  const roles = assignRoles(foods);
  return foods.map((f, i) => {
    const h = tpl?.huecos[holes[i]];
    const it: PlanItem = { foodId: f.id, grams: 0, role: roles[i], hole: holes[i] };
    if (h?.extra) it.extra = true;
    const cap = holeCap(f, h);
    if (cap !== undefined) it.maxG = cap;
    return it;
  });
}

/** ¿Le falta a la comida energía o proteína para su objetivo? */
function shortOf(items: PlanItem[], target: Macros): { kcal: boolean; p: boolean } {
  const t = sumItems(items);
  return { kcal: t.kcal < target.kcal * 0.95, p: t.p < target.p * 0.88 };
}

const isProteinFood = (f: Food) => f.role === 'proteina' || f.role === 'lacteo';

/** Índice del hueco donde va el hidrato base de la dieta básica (-1 si el plato no lo admite). */
function baseHoleIndex(tpl: MealTemplate, baseId: string | undefined, moment: Moment): number {
  if (!baseId || !FOOD_BY_ID[baseId]) return -1;
  return tpl.huecos.findIndex((h) => !h.extra && fitsHole(FOOD_BY_ID[baseId], h, moment));
}

function tryTemplate(tpl: MealTemplate, slot: MealSlot, target: Macros, ctx: Ctx, includeOptional: boolean): Meal | null {
  const moment = SLOT_MOMENT[slot];
  const baseId = ctx.base?.[slot];
  const baseHole = ctx.allowed.some((f) => f.id === baseId) ? baseHoleIndex(tpl, baseId, moment) : -1;
  const foods: Food[] = [];
  const holes: number[] = [];
  for (let hi = 0; hi < tpl.huecos.length; hi++) {
    const h = tpl.huecos[hi];
    if (h.extra) continue;
    if (!h.obligatorio && !includeOptional && hi !== baseHole) continue;
    const lo = h.min ?? 1;
    const count = h.max ? lo + Math.floor(Math.random() * (h.max - lo + 1)) : 1;
    for (let k = 0; k < count; k++) {
      const isMainP = isMainSlot(slot) && k === 0 && foods.every((f) => f.role !== 'proteina');
      const food =
        hi === baseHole && k === 0
          ? FOOD_BY_ID[baseId!]
          : pick(holeCandidates(h, moment, ctx, new Set(foods.map((f) => f.id))), ctx, isMainP);
      if (!food) {
        if (h.obligatorio && k < lo) return null;
        break;
      }
      foods.push(food);
      holes.push(hi);
    }
  }
  const items = solveQuantities(buildItems(foods, holes, tpl), target, ctx.profile);
  return { slot, templateId: tpl.id, items: withExtras(tpl, slot, foods, holes, items, target, ctx), target };
}

/** Si con raciones normales no llega, se añade un acompañamiento del plato en vez de inflar gramos. */
function withExtras(
  tpl: MealTemplate,
  slot: MealSlot,
  foods: Food[],
  holes: number[],
  start: PlanItem[],
  target: Macros,
  ctx: Ctx,
): PlanItem[] {
  const moment = SLOT_MOMENT[slot];
  let items = start;
  for (let hi = 0; hi < tpl.huecos.length; hi++) {
    const h = tpl.huecos[hi];
    if (!h.extra) continue;
    const short = shortOf(items, target);
    if (!short.kcal && !short.p) break;
    if (foods.some((f) => fitsHole(f, h, moment))) continue;
    const cands = holeCandidates(h, moment, ctx, new Set(foods.map((f) => f.id))).filter((f) =>
      isProteinFood(f) ? short.p : short.kcal,
    );
    const food = pick(cands, ctx, false);
    if (!food) continue;
    foods.push(food);
    holes.push(hi);
    items = solveQuantities(buildItems(foods, holes, tpl), target, ctx.profile);
  }
  return items;
}

/* ------------------------------------------------------------------ */
/* Comidas valoradas                                                   */
/* ------------------------------------------------------------------ */

/**
 * Clave de una comida para valorarla: el plato y sus proteínas e hidratos
 * principales. Las verduras, grasas y acompañamientos pueden variar.
 */
export function mealKey(meal: Pick<Meal, 'templateId' | 'items'>): string {
  const core = meal.items.filter((it) => !it.extra && (it.role === 'p' || it.role === 'c')).map((it) => it.foodId);
  const ids = core.length ? core : meal.items.filter((it) => !it.extra).map((it) => it.foodId);
  return `${meal.templateId ?? 'propia'}:${[...new Set(ids)].sort().join('+')}`;
}

export function ratingOf(p: Profile, meal: Meal): MealRating | undefined {
  return meal.items.length ? p.mealRatings?.[mealKey(meal)] : undefined;
}

/** Guarda (o quita, con `null`) la valoración de una comida. */
export function rateMeal(p: Profile, meal: Meal, rating: MealRating['rating'] | null, label: string): Profile {
  const key = mealKey(meal);
  const mealRatings = { ...(p.mealRatings ?? {}) };
  if (rating === null) delete mealRatings[key];
  else {
    const main = meal.items.filter((it) => !it.extra);
    mealRatings[key] = {
      rating,
      slot: meal.slot,
      templateId: meal.templateId,
      foods: main.map((it) => it.foodId),
      holes: main.map((it) => it.hole),
      label,
      at: new Date().toISOString(),
    };
  }
  return { ...p, mealRatings };
}

const favUsageKey = (key: string) => `fav:${key}`;

/** Rehace una comida favorita con los gramos que pide este objetivo. */
function buildFavorite(r: MealRating, slot: MealSlot, target: Macros, ctx: Ctx, forceTemplate?: string): Meal | null {
  if (SLOT_MOMENT[r.slot] !== SLOT_MOMENT[slot]) return null;
  if (forceTemplate && r.templateId !== forceTemplate) return null;
  const allowed = new Set(ctx.allowed.map((f) => f.id));
  if (!r.foods.length || !r.foods.every((id) => allowed.has(id))) return null;
  const tpl = r.templateId ? TEMPLATE_BY_ID[r.templateId] : undefined;
  if (r.templateId && (!tpl || !TEMPLATES.includes(tpl))) return null;
  const foods = r.foods.map((id) => FOOD_BY_ID[id]);
  // misma proteína principal máx. 1 vez al día y 3 a la semana
  if (isMainSlot(slot)) {
    const prot = foods.find((f) => f.role === 'proteina');
    if (prot && (ctx.usedToday.has(prot.id) || (ctx.weekly[prot.id] ?? 0) >= 3)) return null;
  }
  // en dieta básica, solo si lleva el hidrato base de esa toma
  const baseId = ctx.base?.[slot];
  if (baseId && allowed.has(baseId) && !r.foods.includes(baseId)) return null;
  const holes = r.holes.map((h) => h ?? -1);
  const start = solveQuantities(buildItems(foods, holes, tpl), target, ctx.profile);
  const items = tpl ? withExtras(tpl, slot, foods, holes, start, target, ctx) : start;
  return items.length ? { slot, templateId: r.templateId, items, target } : null;
}

/**
 * Error de una propuesta frente a su objetivo (kcal y proteína pesan más; los
 * platos enormes penalizan). Con presupuesto, el precio desempata entre los
 * platos que encajan: nunca pesa tanto como para romper los macros.
 */
function mealError(m: Meal, p: Profile): number {
  const t = sumItems(m.items);
  const k = Math.abs(t.kcal - m.target.kcal) / Math.max(1, m.target.kcal);
  const pe = Math.abs(t.p - m.target.p) / Math.max(1, m.target.p);
  const c = Math.abs(t.c - m.target.c) / Math.max(1, m.target.c);
  const f = Math.abs(t.f - m.target.f) / Math.max(1, m.target.f);
  const volume = m.items.filter((i) => FOOD_BY_ID[i.foodId].role !== 'verdura').reduce((a, i) => a + i.grams, 0);
  return k + 0.5 * pe + 0.3 * c + 0.15 * f + 0.01 * (volume / 100) + 0.02 * m.items.length + mealCostPenalty(m.items, t.kcal, p);
}

/** Platos posibles para una toma; en dieta básica, solo los que admiten su hidrato base. */
function templatesFor(slot: MealSlot, ctx: Ctx, forceTemplate?: string): MealTemplate[] {
  const moment = SLOT_MOMENT[slot];
  let templates = TEMPLATES.filter((t) => t.momentos.includes(moment));
  if (forceTemplate) templates = templates.filter((t) => t.id === forceTemplate);
  const baseId = ctx.base?.[slot];
  if (baseId && ctx.allowed.some((f) => f.id === baseId)) {
    const withBase = templates.filter((t) => baseHoleIndex(t, baseId, moment) >= 0);
    if (withBase.length) templates = withBase;
  }
  return templates;
}

/**
 * Rellena platos. Prueba varias combinaciones posibles y se queda con una de
 * las que mejor encajan con el objetivo, con algo de azar para variar.
 */
export function buildMeal(slot: MealSlot, target: Macros, ctx: Ctx, forceTemplate?: string): Meal {
  const templates = templatesFor(slot, ctx, forceTemplate);
  const candidates: Meal[] = [];
  for (let attempt = 0; attempt < 24; attempt++) {
    const tpl = templates[Math.floor(Math.random() * templates.length)];
    if (!tpl) break;
    const m = tryTemplate(tpl, slot, target, ctx, attempt % 3 !== 2);
    if (m && m.items.length) candidates.push(m);
  }
  if (!candidates.length) {
    // último recurso: todos los platos de ese momento con sus huecos opcionales
    for (const tpl of TEMPLATES.filter((t) => t.momentos.includes(SLOT_MOMENT[slot]))) {
      const m = tryTemplate(tpl, slot, target, { ...ctx, base: undefined }, true);
      if (m && m.items.length) candidates.push(m);
    }
  }
  // las comidas que no gustan no se proponen (si queda alguna otra)
  const ratings = ctx.profile.mealRatings ?? {};
  const liked = candidates.filter((m) => ratings[mealKey(m)]?.rating !== 'no_gusta');
  const pool = liked.length ? liked : candidates;
  if (!pool.length) return { slot, items: [], target };
  const scored = pool.map((m) => ({ m, e: mealError(m, ctx.profile) })).sort((a, b) => a.e - b.e);
  const good = scored.filter((x) => x.e <= scored[0].e + 0.06);
  let chosen = good[Math.floor(Math.random() * good.length)].m;

  // las favoritas vuelven a salir, sin pasar de 2 veces por semana ni romper los macros
  const favs = Object.entries(ratings)
    .filter(([key, r]) => r.rating === 'favorita' && (ctx.weekly[favUsageKey(key)] ?? 0) < FAVORITE_MEAL.maxPerWeek)
    .map(([, r]) => buildFavorite(r, slot, target, ctx, forceTemplate))
    .filter((m): m is Meal => !!m)
    .map((m) => ({ m, e: mealError(m, ctx.profile) }))
    .filter((x) => x.e <= scored[0].e + FAVORITE_MEAL.maxExtraError);
  if (favs.length && Math.random() < FAVORITE_MEAL.chance) {
    chosen = favs[Math.floor(Math.random() * favs.length)].m;
  }
  countMeal(chosen, ctx);
  return chosen;
}

/** Apunta lo que usa una comida (variedad de la semana, favoritas, compra). */
function countMeal(chosen: Meal, ctx: Ctx): void {
  if (ctx.profile.mealRatings?.[mealKey(chosen)]?.rating === 'favorita') {
    const k = favUsageKey(mealKey(chosen));
    ctx.weekly[k] = (ctx.weekly[k] ?? 0) + 1;
  }
  for (const it of chosen.items) {
    if (it.role === 'p') ctx.weekly[it.foodId] = (ctx.weekly[it.foodId] ?? 0) + 1;
    if (it.role !== 'f') ctx.usedToday.add(it.foodId);
    ctx.basket.add(it.foodId);
  }
}

/**
 * Ajuste final del día: lo que falte o sobre de cada macro se reparte entre
 * los alimentos ajustables de todas las comidas (dentro de sus topes
 * realistas), dando más peso a comida y cena.
 */
function balanceDay(p: Profile, meals: Meal[], target: Macros): Meal[] {
  const out = meals.map((m) => ({ ...m, items: m.items.map((i) => ({ ...i })) }));
  // Lo que falta se reparte según el margen que le queda a cada alimento hasta su
  // tope; lo que sobra, en proporción a lo que aporta cada uno. Así ninguna
  // comida se vacía ni se dispara.
  const scaleOf = new Map<PlanItem, number>();
  for (const m of out) for (const i of m.items) scaleOf.set(i, portionScale(m.target.kcal));
  const cap = (i: PlanItem) => capOf(i, p, scaleOf.get(i));
  const adjust = (key: Key, roles: Role[], amount: number) => {
    const list = out.filter((m) => !isCooked(m)).flatMap((m) => m.items.filter((i) => roles.includes(i.role)));
    const per = (i: PlanItem) => FOOD_BY_ID[i.foodId][key] / 100;
    const room = (i: PlanItem) => {
      const f = FOOD_BY_ID[i.foodId];
      const g = amount > 0 ? cap(i) - i.grams : i.grams - Math.max(f.min, floorOf(f));
      return Math.max(0, g) * per(i);
    };
    const total = list.reduce((a, i) => a + room(i), 0);
    if (total <= 0) return;
    const share = Math.min(1, Math.abs(amount) / total);
    for (const i of list) {
      const r = room(i);
      if (r <= 0) continue;
      const f = FOOD_BY_ID[i.foodId];
      i.grams = roundGrams(f, i.grams + (Math.sign(amount) * r * share) / per(i), cap(i));
    }
  };
  for (let round = 0; round < 3; round++) {
    for (const role of ['p', 'c', 'f'] as const) {
      const diff = target[role] - sumItems(out.flatMap((m) => m.items))[role];
      if (Math.abs(diff) >= target[role] * 0.03) adjust(role, [role], diff);
    }
  }
  // Si las grasas de alimentos fijos (salmón, quesos…) desvían las kcal, se corrige
  // con hidratos y grasas; solo lo que pasa del 4 %, para no desbalancear los macros.
  const diff = target.kcal - sumItems(out.flatMap((m) => m.items)).kcal;
  if (Math.abs(diff) >= target.kcal * 0.05) adjust('kcal', ['c', 'f'], diff - Math.sign(diff) * target.kcal * 0.04);
  return out;
}

/** Elige con más peso los alimentos que más energía dan en su ración (sin olvidar variedad ni favoritos). */
function pickDense(list: Food[], ctx: Ctx): Food | undefined {
  const pool = list.filter((f) => !ctx.usedToday.has(f.id));
  return weightedPick(pool.length ? pool : list, (f) => {
    let w = (f.kcal * f.typical) / 100 / (1 + (ctx.weekly[f.id] ?? 0));
    if (ctx.profile.foodPrefs[f.id] === 'favorito') w *= 3;
    return w * w * cheapWeight(f, ctx.profile) * (hasLeftover(ctx, f) ? LEFTOVER_WEIGHT : 1);
  });
}

/**
 * Si con los topes realistas el día se queda corto, se añade un acompañamiento
 * del propio plato (pan, fruta de postre, un yogur…) a la toma que más lejos
 * esté de su objetivo, y se vuelve a ajustar.
 */
function topUpDay(p: Profile, meals: Meal[], target: Macros, ctx: Ctx): Meal[] {
  let out = meals;
  for (let guard = 0; guard < 8; guard++) {
    const total = sumItems(out.flatMap((m) => m.items));
    const shortKcal = total.kcal < target.kcal * 0.97;
    const shortP = total.p < target.p * 0.92;
    if (!shortKcal && !shortP) break;
    const order = out
      .map((m, i) => ({ i, gap: m.target.kcal - sumItems(m.items).kcal }))
      .sort((a, b) => b.gap - a.gap);
    let added = false;
    for (const { i } of order) {
      const m = out[i];
      if (isCooked(m)) continue;
      const tpl = m.templateId ? TEMPLATE_BY_ID[m.templateId] : undefined;
      if (!tpl || !TEMPLATES.includes(tpl)) continue;
      const moment = SLOT_MOMENT[m.slot];
      const present = m.items.map((it) => FOOD_BY_ID[it.foodId]);
      const hi = tpl.huecos.findIndex(
        (h) =>
          h.extra &&
          !present.some((f) => fitsHole(f, h, moment)) &&
          holeCandidates(h, moment, ctx, new Set()).some((f) => (isProteinFood(f) ? shortP : shortKcal)),
      );
      if (hi < 0) continue;
      const cands = holeCandidates(tpl.huecos[hi], moment, ctx, new Set(m.items.map((it) => it.foodId))).filter((f) =>
        isProteinFood(f) ? shortP : shortKcal,
      );
      // si falta energía, se prefieren los alimentos más calóricos antes que inflar gramos
      const food = shortKcal && !shortP ? pickDense(cands, ctx) : pick(cands, ctx, false);
      if (!food) continue;
      const foods = [...present, food];
      const holes = [...m.items.map((it) => it.hole ?? -1), hi];
      const items = solveQuantities(buildItems(foods, holes, tpl), m.target, p);
      out = out.map((x, j) => (j === i ? { ...m, items } : x));
      added = true;
      break;
    }
    if (!added) break;
    out = balanceDay(p, out, target);
  }
  return out;
}

function makeCtx(
  p: Profile,
  weekly: Usage,
  usedToday = new Set<string>(),
  base?: CarbBase,
  basket = new Set<string>(),
  pantry: Pantry = new Map(),
  day = 0,
): Ctx {
  const allowed = allowedFoods(p).filter((f) => p.proteinPowder || f.group !== 'suplementos');
  return { profile: p, allowed, weekly, usedToday, base, basket, pantry, day };
}

/* ------------------------------------------------------------------ */
/* Dieta básica                                                        */
/* ------------------------------------------------------------------ */

/** Hidrato principal de una comida (el primero con papel de hidrato). */
export function mainCarb(meal: Meal): string | undefined {
  return meal.items.find((it) => it.role === 'c' && FOOD_BY_ID[it.foodId]?.role === 'carbohidrato')?.foodId;
}

const BASE_STAPLES: Record<Moment, string[]> = {
  desayuno: ['avena', 'pan_trigo', 'pan_masa_madre_espelta'],
  comida: ['arroz_blanco', 'arroz_basmati', 'pasta_trigo', 'patata', 'pasta_sin_gluten', 'arroz_integral', 'boniato'],
  cena: ['patata', 'arroz_blanco', 'arroz_basmati', 'boniato', 'pasta_trigo', 'pasta_sin_gluten', 'arroz_integral'],
  snack: ['pan_trigo', 'pan_masa_madre_espelta', 'avena', 'tortitas_maiz', 'tortitas_arroz'],
};

/**
 * Dieta básica: cada toma lleva siempre el mismo hidrato (p. ej. avena en el
 * desayuno, arroz en la comida, patata en la cena) y lo que varía son las
 * proteínas y las grasas. Se respeta lo que ya hay en los días que se conservan.
 */
export function chooseCarbBase(p: Profile, keep: DayPlan[] = []): CarbBase {
  const ctx = makeCtx(p, {});
  const allowedIds = new Set(ctx.allowed.map((f) => f.id));
  const out: CarbBase = {};
  const taken = new Set<string>();
  for (const slot of ALL_SLOTS) {
    const counts: Record<string, number> = {};
    for (const d of keep)
      for (const m of d.meals)
        if (m.slot === slot) {
          const c = mainCarb(m);
          if (c && allowedIds.has(c)) counts[c] = (counts[c] ?? 0) + 1;
        }
    const known = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (known) {
      out[slot] = known;
      taken.add(known);
      continue;
    }
    const moment = SLOT_MOMENT[slot];
    const cands = ctx.allowed.filter(
      (f) =>
        f.role === 'carbohidrato' &&
        TEMPLATES.some((t) => t.momentos.includes(moment) && t.huecos.some((h) => !h.extra && h.obligatorio && fitsHole(f, h, moment))),
    );
    // se prefieren los hidratos de toda la vida para esa toma (avena o pan en el desayuno, arroz o pasta en la comida…)
    const staples = BASE_STAPLES[moment];
    const preferred = cands.filter((f) => staples.includes(f.id) && !taken.has(f.id));
    const fresh = cands.filter((f) => !taken.has(f.id));
    const pool = preferred.length ? preferred : fresh.length ? fresh : cands;
    const chosen = weightedPick(pool, (f) => {
      const i = staples.indexOf(f.id);
      return (i >= 0 ? staples.length - i : 1) * (p.foodPrefs[f.id] === 'favorito' ? 3 : 1) * cheapWeight(f, p);
    });
    if (chosen) {
      out[slot] = chosen.id;
      taken.add(chosen.id);
    }
  }
  return out;
}

/** Suma kcal a un objetivo de comida en hidratos y grasa, en la proporción que ya tiene. */
function withExtraKcal(t: Macros, kcal: number): Macros {
  const cK = t.c * 4;
  const fK = t.f * 9;
  const share = cK + fK > 0 ? cK / (cK + fK) : 0.7;
  return { kcal: t.kcal + kcal, p: t.p, c: t.c + (kcal * share) / 4, f: t.f + (kcal * (1 - share)) / 9 };
}

/* ------------------------------------------------------------------ */
/* Cocinar por tandas (tuppers)                                        */
/* ------------------------------------------------------------------ */

/** Tupper ya cocinado otro día: sus gramos no se tocan, el resto del día se ajusta a él. */
export const isCooked = (m: Meal) => !!m.batch && m.batch.n > 1;

export const batchDaysOf = (p: Profile) => Math.min(BATCH_MAX_DAYS, Math.max(1, Math.round(p.batchDays ?? 1)));

/**
 * Tandas fijas en el calendario (p. ej. de 2 en 2 días), para que no se muevan
 * al rehacer la semana. Devuelve en qué día de su tanda cae una fecha (0 = el
 * día que se cocina) y cuántos días tiene la tanda.
 */
export function batchPosition(p: Profile, date: Date): { pos: number; size: number } {
  const size = batchDaysOf(p);
  return { pos: ((dayNumber(date) % size) + size) % size, size };
}

/**
 * Tuppers que vienen del día anterior: comida y cena que se cocinaron ayer (o
 * antes) para más días. Si ayer no hay plan o la tanda ya terminó, no hay.
 */
export function batchSources(p: Profile, date: Date, prev?: DayPlan): Partial<Record<MealSlot, Meal>> {
  const out: Partial<Record<MealSlot, Meal>> = {};
  if (batchDaysOf(p) < 2 || !prev) return out;
  if (batchPosition(p, date).pos === 0) return out;
  for (const m of prev.meals)
    if (isMainSlot(m.slot) && m.batch && m.batch.n < m.batch.of && m.items.length) out[m.slot] = m;
  return out;
}

/**
 * Construye las tomas en orden. Si una no llega a su objetivo con raciones
 * realistas (p. ej. un desayuno con la avena ya en su tope), lo que le falta
 * pasa a las tomas siguientes, repartido según su peso en el día.
 */
function buildMealsWithCarry(
  slots: Array<[MealSlot, number]>,
  targets: Macros[],
  ctx: Ctx,
  batch: { from: Partial<Record<MealSlot, Meal>>; cookedOn: string; daysLeft: number },
): Meal[] {
  const meals: Meal[] = [];
  let carry = 0;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i][0];
    const restW = slots.slice(i).reduce((a, [, w]) => a + w, 0) || 1;
    const add = carry > 0 ? (carry * slots[i][1]) / restW : 0;
    const t = add > 0 ? withExtraKcal(targets[i], add) : targets[i];
    const src = batch.from[slot];
    let m: Meal;
    if (src?.batch) {
      // el tupper de la tanda: mismos alimentos y gramos que el día que se cocinó
      m = {
        slot,
        templateId: src.templateId,
        items: src.items.map((it) => ({ ...it })),
        target: t,
        batch: { ...src.batch, n: src.batch.n + 1 },
      };
      countMeal(m, ctx);
    } else {
      m = buildMeal(slot, t, ctx);
      if (batch.daysLeft > 1 && isMainSlot(slot) && m.items.length) m.batch = { cookedOn: batch.cookedOn, n: 1, of: batch.daysLeft };
    }
    meals.push(m);
    const gap = t.kcal - sumItems(m.items).kcal;
    carry = Math.max(0, carry - add + (gap > t.kcal * 0.03 ? gap : 0));
  }
  return meals;
}

export function generateDay(
  p: Profile,
  date: Date,
  weekly: Usage = {},
  base?: CarbBase,
  basket = new Set<string>(),
  pantry: Pantry = new Map(),
  /** plan del día anterior, para seguir con sus tuppers si se cocina por tandas */
  prev?: DayPlan,
): DayPlan {
  const day = dayNumber(date);
  expirePantry(pantry, day);
  const sessions = sessionsForDay(p, date);
  const training = sessions.length > 0;
  const target = dayTargets(p, sessions.length);
  const slots = slotsForDay(p, date);
  const targets = splitTargets(target, slots, sessions);
  const ctx = makeCtx(p, weekly, new Set(), p.simpleDiet ? base ?? chooseCarbBase(p) : undefined, basket, pantry, day);
  const { pos, size } = batchPosition(p, date);
  const built = buildMealsWithCarry(slots, targets, ctx, {
    from: batchSources(p, date, prev),
    cookedOn: toISO(date),
    daysLeft: size - pos,
  });
  const meals = topUpDay(p, balanceDay(p, built, target), target, ctx);
  // lo que de verdad se come ese día (ya con los gramos finales) gasta los envases abiertos
  for (const m of meals) for (const it of m.items) consume(pantry, it.foodId, it.grams, day);
  return { date: toISO(date), training, sessions: sessions.length, target, meals, edited: false, generatedAt: new Date().toISOString() };
}

/** Propone otra comida para la toma `index`, sin repetir lo que lleva `avoid`. */
function proposeMeal(p: Profile, day: DayPlan, index: number, avoid: Usage): Meal {
  const used = new Set(day.meals.flatMap((m, i) => (i === index ? [] : m.items.map((x) => x.foodId))));
  const slot = day.meals[index].slot;
  // en dieta básica se mantiene el hidrato base y cambian proteína y grasa
  const carb = p.simpleDiet ? mainCarb(day.meals[index]) : undefined;
  return buildMeal(slot, day.meals[index].target, makeCtx(p, { ...avoid }, used, carb ? { [slot]: carb } : undefined));
}

/** Pone `meal` en la toma `index` (la marca como editada). */
export function replaceMeal(day: DayPlan, index: number, meal: Meal): DayPlan {
  const meals = day.meals.slice();
  // si era el día de cocinar la tanda, la nueva comida sigue siendo para varios tuppers
  const batch = day.meals[index].batch;
  meals[index] = batch && batch.n === 1 ? { ...meal, batch } : meal;
  return { ...day, meals, edited: true };
}

/** Rehace una sola toma al azar manteniendo su objetivo (la marca como editada). */
export function regenerateMeal(p: Profile, day: DayPlan, index: number): DayPlan {
  const avoid: Usage = {};
  for (const it of day.meals[index].items) avoid[it.foodId] = 5; // evita repetir lo mismo
  return replaceMeal(day, index, proposeMeal(p, day, index, avoid));
}

/**
 * Varias alternativas distintas para una toma, para elegir una («Otra opción»).
 * Ninguna repite el plato actual ni otra alternativa, y se intenta que cada
 * una lleve una proteína distinta; si no hay tantas, se relaja esa condición.
 */
export function mealOptions(p: Profile, day: DayPlan, index: number, n = 4): Meal[] {
  const cur = day.meals[index];
  const seen = new Set(cur.items.length ? [mealKey(cur)] : []);
  const base: Usage = {};
  for (const it of cur.items) base[it.foodId] = 5;
  const avoid: Usage = { ...base };
  const out: Meal[] = [];
  for (let k = 0; k < n * 4 && out.length < n; k++) {
    // la segunda mitad de intentos ya no evita las proteínas de las otras opciones
    const m = proposeMeal(p, day, index, k < n * 2 ? avoid : base);
    const key = mealKey(m);
    if (!m.items.length || seen.has(key)) continue;
    seen.add(key);
    out.push(m);
    for (const it of m.items) if (it.role === 'p') avoid[it.foodId] = 5;
  }
  return out;
}

/** Nombre corto de una comida para recordarla: el plato y sus proteínas e hidratos. */
export function mealLabel(meal: Meal): string {
  const tpl = meal.templateId ? TEMPLATE_BY_ID[meal.templateId] : undefined;
  const core = meal.items.filter((it) => !it.extra && (it.role === 'p' || it.role === 'c'));
  const names = (core.length ? core : meal.items).map((it) => FOOD_BY_ID[it.foodId]?.name).filter(Boolean);
  return [tpl?.nombre, names.join(', ')].filter(Boolean).join(' · ');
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
  const basket = new Set<string>();
  for (const k of keys)
    if (next[k] && !toCreate.includes(k))
      for (const m of next[k].meals) {
        if (p.mealRatings?.[mealKey(m)]?.rating === 'favorita') {
          const fk = favUsageKey(mealKey(m));
          weekly[fk] = (weekly[fk] ?? 0) + 1;
        }
        for (const it of m.items) {
          if (it.role === 'p') weekly[it.foodId] = (weekly[it.foodId] ?? 0) + 1;
          basket.add(it.foodId);
        }
      }

  const base = p.simpleDiet ? chooseCarbBase(p, keys.filter((k) => next[k] && !toCreate.includes(k)).map((k) => next[k])) : undefined;
  // Se recorren los días en orden (desde unos días antes de hoy) para saber qué
  // envases que caducan pronto quedan abiertos y gastarlos en los días nuevos.
  const pantry: Pantry = new Map();
  for (let i = -PANTRY_LOOKBACK; i < keys.length; i++) {
    const date = addDays(today, i);
    const k = toISO(date);
    if (i >= 0 && toCreate.includes(k)) {
      next[k] = generateDay(p, date, weekly, base, basket, pantry, next[toISO(addDays(date, -1))]);
    } else if (next[k]) {
      const day = dayNumber(date);
      expirePantry(pantry, day);
      for (const m of next[k].meals) for (const it of m.items) consume(pantry, it.foodId, it.grams, day);
    }
  }
  return { plans: next, created: toCreate.length };
}

/**
 * Tras cambiar un día, los tuppers de su tanda en los días siguientes pasan a
 * ser iguales que lo que se cocina ese día, y el resto de esas jornadas se
 * reajusta a ellos. Los días editados no se tocan.
 */
export function syncBatches(p: Profile, plans: Record<string, DayPlan>, fromIso: string): Record<string, DayPlan> {
  const next = { ...plans };
  const start = fromISO(fromIso);
  for (let i = 1; i < BATCH_MAX_DAYS; i++) {
    const prev = next[toISO(addDays(start, i - 1))];
    const k = toISO(addDays(start, i));
    const d = next[k];
    if (!prev || !d || d.edited) break;
    let changed = false;
    const meals = d.meals.map((m) => {
      if (!isCooked(m)) return m;
      const src = prev.meals.find((x) => x.slot === m.slot && x.batch?.cookedOn === m.batch!.cookedOn);
      if (!src) return m;
      const same = src.templateId === m.templateId && JSON.stringify(src.items) === JSON.stringify(m.items);
      if (same) return m;
      changed = true;
      return { ...m, templateId: src.templateId, items: src.items.map((it) => ({ ...it })) };
    });
    if (!changed) break;
    next[k] = { ...d, meals: balanceDay(p, meals, d.target) };
  }
  return next;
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
  const { maxG: _cap, ...rest } = item; // el tope propio era del alimento anterior
  void _cap;
  return { ...rest, foodId: newFoodId, grams };
}

export function addableFoods(p: Profile): Food[] {
  return allowedFoods(p).filter((f) => p.proteinPowder || f.group !== 'suplementos');
}

export { FOODS };
