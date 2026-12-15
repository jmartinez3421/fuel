import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/** Háptico ligero si el entorno lo soporta; en navegador no hace nada si falla. */
export function tap() {
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

export function success() {
  Haptics.notification({ type: NotificationType.Success }).catch(() => {});
}

/** Háptico medio: la tarjeta se despega para arrastrarla. */
export function lift() {
  Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
}

/** Toque mínimo al pasar por un nuevo hueco mientras se arrastra. */
export function tick() {
  Haptics.selectionChanged().catch(() => {});
}
