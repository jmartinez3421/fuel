import type { Profile, TrainingTime, WeekdayIndex } from '../types';

export const TIME_ORDER: TrainingTime[] = ['manana', 'mediodia', 'tarde', 'noche'];

export function sessionsOn(p: Profile, wd: number): TrainingTime[] {
  return p.sessions[wd] ?? [];
}

export function trainingDays(p: Profile): WeekdayIndex[] {
  return p.sessions.flatMap((s, i) => (s.length ? [i as WeekdayIndex] : []));
}

export function weeklySessions(p: Profile): number {
  return p.sessions.reduce((a, s) => a + s.length, 0);
}

/** Perfiles guardados con el formato anterior (trainingDays + trainingTime). */
export function migrateProfile(raw: Profile & { trainingDays?: number[]; trainingTime?: TrainingTime }): Profile {
  if (Array.isArray(raw.sessions)) return raw;
  const time = raw.trainingTime ?? 'tarde';
  const sessions = Array.from({ length: 7 }, (_, i) => (raw.trainingDays?.includes(i) ? [time] : []));
  const { trainingDays: _d, trainingTime: _t, ...rest } = raw;
  void _d;
  void _t;
  return { ...rest, sessions } as Profile;
}
