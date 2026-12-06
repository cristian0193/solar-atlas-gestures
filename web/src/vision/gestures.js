// Reconocimiento de gestos a partir de los 21 landmarks de MediaPipe (coords normalizadas {x,y}).
import { CFG } from '../config.js';

export const WRIST = 0, THUMB_TIP = 4, INDEX_TIP = 8, MIDDLE_MCP = 9;
const FINGER_TIPS = [8, 12, 16, 20];
const FINGER_PIPS = [6, 10, 14, 18];

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Distancia pulgar-índice relativa al tamaño de la palma (independiente de lo lejos que esté la mano). */
export function pinchRatio(lm) {
  const palm = dist(lm[WRIST], lm[MIDDLE_MCP]) || 1e-6;
  return dist(lm[THUMB_TIP], lm[INDEX_TIP]) / palm;
}

/** Pellizco con histéresis: se activa por debajo de PINCH_ON y solo se suelta por encima de PINCH_OFF. */
export function updatePinch(lm, wasPinching, on = CFG.PINCH_ON, off = CFG.PINCH_OFF) {
  return pinchRatio(lm) < (wasPinching ? off : on);
}

/** Palma abierta: los 4 dedos extendidos (la punta queda más lejos de la muñeca que la articulación PIP). */
export function isOpenPalm(lm) {
  return FINGER_TIPS.every((t, i) => dist(lm[t], lm[WRIST]) > dist(lm[FINGER_PIPS[i]], lm[WRIST]) * 1.1);
}
