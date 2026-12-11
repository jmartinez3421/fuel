import { Preferences } from '@capacitor/preferences';
import type { CheckIn, DayPlan, Profile } from '../types';
import { migrateProfile } from './training';

/**
 * Todo se guarda en el dispositivo. En el móvil usa el almacenamiento nativo
 * de Capacitor; en el navegador cae a localStorage automáticamente.
 */
const KEYS = { profile: 'dietapp.profile', plans: 'dietapp.plans', checkins: 'dietapp.checkins' };

async function getJSON<T>(key: string, fallback: T): Promise<T> {
  const { value } = await Preferences.get({ key });
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

async function setJSON(key: string, value: unknown) {
  await Preferences.set({ key, value: JSON.stringify(value) });
}

export const storage = {
  loadProfile: async () => {
    const p = await getJSON<Profile | null>(KEYS.profile, null);
    return p ? migrateProfile(p) : null;
  },
  saveProfile: (p: Profile) => setJSON(KEYS.profile, p),
  loadPlans: () => getJSON<Record<string, DayPlan>>(KEYS.plans, {}),
  savePlans: (p: Record<string, DayPlan>) => setJSON(KEYS.plans, p),
  loadCheckins: () => getJSON<CheckIn[]>(KEYS.checkins, []),
  saveCheckins: (c: CheckIn[]) => setJSON(KEYS.checkins, c),
  async clearAll() {
    await Promise.all(Object.values(KEYS).map((key) => Preferences.remove({ key })));
  },
};
