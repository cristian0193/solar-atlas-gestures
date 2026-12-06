// Miniatura de cristal con la cámara (espejada) y los puntos de la mano.
import { $ } from './dom.js';

export class CameraPreview {
  constructor() {
    this.el = $('camera-preview');
    this.toggle = $('preview-toggle');
    this.view = 'welcome';
    this.collapsed = window.innerWidth < 640;
    this._apply();
    this.toggle.addEventListener('click', () => { this.collapsed = !this.collapsed; this._apply(); });
    window.addEventListener('resize', () => this.place());
  }

  _apply() {
    this.el.classList.toggle('is-collapsed', this.collapsed);
    this.toggle.setAttribute('aria-label', this.collapsed ? 'Mostrar vista previa' : 'Ocultar vista previa');
    this.toggle.textContent = this.collapsed ? '' : '−';
    this.place();
  }

  show(on) {
    this.el.hidden = !on;
    if (on) this.place();
  }

  setView(view) { this.view = view; this.place(); }

  place() {
    const w = this.collapsed ? 44 : window.innerWidth < 640 ? 132 : 208;
    const h = this.collapsed ? 44 : (w * 3) / 4;
    let x, y;
    if (this.view === 'detail') {
      const r = $('detail-stage').getBoundingClientRect();
      x = r.right - w - 12;
      y = Math.max(r.top, 0) + 12;
    } else {
      x = window.innerWidth - w - 16;
      y = window.innerHeight - h - 16;
    }
    this.el.style.setProperty('--x', `${Math.round(x)}px`);
    this.el.style.setProperty('--y', `${Math.round(y)}px`);
  }
}
