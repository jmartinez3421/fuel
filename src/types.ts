export type Sex = 'hombre' | 'mujer';
export type Goal = 'perder' | 'recomp' | 'mantener' | 'ganar';
export type Pace = 'suave' | 'normal' | 'rapido';
export type WorkType = 'sentado' | 'de_pie' | 'fisico';
export type TrainingType = 'fuerza' | 'cardio' | 'mixto' | 'deporte';
export type TrainingTime = 'manana' | 'mediodia' | 'tarde' | 'noche';
export type DietStyle = 'omnivoro' | 'sin_cerdo' | 'pescetariano' | 'vegetariano' | 'vegano';
export type Grade = 'leve' | 'moderada' | 'estricta';
export type Allergen = 'leche' | 'huevo' | 'pescado' | 'crustaceos' | 'moluscos' | 'frutos_cascara' | 'cacahuete' | 'soja' | 'gluten';

/** Presupuesto de la compra: cuánto pesa el precio al elegir alimentos. */
export type Budget = 'ajustado' | 'normal' | 'libre';

export type Freq = 'no' | 'aveces' | 'si';

/** Respuestas sencillas del paso de intolerancias (spec, "Preguntas de tolerancia"). */
export interface ToleranceAnswers {
  yogur: 'bien' | 'aveces' | 'mal';
  quesoCurado: 'bien' | 'mal';
  vasoLeche: 'si' | 'no';
  ajoCebolla: Freq;
  trigo: Freq;
  legumbres: Freq;
  sinAzucar: 'no' | 'si' | 'nose';
}

/** Preferencia de un alimento concreto. */
export type FoodPref = 'favorito' | 'no_gusta' | 'sienta_mal';

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = lunes

export interface Profile {
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFatPct: number | null;
  goal: Goal;
  pace: Pace;
  workType: WorkType;
  /** sesiones de entreno por día de la semana (0 = lunes); 2 horas = doble sesión */
  sessions: TrainingTime[][];
  trainingTypes: TrainingType[];
  proteinPowder: boolean;
  mealsPerDay: number[]; // índice 0 = lunes
  hasLactoseIntolerance: boolean;
  hasFructoseIntolerance: boolean;
  fructose: Grade;
  answers: ToleranceAnswers;
  allergies: Allergen[];
  dietStyle: DietStyle;
  foodPrefs: Record<string, FoodPref>;
  /** Dieta básica: mismo hidrato base en cada toma todos los días; varían proteínas y grasas. */
  simpleDiet?: boolean;
  /** Presupuesto: «ajustado» prioriza los alimentos baratos; sin valor = «libre» (como antes). */
  budget?: Budget;
  /** Cocinar por tandas: comida y cena se repiten igual estos días seguidos (1 = cada día). */
  batchDays?: number;
  /** Comidas valoradas: las favoritas vuelven a salir y las que no gustan no se proponen. */
  mealRatings?: Record<string, MealRating>;
  /** Ajuste acumulado de kcal/día que proponen las revisiones semanales. */
  kcalAdjust: number;
  createdAt: string;
  updatedAt: string;
}

export type Level = 'apto' | 'limitado' | 'no_apto';
export type FoodRole =
  | 'proteina'
  | 'carbohidrato'
  | 'verdura'
  | 'grasa'
  | 'fruta'
  | 'lacteo'
  | 'endulzante'
  | 'condimento'
  | 'dulce';
export type Moment = 'desayuno' | 'comida' | 'cena' | 'snack';

export interface ShopInfo {
  product: string;
  format: string;
  /** gramos por envase, null si se compra a granel */
  packG: number | null;
  section: string;
}

