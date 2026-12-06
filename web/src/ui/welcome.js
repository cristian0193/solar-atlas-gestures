// Pantalla de bienvenida: planeta decorativo y estado de carga / errores del permiso de cámara.
import { THEME } from '../data/theme.js';
import { PlanetModel } from '../scene/planetModel.js';
import { $ } from './dom.js';

export class Welcome {
  constructor({ stage, isVisible }) {
    const th = THEME.Tierra;
    this.model = new PlanetModel({ id: th.id, accent: th.accent, spin: 9, diameter: 0.78, textureSize: '2k' });
    stage.addView({ el: $('hero-planet'), model: this.model, visible: isVisible });
    this.box = $('welcome-status');
    this.bar = $('welcome-progress');
    this.msg = $('welcome-message');
    this.btn = $('start-camera');
  }

  frame(dt) { this.model.step(dt, false); }

  loading(p = 0) {
    this.box.hidden = false;
    this.box.dataset.tone = 'loading';
    this.bar.style.width = `${Math.round(p * 100)}%`;
    this.msg.textContent = p < 0.4 ? 'Solicitando la cámara y preparando el detector de manos…' : 'Cargando el modelo de manos (solo la primera vez)…';
    this.btn.disabled = true;
  }

  error(text) {
    this.box.hidden = false;
    this.box.dataset.tone = 'error';
    this.msg.textContent = text;
    this.btn.disabled = false;
    this.btn.lastChild.textContent = ' Reintentar cámara';
  }

  reset() { this.box.hidden = true; this.btn.disabled = false; }
}
