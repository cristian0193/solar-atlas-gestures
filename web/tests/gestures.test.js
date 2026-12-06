import { describe, expect, it } from 'vitest';
import { isOpenPalm, pinchRatio, updatePinch } from '../src/vision/gestures.js';

// Mano sintética: muñeca en (0.5, 0.9), base del dedo medio en (0.5, 0.7) => palma = 0.2
function hand({ pinchDist = 0.2, open = true } = {}) {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  lm[0] = { x: 0.5, y: 0.9 };
  lm[9] = { x: 0.5, y: 0.7 };
  lm[8] = { x: 0.5, y: 0.4 };
  lm[4] = { x: 0.5 + pinchDist, y: 0.4 };
  const tipY = open ? 0.35 : 0.8;   // punta lejos o cerca de la muñeca
  const pipY = 0.55;
  [[8, 6], [12, 10], [16, 14], [20, 18]].forEach(([t, p], i) => {
    lm[t] = { x: 0.4 + i * 0.05, y: tipY };
    lm[p] = { x: 0.4 + i * 0.05, y: pipY };
  });
  lm[8] = { x: 0.5, y: tipY };
  lm[4] = { x: 0.5 + pinchDist, y: tipY };
  return lm;
}

describe('pinch', () => {
  it('mide la distancia relativa al tamaño de la palma', () => {
    expect(pinchRatio(hand({ pinchDist: 0.2 }))).toBeCloseTo(1, 5);
  });
  it('se activa por debajo de 0.30 y no antes', () => {
    expect(updatePinch(hand({ pinchDist: 0.07 }), false)).toBe(false); // 0.35
    expect(updatePinch(hand({ pinchDist: 0.05 }), false)).toBe(true);  // 0.25
  });
  it('histéresis: una vez activo se mantiene hasta superar 0.50', () => {
    expect(updatePinch(hand({ pinchDist: 0.08 }), true)).toBe(true);   // 0.40 sigue
    expect(updatePinch(hand({ pinchDist: 0.12 }), true)).toBe(false);  // 0.60 se suelta
  });
});

describe('palma abierta', () => {
  it('detecta dedos extendidos', () => expect(isOpenPalm(hand({ open: true }))).toBe(true));
  it('no la detecta con el puño cerrado', () => expect(isOpenPalm(hand({ open: false }))).toBe(false));
});
