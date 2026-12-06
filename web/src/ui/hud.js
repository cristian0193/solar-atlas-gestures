// Barra superior: estado, ayuda, pantalla completa y avisos.
import { CAM_STATE } from '../vision/handTracker.js';
import { $ } from './dom.js';

let toastTimer = 0;
export function toast(msg, ms = 4200) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), ms);
}

export const CAM_MESSAGES = {
  [CAM_STATE.DENIED]: 'Permiso de cámara denegado. Actívalo desde el candado de la barra de direcciones o usa mouse / táctil.',
  [CAM_STATE.NOCAM]: 'No se encontró ninguna cámara. Puedes usar mouse / táctil.',
  [CAM_STATE.UNSUPPORTED]: 'La cámara requiere HTTPS o localhost. Puedes usar mouse / táctil.',
  [CAM_STATE.ERROR]: 'No se pudo iniciar la cámara. Puedes usar mouse / táctil.',
};

export class Hud {
  constructor({ tracker, stage }) {
    this.tracker = tracker;
    this.stage = stage;
    this.statusEl = $('status');
    this.textEl = $('status-text');
    this.mode = 'idle';               // 'idle' | 'pointer'
    this.debug = new URLSearchParams(location.search).has('debug');
    if (this.debug) {
      this.dbg = Object.assign(document.createElement('div'), { id: 'debug' });
      this.dbg.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:90;font:12px monospace;color:#9fe;background:#000a;padding:4px 8px;border-radius:6px;pointer-events:none';
      document.body.appendChild(this.dbg);
    }
    $('btn-help').addEventListener('click', () => $('help').showModal());
    $('help').addEventListener('click', (e) => { if (e.target === $('help')) $('help').close(); });
    $('help-gestures').innerHTML = $('gestures').innerHTML;
    const fs = $('btn-fullscreen');
    if (!document.documentElement.requestFullscreen) fs.hidden = true;
    fs.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
    tracker.addEventListener('state', () => this.refresh());
    setInterval(() => this.refresh(), 500);
    this.refresh();
  }

  refresh() {
    const t = this.tracker;
    let tone = 'idle', text = this.mode === 'pointer' ? 'Mouse / táctil' : 'Sin cámara';
    if (t.state === CAM_STATE.LOADING) { tone = 'loading'; text = 'Iniciando cámara…'; }
    else if (t.state === CAM_STATE.ON) {
      tone = 'on';
      const n = t.hands.length;
      text = `Cámara activa · ${n === 0 ? 'sin manos' : n === 1 ? '1 mano' : '2 manos'}`;
    } else if (t.state !== CAM_STATE.OFF) { tone = 'error'; text = t.state === CAM_STATE.DENIED ? 'Permiso denegado' : 'Cámara no disponible'; }
    this.statusEl.dataset.tone = tone;
    if (this.textEl.textContent !== text) this.textEl.textContent = text;
    const cam = $('btn-camera');
    cam.setAttribute('aria-pressed', String(t.state === CAM_STATE.ON));
    cam.title = t.state === CAM_STATE.ON ? 'Apagar cámara' : 'Activar cámara';
    if (this.dbg) this.dbg.textContent = `render ${this.stage.fps.toFixed(0)} fps · manos ${t.fps.toFixed(0)} fps · ${t.hands.length} mano(s)`;
  }
}