/** Alimento tal y como viene de nutricion/alimentos.json, normalizado. */
export interface Food {
  id: string;
  name: string;
  group: string;
  role: FoodRole;
  kcal: number;
  p: number;
  c: number;
  f: number;
  fiber: number;
  typical: number;
  maxServing: number | null;
  lactoseG: number; // por 100 g
  lactose: Level;
  fructose: Level;
  tags: string[];
  allergens: string[];
  styles: string[];
  moments: Moment[];
  unit: { name: string; g: number } | null;
  note: string | null;
  /** Producto equivalente en Mercadona; null = no lo venden allí. */
  shop: ShopInfo | null;
  /** true = valores habituales del alimento, sin contrastar con la etiqueta del producto. */
  estimated: boolean;
  /** Precio aproximado en Mercadona, €/kg de lo que se pesa en el plan; null = sin precio. */
  pricePerKg: number | null;
  /** Precio del envase de Mercadona (€); null si se compra a granel o no hay precio. */
  packPrice: number | null;
  // derivados para el generador
  min: number;
  max: number;
}

export type MealSlot = 'desayuno' | 'media_manana' | 'comida' | 'merienda' | 'cena' | 'recena';
export type Role = 'p' | 'c' | 'f' | 'fixed';

export interface PlanItem {
  foodId: string;
  grams: number;
  role: Role;
  /** índice del hueco de la plantilla (para ofrecer alternativas del mismo hueco) */
  hole?: number;
  /** acompañamiento añadido para llegar al objetivo (pan, fruta…) */
  extra?: boolean;
  /** tope propio en este plato (p. ej. el arroz de un guiso o el pan de acompañamiento) */
  maxG?: number;
}

export interface Macros {
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export type Rating = 'favorita' | 'no_gusta';

/** Valoración de una comida (se guarda con sus alimentos para poder repetirla). */
export interface MealRating {
  rating: Rating;
  slot: MealSlot;
  templateId?: string;
  /** alimentos principales (sin acompañamientos) y su hueco del plato */
  foods: string[];
  holes: (number | undefined)[];
  /** nombre para mostrarla */
  label: string;
  at: string;
}

/** Comida cocinada por tandas: el mismo tupper varios días seguidos. */
export interface MealBatch {
  /** día en que se cocina (YYYY-MM-DD) */
  cookedOn: string;
  /** nº de tupper (1 = el día que se cocina) */
  n: number;
  /** tuppers de la tanda */
  of: number;
}

export interface Meal {
  slot: MealSlot;
  batch?: MealBatch;
  templateId?: string;
  /** marcada como comida hecha (para el progreso del día) */
  done?: boolean;
  items: PlanItem[];
  target: Macros;
}

export interface DayPlan {
  date: string; // YYYY-MM-DD
  training: boolean;
  /** nº de sesiones de entreno ese día */
  sessions?: number;
  target: Macros;
  meals: Meal[];
  /** generado = se puede rehacer solo; editado = el usuario lo tocó y nunca se rehace solo */
  edited: boolean;
  generatedAt: string;
}

/** Aviso semanal para pesarse y hacer la revisión. */
export interface WeeklyReminder {
  enabled: boolean;
  /** 0 = lunes … 6 = domingo */
  weekday: number;
  hour: number;
  minute: number;
}

export interface CheckIn {
  date: string;
  weightKg: number;
  adherence: 'casi_todas' | 'mayoria' | 'pocas';
  energy: number; // 1-5
  hunger: number; // 1-5
  badFoods: string[];
  kcalChange: number;
}

/* ---------- Listas de la compra (portadas de Kesta) ---------- */
export type ListColor = 'verde' | 'azul' | 'ambar' | 'rosa' | 'violeta' | 'turquesa';

export interface ShopItem {
  id: string;
  name: string;
  /** unidades o envases */
  quantity: number;
  completed: boolean;
  createdAt: number;
  /** si viene de la dieta: alimento y gramos que pide el plan */
  foodId?: string;
  grams?: number;
}

export interface ShopList {
  id: string;
  title: string;
  color: ListColor;
  items: ShopItem[];
  createdAt: number;
}

export interface FrequentItem {
  name: string;
  lastUsed: number;
  useCount: number;
}
