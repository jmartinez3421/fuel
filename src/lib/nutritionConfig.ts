import type { Goal, MealSlot, Pace, WorkType } from '../types';

/**
 * Parámetros nutricionales. Salen de la "Especificación nutricional" del
 * proyecto (Mifflin-St Jeor, Helms 2014, ISSN 2017, EFSA 2010). Los marcados
 * como PROVISIONAL son decisiones prácticas pendientes de validar.
 */

/**
 * Factor de actividad según tipo de trabajo y nº de sesiones/semana
 * (las sesiones dobles cuentan dos veces: spec, "dos sesiones al día").
 */
export function activityFactor(work: WorkType, sessionsPerWeek: number): number {
  const n = sessionsPerWeek;
  if (work === 'sentado') return n <= 1 ? 1.2 : n <= 3 ? 1.375 : n <= 5 ? 1.55 : 1.725;
  if (work === 'de_pie') return n <= 1 ? 1.375 : n <= 3 ? 1.55 : 1.725;
  return n <= 2 ? 1.55 : n <= 5 ? 1.725 : 1.9;
}

/** Ritmo semanal de cambio de peso (% del peso corporal). */
export const WEEKLY_RATE_PCT: Record<Goal, Record<Pace, number>> = {
  perder: { suave: -0.5, normal: -0.75, rapido: -1 },
  recomp: { suave: 0, normal: 0, rapido: 0 },
  mantener: { suave: 0, normal: 0, rapido: 0 },
  ganar: { suave: 0.25, normal: 0.375, rapido: 0.5 },
};

/** Recomposición: pequeño déficit en % de kcal. */
export const RECOMP_KCAL_PCT = -5;

export const KCAL_PER_KG = 7700;

/** Proteína g/kg. Déficit 2,0–2,4; volumen/mantenimiento 1,6–2,0 (parte alta si fuerza). */
export const PROTEIN_G_PER_KG = { deficit: 2.2, fuerza: 2.0, otro: 1.8 };
/** Con % de grasa conocido, en déficit: g/kg de masa magra. */
export const PROTEIN_G_PER_KG_LBM_DEFICIT = 2.6;

export const FAT_PCT = 0.25;
export const FAT_MIN_G_PER_KG = 0.6;

/** Mínimos de seguridad (aviso). */
export const KCAL_FLOOR = { hombre: 1500, mujer: 1200 };

/**
 * PROVISIONAL: cada sesión de entreno suma este % de los hidratos medios a su
 * día; los días con menos sesiones lo compensan para mantener el total semanal.
 */
export const TRAINING_DAY_CARB_BOOST = 0.15;

/** Reparto de kcal por toma según nº de comidas (spec, tabla "Reparto"). */
export const SLOTS_BY_COUNT: Record<number, Array<[MealSlot, number]>> = {
  2: [['comida', 0.5], ['cena', 0.5]],
  3: [['desayuno', 0.3], ['comida', 0.4], ['cena', 0.3]],
  4: [['desayuno', 0.25], ['comida', 0.35], ['merienda', 0.15], ['cena', 0.25]],
  5: [['desayuno', 0.2], ['media_manana', 0.1], ['comida', 0.3], ['merienda', 0.15], ['cena', 0.25]],
  6: [['desayuno', 0.2], ['media_manana', 0.1], ['comida', 0.25], ['merienda', 0.1], ['cena', 0.2], ['recena', 0.15]],
};

/** Lactosa máxima por comida según grado (EFSA 2010). */
export const LACTOSE_MAX_PER_MEAL = { leve: 12, moderada: 6, estricta: 1 };

/** Revisión semanal. */
export const CHECKIN = {
  minDaysForAdjust: 14,
  tolerancePct: 0.25,
  stepUp: 125,
  stepDown: 125,
  maxAbsAdjust: 600, // PROVISIONAL: tope del ajuste acumulado
  recalcBmrIfWeightChangeKg: 2,
};
