import type { CheckIn, Profile } from '../types';
import { CHECKIN, WEEKLY_RATE_PCT } from './nutritionConfig';
import { fromISO } from './dates';

export interface Suggestion {
  kcalChange: number;
  newWeight: number | null; // peso a guardar en el perfil si cambia > 2 kg
  reasons: string[];
}

const daysBetween = (a: string, b: string) => (fromISO(b).getTime() - fromISO(a).getTime()) / 86400000;

/**
 * Revisión semanal (spec, "Adaptación continua"). Compara el ritmo real de
 * cambio de peso con el objetivo y propone ±100–150 kcal.
 */
export function suggestAdjustment(p: Profile, history: CheckIn[], now: Omit<CheckIn, 'kcalChange'>): Suggestion {
  const reasons: string[] = [];
  let kcal = 0;
  const target = WEEKLY_RATE_PCT[p.goal][p.pace];
  const deficit = p.goal === 'perder' || p.goal === 'recomp';

  // referencia: el registro más reciente de hace ≥ 14 días (o el peso inicial del perfil)
  const points = [{ date: p.createdAt.slice(0, 10), weightKg: history[0]?.weightKg ?? p.weightKg }, ...history];
  const ref = [...points].reverse().find((c) => daysBetween(c.date, now.date) >= CHECKIN.minDaysForAdjust);

  if (now.adherence === 'pocas') {
    reasons.push('Has seguido pocas comidas del plan: no tocamos las calorías. Prueba a cambiar alimentos o pedir otras opciones para que te resulte más fácil.');
  } else if (!ref) {
    reasons.push('Hacen falta al menos 2 semanas de datos antes del primer ajuste (el agua y el glucógeno mueven el peso los primeros días). Guardamos tu peso como referencia.');
    if (now.energy <= 2) {
      kcal += CHECKIN.stepUp;
      reasons.push('Energía muy baja en los entrenos: subimos un poco las calorías.');
    }
  } else {
    const weeks = daysBetween(ref.date, now.date) / 7;
    const rate = ((now.weightKg - ref.weightKg) / ref.weightKg) * 100 / weeks;
    const txt = `${rate >= 0 ? '+' : ''}${rate.toFixed(2)} % por semana (objetivo ${target >= 0 ? '+' : ''}${target} %)`;
    if (Math.abs(rate - target) <= CHECKIN.tolerancePct) {
      reasons.push(`Tu peso va a ${txt}: vas al ritmo previsto. 👍`);
      if (now.energy <= 2) {
        kcal += CHECKIN.stepUp;
        reasons.push('Aun así, la energía está baja: subimos un poco las calorías.');
      }
    } else if (rate < target) {
      // bajando más rápido de lo previsto / no ganando
      kcal += CHECKIN.stepUp;
      reasons.push(
        p.goal === 'ganar'
          ? `Tu peso va a ${txt}: no estás ganando lo previsto, subimos calorías.`
          : `Tu peso va a ${txt}: bajas más rápido de lo previsto, subimos calorías.`,
      );
    } else {
      kcal -= p.goal === 'ganar' ? 100 : CHECKIN.stepDown;
      reasons.push(
        p.goal === 'ganar'
          ? `Tu peso va a ${txt}: ganas más rápido de lo previsto, bajamos un poco.`
          : `Tu peso va a ${txt}: no está bajando lo previsto, bajamos un poco las calorías.`,
      );
      if (now.energy <= 2) {
        kcal = Math.max(kcal, 0);
        reasons.push('Como la energía está baja, mejor no bajar más esta semana.');
      }
    }
  }
  if (now.hunger >= 4 && deficit) reasons.push('Mucha hambre en déficit: elige verduras en mayor cantidad y no te saltes la proteína. Si sigue igual, prueba el ritmo "suave".');
  if (now.badFoods.length) reasons.push(`Quitamos de tus próximos planes ${now.badFoods.length} alimento(s) que te sentaron mal.`);

  const total = p.kcalAdjust + kcal;
  if (Math.abs(total) > CHECKIN.maxAbsAdjust) kcal = Math.sign(total) * CHECKIN.maxAbsAdjust - p.kcalAdjust;

  const newWeight = Math.abs(now.weightKg - p.weightKg) > CHECKIN.recalcBmrIfWeightChangeKg ? now.weightKg : null;
  if (newWeight) reasons.push('Tu peso ha cambiado más de 2 kg: recalculamos tu gasto basal.');
  return { kcalChange: kcal, newWeight, reasons };
}
