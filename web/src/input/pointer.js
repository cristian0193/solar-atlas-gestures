// Respaldo mouse / táctil sobre la vista 3D: arrastrar gira, rueda y dos dedos acercan/inclinan.
import { CFG } from '../config.js';
import { wrapAngle } from './mapping.js';

export class PointerControls {
  constructor(el, getModel) {
    this.el = el;
    this.getModel = getModel;
    this.pointers = new Map();
    this.pinch = null;
    this.lastMove = 0;
    this.dragging = false;
    el.addEventListener('pointerdown', (e) => this._down(e));
    el.addEventListener('pointermove', (e) => this._move(e));
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => this._up(e));
    el.addEventListener('wheel', (e) => {
      const m = this.getModel();
      if (!m) return;
      e.preventDefault();
      m.setUserScale(m.userScale * (e.deltaY < 0 ? CFG.WHEEL_STEP : 1 / CFG.WHEEL_STEP));
    }, { passive: false });
  }

  _pair() {
    const [a, b] = [...this.pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), ang: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
  }

  _down(e) {
    this.el.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.dragging = true;
    const m = this.getModel();
    if (m) { m.velYaw = 0; m.velPitch = 0; }
    if (this.pointers.size === 2 && m) {
      const { d, ang } = this._pair();
      this.pinch = { d0: Math.max(d, 1), s0: m.userScale, a0: ang, r0: m.roll };
    }
  }

  _move(e) {
    const p = this.pointers.get(e.pointerId);
    const m = this.getModel();
    if (!p || !m) return;
    const now = performance.now();
    const dt = Math.max((now - (this.lastMove || now - 16)) / 1000, 1 / 240);
    this.lastMove = now;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.pointers.size >= 2 && this.pinch) {
      const { d, ang } = this._pair();
      m.setUserScale(this.pinch.s0 * Math.pow(d / this.pinch.d0, CFG.TOUCH_ZOOM_SENS));
      m.roll = this.pinch.r0 - wrapAngle(ang - this.pinch.a0);
    } else if (this.pointers.size === 1) {
      m.drag(dx, dy, dt, this.el.getBoundingClientRect().height);
    }
  }

  _up(e) {
    this.pointers.delete(e.pointerId);
    this.pinch = null;
    const m = this.getModel();
    if (m && performance.now() - this.lastMove > 90) { m.velYaw = 0; m.velPitch = 0; }  // sin "lanzamiento" si se detuvo antes de soltar
    if (this.pointers.size === 0) this.dragging = false;
  }
}
