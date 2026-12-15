import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { WeeklyReminder } from '../types';

/**
 * Aviso semanal de la revisión con notificaciones locales: lo programa el
 * propio móvil (sin servidor ni Firebase) y salta aunque la app esté cerrada.
 */
const REMINDER_ID = 1;

export const DEFAULT_REMINDER: WeeklyReminder = { enabled: false, weekday: 6, hour: 9, minute: 0 };

/** Lunes = 0 en la app; en el plugin, domingo = 1 … sábado = 7. */
export const pluginWeekday = (wd: number) => ((wd + 1) % 7) + 1;

export const reminderAvailable = () => Capacitor.isNativePlatform();

/** Pide permiso si hace falta. Devuelve false si el usuario no lo da. */
export async function ensurePermission(): Promise<boolean> {
  if (!reminderAvailable()) return false;
  let { display } = await LocalNotifications.checkPermissions();
  if (display !== 'granted') ({ display } = await LocalNotifications.requestPermissions());
  return display === 'granted';
}

/** Programa (o cancela) el aviso según los ajustes. */
export async function applyReminder(r: WeeklyReminder): Promise<void> {
  if (!reminderAvailable()) return;
  await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] });
  if (!r.enabled) return;
  await LocalNotifications.schedule({
    notifications: [
      {
        id: REMINDER_ID,
        title: 'Revisión semanal',
        body: 'Pésate en ayunas y responde 5 preguntas para ajustar tu plan.',
        schedule: { on: { weekday: pluginWeekday(r.weekday), hour: r.hour, minute: r.minute }, allowWhileIdle: true },
        extra: { open: 'revision' },
      },
    ],
  });
}

/** Al tocar el aviso, la app abre la revisión. */
export function onReminderTap(cb: () => void): () => void {
  if (!reminderAvailable()) return () => {};
  const handle = LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    if (e.notification.id === REMINDER_ID) cb();
  });
  return () => {
    handle.then((h) => h.remove());
  };
}
