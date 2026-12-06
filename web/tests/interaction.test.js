import { describe, expect, it } from 'vitest';
import { DwellTracker, ManipulationController } from '../src/interaction.js';
import { mapHandToScreen, wrapAngle } from '../src/input/mapping.js';
import { CFG } from '../src/config.js';

const run = (tracker, steps, dt, hover, seconds = 2) => {
  let last, fired = null;
  for (let i = 0; i < steps; i++) {
    last = tracker.update(dt, hover, seconds);
    if (last.fired) fired = last.fired;      // "fired" solo es verdadero en el paso exacto
  }
  return { ...last, fired };
};

describe('DwellTracker', () => {
  it('dispara tras 2 s sobre el mismo objetivo', () => {
    const t = new DwellTracker();
    expect(run(t, 59, 1 / 30, 'tierra').fired).toBe(null);
    expect(run(t, 3, 1 / 30, 'tierra').fired).toBe('tierra');
  });
  it('tolera salir menos de 0.3 s', () => {
    const t = new DwellTracker();
    run(t, 30, 1 / 30, 'marte');                 // 1 s
    run(t, 6, 1 / 30, null);                     // 0.2 s fuera
    const r = run(t, 31, 1 / 30, 'marte');       // +1.03 s
    expect(r.fired).toBe('marte');
  });
  it('reinicia si sale más de 0.3 s', () => {
    const t = new DwellTracker();
    run(t, 30, 1 / 30, 'marte');
    run(t, 12, 1 / 30, null);                    // 0.4 s fuera
    expect(run(t, 5, 1 / 30, 'marte').progress).toBeLessThan(0.2);
  });
  it('reinicia al cambiar de objetivo', () => {
    const t = new DwellTracker();
    run(t, 50, 1 / 30, 'marte');
    expect(run(t, 3, 1 / 30, 'venus').progress).toBeLessThan(0.1);
  });
  it('tras disparar exige salir de los objetivos antes de reabrir (armado)', () => {
    const t = new DwellTracker();
    run(t, 70, 1 / 30, 'tierra');                // dispara
    expect(run(t, 120, 1 / 30, 'tierra').fired).toBe(null);
    run(t, 2, 1 / 30, null);                     // sale
    expect(run(t, 62, 1 / 30, 'tierra').fired).toBe('tierra');
  });
});

describe('ManipulationController', () => {
  const makeModel = () => ({
    userScale: 1, roll: 0, drags: [],
    setUserScale(s) { this.userScale = s; },
    drag(dx, dy) { this.drags.push([dx, dy]); },
  });
  const H = (x, y, pinch = true, openPalm = false) => ({ x, y, pinch, openPalm });

  it('gira con la mano que pellizca aunque la otra esté a la vista', () => {
    const c = new ManipulationController(); const m = makeModel();
    c.update(0.016, [H(100, 100), H(500, 300, false)], 800, m);
    const r = c.update(0.016, [H(120, 100), H(500, 300, false)], 800, m);
    expect(r.dragging).toBe(true);
    expect(m.drags.at(-1)).toEqual([20, 0]);
  });
  it('zoom con dos manos usa el exponente ZOOM_SENS', () => {
    const c = new ManipulationController(); const m = makeModel();
    c.update(0.016, [H(300, 400), H(500, 400)], 800, m);       // d0 = 200
    c.update(0.016, [H(200, 400), H(600, 400)], 800, m);       // d = 400
    expect(m.userScale).toBeCloseTo(Math.pow(2, CFG.ZOOM_SENS), 5);
  });
  it('palma abierta 1 s pide volver; pellizcar lo cancela', () => {
    const c = new ManipulationController(); const m = makeModel();
    let back = false;
    for (let i = 0; i < 70; i++) back = c.update(1 / 60, [H(400, 300, false, true)], 800, m).back || back;
    expect(back).toBe(true);
    const c2 = new ManipulationController(); back = false;
    for (let i = 0; i < 70; i++) back = c2.update(1 / 60, [H(400, 300, true, true)], 800, m).back || back;
    expect(back).toBe(false);
  });
});

describe('mapeo de la mano', () => {
  it('llega a los bordes gracias a la zona muerta', () => {
    expect(mapHandToScreen(0.08, 0.08, 1000, 500)).toEqual({ x: 0, y: 0 });
    expect(mapHandToScreen(0.92, 0.92, 1000, 500)).toEqual({ x: 1000, y: 500 });
    expect(mapHandToScreen(0.5, 0.5, 1000, 500)).toEqual({ x: 500, y: 250 });
  });
  it('acota fuera de rango', () => {
    expect(mapHandToScreen(-1, 2, 1000, 500)).toEqual({ x: 0, y: 500 });
  });
  it('wrapAngle devuelve el camino más corto', () => {
    expect(wrapAngle(350)).toBeCloseTo(-10);
    expect(wrapAngle(-190)).toBeCloseTo(170);
  });
});
