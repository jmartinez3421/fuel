/**
 * Marca global de "arrastrando": mientras una tarjeta o un alimento se arrastra,
 * el scroll, el pull-to-refresh y el swipe de las filas se quedan quietos.
 */
let active = false;

export const isDragging = () => active;
export function setDragging(on: boolean) {
  active = on;
}
