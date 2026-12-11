import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/** Háptico ligero si el entorno lo soporta; en navegador no hace nada si falla. */
export function tap() {
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

export function success() {
  Haptics.notification({ type: NotificationType.Success }).catch(() => {});
}
