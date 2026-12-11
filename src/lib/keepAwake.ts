import { KeepAwake } from '@capacitor-community/keep-awake';

/** Mantiene la pantalla encendida mientras se compra. En navegador sin soporte no hace nada. */
export async function setKeepAwake(on: boolean) {
  try {
    if (on) await KeepAwake.keepAwake();
    else await KeepAwake.allowSleep();
  } catch {
    /* no soportado */
  }
}
