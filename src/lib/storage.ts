import { Preferences } from '@capacitor/preferences';
import type { CheckIn, DayPlan, FrequentItem, Profile, ShopList, WeeklyReminder } from '../types';
import { migrateProfile } from './training';

/**
 * Todo se guarda en el dispositivo. En el móvil usa el almacenamiento nativo
 * de Capacitor; en el navegador cae a localStorage automáticamente.
 */
const KEYS = { profile: 'dietapp.profile', plans: 'dietapp.plans', checkins: 'dietapp.checkins', reminder: 'fuel.reminder' };
/** Las listas de la compra no se borran al reiniciar el perfil. */
const SHOP_KEYS = { lists: 'fuel.shop.lists', frequent: 'fuel.shop.frequent' };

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
  loadReminder: () => getJSON<WeeklyReminder | null>(KEYS.reminder, null),
  saveReminder: (r: WeeklyReminder) => setJSON(KEYS.reminder, r),
  loadLists: () => getJSON<ShopList[]>(SHOP_KEYS.lists, []),
  saveLists: (l: ShopList[]) => setJSON(SHOP_KEYS.lists, l),
  loadFrequent: () => getJSON<FrequentItem[]>(SHOP_KEYS.frequent, []),
  saveFrequent: (f: FrequentItem[]) => setJSON(SHOP_KEYS.frequent, f),
  async clearAll() {
    await Promise.all(Object.values(KEYS).map((key) => Preferences.remove({ key })));
  },
};
