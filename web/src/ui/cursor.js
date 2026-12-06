// Cursor luminoso de la mano con anillo de progreso para la permanencia.
import { $ } from './dom.js';

export class HandCursor {
  constructor() {
    this.el = $('cursor');
    this.shown = false;
    this._p = -1;
    this._pinch = false;
  }

  hide() {
    if (!this.shown) return;
    this.shown = false;
    this.el.hidden = true;
  }

  update(x, y, pinch, progress) {
    if (!this.shown) { this.shown = true; this.el.hidden = false; }
    this.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    if (pinch !== this._pinch) { this._pinch = pinch; this.el.classList.toggle('is-pinch', pinch); }
    const p = Math.round(progress * 200) / 200;
    if (p !== this._p) { this._p = p; this.el.style.setProperty('--p', p); }
  }
}
