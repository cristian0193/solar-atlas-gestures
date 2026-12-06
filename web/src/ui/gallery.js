// Galería: 9 tarjetas de cristal; cada una tiene una ranura donde Three.js dibuja el cuerpo girando.
import { CFG } from '../config.js';
import { THEME } from '../data/theme.js';
import { PlanetModel } from '../scene/planetModel.js';
import { $, esc, inRect } from './dom.js';

const shortDistance = (s) => s.replace('millones km', 'M km').replace('Centro del sistema', 'Centro');

export class Gallery {
  constructor({ planets, stage, isVisible, onOpen }) {
    this.planets = planets;
    this.cards = [];
    this.grid = $('grid');
    planets.forEach((info, i) => {
      const th = THEME[info.name];
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'card';
      el.style.setProperty('--accent', th.accent);
      el.style.setProperty('--i', i);
      el.setAttribute('aria-label', `${info.name}: abrir vista 3D`);
      el.innerHTML = `
        <span class="card__slot"></span>
        <span class="card__body">
          <span class="card__eyebrow">${esc(info.tipo)}</span>
          <span class="card__name">${esc(info.name)}</span>
          <span class="card__chips">
            <span class="chip"><b>Ø</b>${esc(info.fisicos['Diámetro'])}</span>
            <span class="chip"><b>☀</b>${esc(shortDistance(info.movimiento['Distancia al Sol']))}</span>
          </span>
        </span>
        <span class="card__bar"><i></i></span>
        <span class="card__count"></span>`;
      this.grid.appendChild(el);
      const slot = el.querySelector('.card__slot');
      const model = new PlanetModel({ id: th.id, accent: th.accent, spin: th.spin, ring: !!th.ring, isSun: info.name === 'Sol', diameter: th.card, maxScale: th.maxScale });
      stage.addView({ el: slot, model, visible: isVisible });
      const card = { el, slot, model, count: el.querySelector('.card__count'), p: -1, hand: false, text: '' };
      el.addEventListener('click', () => onOpen(i));
      this.cards.push(card);
    });
    this.grid.addEventListener('keydown', (e) => this._keys(e));
  }

  _keys(e) {
    const i = this.cards.findIndex((c) => c.el === document.activeElement);
    if (i < 0) return;
    const cols = getComputedStyle(this.grid).gridTemplateColumns.split(' ').length;
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (!d) return;
    e.preventDefault();
    this.cards[Math.max(0, Math.min(this.cards.length - 1, i + d))].el.focus();
  }

  /** Índice de la tarjeta bajo un punto de pantalla (o null). */
  hit(x, y) {
    const i = this.cards.findIndex((c) => inRect(c.el.getBoundingClientRect(), x, y));
    return i < 0 ? null : i;
  }

  /** hover: índice bajo la mano (o null); progress: 0..1 de la tarjeta en permanencia (target). */
  frame(dt, { usingHand, hover, target, progress }) {
    this.cards.forEach((c, i) => {
      const handOver = usingHand && hover === i;
      const hovered = handOver || (!usingHand && (c.el.matches(':hover') || c.el.matches(':focus-visible')));
      if (handOver !== c.hand) { c.hand = handOver; c.el.classList.toggle('is-hover', handOver); }
      const p = target === i ? Math.round(progress * 100) / 100 : 0;
      if (p !== c.p) {
        c.p = p;
        c.el.style.setProperty('--p', p);
        c.el.classList.toggle('is-dwell', p > 0);
        const text = p > 0 ? `Abriendo en ${Math.max(1, Math.ceil(CFG.OPEN_SECONDS * (1 - p)))} s` : '';
        if (text !== c.text) { c.text = text; c.count.textContent = text; }
      }
      c.model.step(dt, false, hovered ? CFG.HOVER_SCALE : 1);
    });
  }
}
