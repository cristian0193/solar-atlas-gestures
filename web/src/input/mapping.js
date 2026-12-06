// Conversión de coordenadas de la cámara (0..1, ya espejadas) a píxeles de pantalla.
import { CFG } from '../config.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Aplica una zona muerta en los bordes para poder alcanzar los límites de la pantalla con la mano. */
export function mapHandToScreen(x, y, width, height, margin = CFG.HAND_MARGIN) {
  const span = 1 - 2 * margin;
  return {
    x: clamp01((x - margin) / span) * width,
    y: clamp01((y - margin) / span) * height,
  };
}

/** Diferencia angular más corta entre dos ángulos en grados, en (-180, 180]. */
export function wrapAngle(deg) {
  return ((deg + 180) % 360 + 360) % 360 - 180;
}
