// Lógica de interacción pura (sin DOM): permanencia (dwell) y manipulación con gestos.
import { CFG } from './config.js';
import { wrapAngle } from './input/mapping.js';

/**
 * Permanencia sobre un objetivo. Con tolerancia a salidas breves ("gracia") y "armado":
 * tras disparar hay que sacar el cursor de todos los objetivos antes de poder volver a empezar.
 */
export class DwellTracker {
  constructor({ grace = CFG.GRACE_SECONDS } = {}) {
    this.grace = grace;
    this.reset();
    this.armed = true;
  }

  reset() {
    this.target = null;
    this.time = 0;
    this.graceTime = 0;
  }

  disarm() {
    this.armed = false;
    this.reset();
  }

  /**
   * @param dt segundos
   * @param hover id del objetivo bajo el cursor (o null)
   * @param seconds permanencia necesaria para ese objetivo
   * @returns {{target, progress, fired}} fired = id si se completó la permanencia en este paso
   */
  update(dt, hover, seconds) {
    if (hover === null) this.armed = true;
    if (!this.armed || hover === null) {
      if (this.target !== null) {
        this.graceTime += dt;
        if (this.graceTime > this.grace) this.reset();
      }
    } else if (hover === this.target) {
      this.time += dt;
      this.graceTime = 0;
    } else {
      this.target = hover;
      this.time = 0;
      this.graceTime = 0;
    }
    const progress = this.target !== null && seconds > 0 ? Math.min(1, this.time / seconds) : 0;
    let fired = null;
    if (this.target !== null && this.time >= seconds) {
      fired = this.target;
      this.disarm();
    }
    return { target: this.target, progress, fired };
  }
}

/**
 * Gestos en la vista de detalle con una o dos manos:
 *  - una mano en pellizco: gira el planeta (aunque la otra mano esté a la vista sin pellizcar)
 *  - dos manos en pellizco: zoom (distancia) e inclinación (ángulo de la línea entre manos)
 *  - palma abierta sostenida (sin pellizcar): pide volver
 * `hands`: [{x, y, pinch, openPalm}] en píxeles de pantalla.
 * `model`: {userScale, roll, setUserScale(s), drag(dx, dy, dt, viewHeight)}
 */
export class ManipulationController {
  constructor() {
    this.last = null;
    this.zoom = null;
    this.palm = 0;
  }

  reset() {
    this.last = null;
    this.zoom = null;
    this.palm = 0;
  }

  update(dt, hands, viewHeight, model, { blocked = false } = {}) {
    const pinching = hands.filter((h) => h.pinch);
    let dragging = false;
    let back = false;

    if (pinching.length >= 2) {
      const [a, b] = pinching;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      if (!this.zoom) this.zoom = { d0: Math.max(d, 1), s0: model.userScale, a0: ang, r0: model.roll };
      model.setUserScale(this.zoom.s0 * Math.pow(d / this.zoom.d0, CFG.ZOOM_SENS));
      model.roll = this.zoom.r0 - CFG.ROLL_SENS * wrapAngle(ang - this.zoom.a0);
      this.last = null;
      dragging = true;
    } else {
      this.zoom = null;
      if (pinching.length === 1 && !blocked) {
        const p = pinching[0];
        if (this.last) model.drag(p.x - this.last.x, p.y - this.last.y, dt, viewHeight);
        this.last = { x: p.x, y: p.y };
        dragging = true;
      } else {
        this.last = null;
      }
    }

    const palmOpen = pinching.length === 0 && hands.some((h) => h.openPalm && !h.pinch);
    this.palm = palmOpen ? this.palm + dt : 0;
    if (this.palm >= CFG.PALM_SECONDS) {
      back = true;
      this.palm = 0;
    }
    return { dragging, back, palmProgress: Math.min(1, this.palm / CFG.PALM_SECONDS) };
  }
}
