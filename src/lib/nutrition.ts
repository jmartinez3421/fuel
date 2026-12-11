import type { Macros, Profile } from '../types';
import {
  activityFactor,
  FAT_MIN_G_PER_KG,
  FAT_PCT,
  KCAL_FLOOR,
  KCAL_PER_KG,
  PROTEIN_G_PER_KG,
  PROTEIN_G_PER_KG_LBM_DEFICIT,
  RECOMP_KCAL_PCT,
  TRAINING_DAY_CARB_BOOST,
  WEEKLY_RATE_PCT,
} from './nutritionConfig';

/** Gasto basal: Katch-McArdle si hay % de grasa, si no Mifflin-St Jeor. */
export function bmr(p: Profile): number {
  if (p.bodyFatPct && p.bodyFatPct > 3 && p.bodyFatPct < 60) {
    const lbm = p.weightKg * (1 - p.bodyFatPct / 100);
    return 370 + 21.6 * lbm;
  }
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return p.sex === 'hombre' ? base + 5 : base - 161;
}

export function tdee(p: Profile): number {
  return bmr(p) * activityFactor(p.workType, p.trainingDays.length);
}

export interface DailyTargets {
  avg: Macros;
  training: Macros;
  rest: Macros;
  warnings: string[];
}

/** Objetivos medios y por tipo de día (mismo total semanal). */
export function computeTargets(p: Profile): DailyTargets {
  const warnings: string[] = [];
  const base = tdee(p);
  let kcal: number;
  if (p.goal === 'recomp') kcal = base * (1 + RECOMP_KCAL_PCT / 100);
  else kcal = base + (p.weightKg * (WEEKLY_RATE_PCT[p.goal][p.pace] / 100) * KCAL_PER_KG) / 7;
  kcal += p.kcalAdjust;

  const floor = Math.max(bmr(p), KCAL_FLOOR[p.sex]);
  if (kcal < floor) {
    warnings.push(`Subimos las calorías a ${Math.round(floor)} kcal: no conviene bajar del gasto basal ni del mínimo de seguridad.`);
    kcal = floor;
  }
  kcal = Math.round(kcal);

  const deficit = p.goal === 'perder' || p.goal === 'recomp';
  let protein: number;
  if (deficit && p.bodyFatPct) protein = PROTEIN_G_PER_KG_LBM_DEFICIT * p.weightKg * (1 - p.bodyFatPct / 100);
  else if (deficit) protein = PROTEIN_G_PER_KG.deficit * p.weightKg;
  else protein = (p.trainingTypes.includes('fuerza') ? PROTEIN_G_PER_KG.fuerza : PROTEIN_G_PER_KG.otro) * p.weightKg;
  if (p.dietStyle === 'vegetariano' || p.dietStyle === 'vegano') protein *= 1.1;
  protein = Math.round(protein);

  const fat = Math.round(Math.max((kcal * FAT_PCT) / 9, FAT_MIN_G_PER_KG * p.weightKg));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  if (carbs < 3 * p.weightKg && p.trainingDays.length >= 4)
    warnings.push('Con 4 o más entrenos por semana, menos de 3 g/kg de hidratos puede limitar tu rendimiento.');

  const avg: Macros = { kcal, p: protein, c: carbs, f: fat };
  const nT = p.trainingDays.length;
  if (nT === 0 || nT === 7) return { avg, training: avg, rest: avg, warnings };

  const boost = carbs * TRAINING_DAY_CARB_BOOST;
  const cut = (boost * nT) / (7 - nT);
  const training = { ...avg, c: Math.round(carbs + boost), kcal: Math.round(kcal + boost * 4) };
  const rest = { ...avg, c: Math.round(carbs - cut), kcal: Math.round(kcal - cut * 4) };
  return { avg, training, rest, warnings };
}

export function dayTargets(p: Profile, training: boolean): Macros {
  const t = computeTargets(p);
  return training ? t.training : t.rest;
}

export const ZERO: Macros = { kcal: 0, p: 0, c: 0, f: 0 };
