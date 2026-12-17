import type { Allergen, DietStyle, Goal, Grade, MealSlot, Pace, TrainingTime, TrainingType, WorkType } from '../types';

export const TRAINING_TIME_LABEL: Record<TrainingTime, string> = {
  manana: 'Mañana',
  mediodia: 'Mediodía',
  tarde: 'Tarde',
  noche: 'Noche',
};

export const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const WEEKDAYS_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export const GOAL_LABEL: Record<Goal, string> = {
  perder: 'Perder grasa',
  recomp: 'Recomposición (perder grasa y ganar músculo)',
  mantener: 'Mantener peso y rendir',
  ganar: 'Ganar músculo',
};

export const PACE_LABEL: Record<Pace, string> = {
  suave: 'Suave',
  normal: 'Normal',
  rapido: 'Rápido',
};

export const WORK_LABEL: Record<WorkType, string> = {
  sentado: 'Sentado la mayor parte del día',
  de_pie: 'De pie / caminando',
  fisico: 'Trabajo físico',
};

export const TRAINING_LABEL: Record<TrainingType, string> = {
  fuerza: 'Fuerza / pesas',
  cardio: 'Cardio',
  mixto: 'Mixto / HIIT',
  deporte: 'Deporte',
};

export const DIET_LABEL: Record<DietStyle, string> = {
  omnivoro: 'Como de todo',
  sin_cerdo: 'Sin cerdo',
  pescetariano: 'Pescetariano',
  vegetariano: 'Vegetariano',
  vegano: 'Vegano',
};

export const GRADE_LABEL: Record<Grade, string> = {
  leve: 'Leve',
  moderada: 'Moderada',
  estricta: 'Estricta',
};

export const ALLERGEN_LABEL: Record<Allergen, string> = {
  leche: 'Proteína de leche',
  huevo: 'Huevo',
  pescado: 'Pescado',
  crustaceos: 'Crustáceos',
  moluscos: 'Moluscos',
  frutos_cascara: 'Frutos secos',
  cacahuete: 'Cacahuete',
  soja: 'Soja',
  gluten: 'Gluten (celiaquía)',
};

export const SLOT_LABEL: Record<MealSlot, string> = {
  desayuno: 'Desayuno',
  media_manana: 'Media mañana',
  comida: 'Comida',
  merienda: 'Merienda',
  cena: 'Cena',
  recena: 'Antes de dormir',
};
