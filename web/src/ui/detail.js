// Vista de detalle: planeta grande manipulable + ficha organizada (mosaico, secciones y curiosidades).
import { CFG } from '../config.js';
import { THEME } from '../data/theme.js';
import { ManipulationController } from '../interaction.js';
import { PointerControls } from '../input/pointer.js';
import { PlanetModel } from '../scene/planetModel.js';
import { $, esc, inRect, reducedMotion } from './dom.js';

const SECTIONS = [['fisicos', 'Datos físicos'], ['movimiento', 'Movimiento'], ['ambiente', 'Ambiente']];
const nf = (decimals) => new Intl.NumberFormat('es-ES', { useGrouping: 'always', minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** Anima el primer número de un texto como "12.756 km" (formato es-ES). */
function countUp(el, text) {
  const m = text.match(/^(-?[\d.]+(?:,\d+)?)(.*)$/);
  if (!m || reducedMotion()) { el.textContent = text; return; }
  const decimals = m[1].includes(',') ? m[1].split(',')[1].length : 0;
  const target = parseFloat(m[1].replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(target)) { el.textContent = text; return; }
  const fmt = nf(decimals), t0 = performance.now(), dur = 700;
  const tick = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt.format(target * e) + m[2];
    if (k < 1 && el.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export class Detail {
  constructor({ planets, stage, isVisible, onBack, onNavigate }) {
    this.planets = planets;
    this.stage = stage;
    this.isVisible = isVisible;
    this.onBack = onBack;
    this.onNavigate = onNavigate;
    this.view = null;
    this.model = null;
    this.index = 0;
    this.manip = new ManipulationController();
    this.viewEl = $('detail-view');
    this.targets = { back: $('back'), prev: $('prev'), next: $('next') };
    this.pointer = new PointerControls(this.viewEl, () => this.model);
    this.state = { back: -1, prev: -1, next: -1 };
    $('back').addEventListener('click', onBack);
    $('prev').addEventListener('click', () => onNavigate(-1));
    $('next').addEventListener('click', () => onNavigate(1));
  }

  open(index) {
    this.close();
    this.index = index;
    const info = this.planets[index], th = THEME[info.name];
    this.model = new PlanetModel({
      id: th.id, accent: th.accent, spin: 0, ring: !!th.ring, isSun: info.name === 'Sol',
      diameter: th.ring ? 0.3 : (th.detail ?? 0.62), maxScale: th.maxScale,
    });
    this.view = this.stage.addView({ el: this.viewEl, model: this.model, visible: this.isVisible });
    this.model.ready.then(() => this.model?.upgradeTexture('2k'));
    this.manip.reset();
    for (const k of Object.keys(this.state)) this._progress(k, 0);
    const n = this.planets.length;
    $('prev').querySelector('span').textContent = this.planets[(index - 1 + n) % n].name;
    $('next').querySelector('span').textContent = this.planets[(index + 1) % n].name;
    for (const id of ['detail-stage', 'detail-panel']) $(id).style.setProperty('--accent', th.accent);
    this._renderPanel(info);
  }

  close() {
    if (this.view) { this.stage.removeView(this.view); this.model.dispose(); this.view = this.model = null; }
  }

  _renderPanel(info) {
    const strip = (s) => s.replace(/\s*\(.*\)\s*$/, '');
    const tiles = [
      ['Diámetro', info.fisicos['Diámetro']], ['Gravedad', info.fisicos['Gravedad']],
      ['Duración del año', strip(info.movimiento['Año'])], ['Lunas', strip(info.ambiente['Lunas'])],
    ];
    const groups = SECTIONS.map(([key, title]) => `
      <section class="group"><h2>${title}</h2><dl class="rows">
        ${Object.entries(info[key]).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}
      </dl></section>`).join('');
    const panel = $('detail-panel');
    panel.innerHTML = `
      <header><span class="panel__eyebrow">${esc(info.tipo)}</span><h1 class="panel__name" id="detail-name">${esc(info.name)}</h1><p class="panel__summary">${esc(info.resumen)}</p></header>
      <div class="tiles">${tiles.map(([l, v], i) => `<div class="tile" style="--i:${i}"><b data-v="${esc(v)}">${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>
      ${groups}
      <section class="group"><h2>Curiosidades</h2><ul class="facts">${info.curiosidades.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></section>`;
    panel.scrollTop = 0;
    panel.querySelectorAll('.tile b').forEach((b) => countUp(b, b.dataset.v));
  }

  _progress(id, p) {
    p = Math.round(p * 100) / 100;
    if (this.state[id] === p) return;
    this.state[id] = p;
    this.targets[id].style.setProperty('--p', p);
  }

  hit(x, y) {
    return Object.keys(this.targets).find((k) => inRect(this.targets[k].getBoundingClientRect(), x, y)) ?? null;
  }

  frame(dt, { hands, usingHand, hover, target, progress }) {
    if (!this.model) return { back: false };
    const rect = this.viewEl.getBoundingClientRect();
    for (const k of Object.keys(this.targets)) {
      this._progress(k, target === k ? progress : 0);
      this.targets[k].classList.toggle('is-hover', usingHand && hover === k);
    }
    const res = this.manip.update(dt, usingHand ? hands : [], rect.height, this.model, { blocked: hover !== null });
    if (usingHand && res.palmProgress > 0) this._progress('back', Math.max(this.state.back, res.palmProgress));
    this.model.step(dt, res.dragging || this.pointer.dragging);
    return res;
  }
}
