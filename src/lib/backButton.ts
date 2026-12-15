import { useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/**
 * Botón/gesto atrás de Android integrado con la navegación de la app.
 *
 * Cada pantalla, sheet o paso registra lo que debe pasar al ir atrás. Gana el
 * de mayor nivel y, dentro del mismo nivel, el último registrado:
 *  - `sheet`: bottom sheets abiertos (se cierran primero).
 *  - `screen`: navegación dentro de una pestaña (detalle de lista, editar paso…).
 *  - `tab`: volver a la pestaña inicial.
 * Si no hay ninguno, se llama al `fallback` (preguntar si salir de la app).
 */
export type BackLevel = 'tab' | 'screen' | 'sheet';
const RANK: Record<BackLevel, number> = { tab: 0, screen: 1, sheet: 2 };

interface Entry {
  id: number;
  rank: number;
  run: () => void;
}

let seq = 0;
const entries: Entry[] = [];
let fallback: (() => void) | null = null;

function register(level: BackLevel, run: () => void) {
  const entry = { id: ++seq, rank: RANK[level], run };
  entries.push(entry);
  return () => {
    const i = entries.indexOf(entry);
    if (i >= 0) entries.splice(i, 1);
  };
}

/** Ejecuta la acción atrás de mayor prioridad. Devuelve false si no había ninguna. */
export function handleBack(): boolean {
  let top: Entry | null = null;
  for (const e of entries) if (!top || e.rank > top.rank || (e.rank === top.rank && e.id > top.id)) top = e;
  if (top) {
    top.run();
    return true;
  }
  if (fallback) fallback();
  return false;
}

/** Acción a ejecutar cuando no queda nada que cerrar ni a dónde volver. */
export function setBackFallback(fn: (() => void) | null) {
  fallback = fn;
}

/** Registra `handler` mientras `active` sea true. */
export function useBackHandler(active: boolean, level: BackLevel, handler: () => void) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!active) return;
    return register(level, () => ref.current());
  }, [active, level]);
}

let listening = false;

/** Engancha el botón atrás nativo (solo en la app instalada). */
export function listenNativeBack() {
  if (listening || !Capacitor.isNativePlatform()) return;
  listening = true;
  CapApp.addListener('backButton', () => {
    handleBack();
  });
}

/** Cierra la app. En navegador no hace nada. */
export function exitApp() {
  if (Capacitor.isNativePlatform()) CapApp.exitApp();
}
