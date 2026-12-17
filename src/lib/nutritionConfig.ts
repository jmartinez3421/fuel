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
  /** días de pesajes con los que se calcula la tendencia */
  trendWindowDays: 28,
};

/**
 * Ración máxima realista por comida (g, en crudo). Antes el tope era un
 * múltiplo de la ración típica (hasta 224 g de arroz o 30 g de aceite en un
 * plato). Si con estos topes no se llega al objetivo, el generador añade un
 * acompañamiento (pan, fruta…) o elige alimentos más calóricos.
 */
export const MEAL_MAX_BY_GROUP: Record<string, number> = {
  carnes: 200,
  pescados: 220,
  huevos: 200,
  proteina_vegetal: 200,
  legumbres: 300,
  cereales: 120,
  tuberculos: 350,
  verduras: 250,
  frutas: 250,
  frutos_secos: 30,
  grasas: 15,
  lacteos: 250,
  bebidas_vegetales: 300,
  dulces: 30,
  endulzantes: 20,
  bebidas: 250,
  suplementos: 40,
};

export const MEAL_MAX_BY_ID: Record<string, number> = {
  // arroz y pasta: Jordi ve realista 150–175 g en crudo por plato
  arroz_blanco: 175,
  arroz_basmati: 175,
  arroz_integral: 175,
  pasta_trigo: 175,
  pasta_sin_gluten: 175,
  quinoa: 150,
  avena: 90,
  pan_trigo: 120,
  pan_masa_madre_espelta: 120,
  tortitas_arroz: 40,
  tortitas_maiz: 48,
  boniato: 350,
  merluza: 250,
  bacalao: 250,
  atun_lata_natural: 160,
  caballa_aceite: 125,
  jamon_serrano: 60,
  pollo_lonchas: 100,
  pavo_lonchas: 100,
  tempeh: 150,
  claras_huevo: 200,
  leche_sin_lactosa: 300,
  leche_entera_sin_lactosa: 300,
  leche_entera: 300,
  batido_proteina_sin_lactosa: 330,
  queso_curado: 40,
  parmesano: 20,
  mozzarella: 125,
  queso_lonchas_sin_lactosa: 40,
  queso_semicurado_sin_lactosa: 40,
  queso_burgos_sin_lactosa: 125,
  postre_proteinas: 120,
  aguacate: 100,
  crema_cacahuete: 30,
  helado: 150,
  lechuga: 150,
  canonigos: 100,
  cebolla: 80,
  ajo: 10,
  platano: 240,
  kiwi: 160,
  mandarina: 160,
  naranja: 300,
  datiles: 40,
  azucar: 10,
  // alimentos añadidos en la v5 de la base
  conejo: 300,
  emperador: 200,
  salmon_ahumado: 80,
  sardinas_aceite: 120,
  atun_lata_aceite: 120,
  jamon_cocido: 100,
  lomo_embuchado: 60,
  langostino_cocido: 200,
  mejillon: 200,
  soja_texturizada: 80,
  edamame: 150,
  queso_emmental: 40,
  cuscus: 120,
  fideos_arroz: 150,
  pasta_integral: 175,
  noquis: 350,
  tortilla_trigo: 180,
  rucula: 80,
  kale: 100,
  puerro: 100,
  guisantes: 120,
  remolacha: 100,
  tomate_triturado: 200,
  semillas_chia: 20,
  aceitunas: 50,
};

/** Aceite de cocinar: siempre algo en cada plato cocinado y nunca más de este tope por comida. */
export const COOKING_OIL = { id: 'aceite_oliva', minG: 5, maxG: 15 };

/**
 * Por encima de estas kcal por comida, las raciones máximas crecen en
 * proporción (hasta ×1,3), salvo los grupos de `fixed` (arroz y pasta ya tienen
 * un tope generoso; el aceite va aparte).
 */
export const BIG_MEAL = { kcal: 1000, maxScale: 1.3, fixedGroups: ['cereales'] };

/**
 * Presupuesto de la compra. `alpha`: cuánto se prefieren los alimentos baratos
 * al elegir (peso = coste relativo ^ -alpha; 0 = el precio no cuenta).
 * `mealCost`: penalización por € cada 1.000 kcal al comparar platos que ya
 * encajan con los macros (nunca se sacrifica el objetivo por el precio).
 * `reuse`: cuánto se prefieren los alimentos (que no sean la proteína principal)
 * que ya salen esa semana, para gastar envases abiertos en vez de comprar otros.
 */
export const BUDGET = {
  ajustado: { alpha: 2.2, mealCost: 0.05, reuse: 3 },
  normal: { alpha: 0.8, mealCost: 0.015, reuse: 1.5 },
  libre: { alpha: 0, mealCost: 0, reuse: 1 },
} as const;

/**
 * Alimentos que caducan pronto una vez comprados o abiertos (días que aguantan
 * en la nevera). Si un día se abre un envase, los días siguientes el generador
 * prefiere gastar lo que sobra antes de que se estropee. La carne y el pescado
 * no están porque se pueden congelar; lo que va a granel se compra justo.
 */
export const PERISHABLE_DAYS: Record<string, number> = {
  lechuga: 4,
  canonigos: 3,
  espinaca: 3,
  esparrago: 3,
  brocoli: 5,
  calabaza: 4,
  pina: 4,
  arandanos: 5,
  frambuesas: 3,
  cerezas: 4,
  uva: 5,
  aguacate: 5,
  pera: 7,
  pan_trigo: 2,
  pan_masa_madre_espelta: 3,
  mozzarella: 3,
  requeson: 4,
  kefir: 5,
  zumo_naranja: 3,
  leche_sin_lactosa: 4,
  leche_entera_sin_lactosa: 4,
  leche_entera: 4,
  rucula: 3,
  kale: 4,
  endivia: 5,
  champinon: 4,
  acelga: 4,
  tomate_cherry: 6,
  jamon_cocido: 4,
  bebida_avena: 5,
};

/** Cuánto más se prefiere un alimento con un envase abierto que hay que gastar. */
export const LEFTOVER_WEIGHT = 25;

/** Comidas favoritas: probabilidad de proponer una si encaja y máximo de veces por semana. */
export const FAVORITE_MEAL = { chance: 0.5, maxPerWeek: 2, maxExtraError: 0.12 };

/** Cocinar por tandas: días máximos que aguanta un tupper en la nevera. */
export const BATCH_MAX_DAYS = 3;
