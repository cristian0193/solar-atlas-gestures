// Cámara + MediaPipe HandLandmarker (WASM) -> manos suavizadas con pellizco y palma abierta.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { CFG } from '../config.js';
import { INDEX_TIP, isOpenPalm, updatePinch } from './gestures.js';

const BASE = import.meta.env.BASE_URL;            // './' en producción
const MODEL_URL = `${BASE}models/hand_landmarker.task`;
const WASM_URL = `${BASE}wasm`;

export const CAM_STATE = {
  OFF: 'off', LOADING: 'loading', ON: 'on', DENIED: 'denied', NOCAM: 'nocam', UNSUPPORTED: 'unsupported', ERROR: 'error',
};

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

export class HandTracker extends EventTarget {
  constructor({ video, overlay }) {
    super();
    this.video = video;
    this.overlay = overlay;
    this.octx = overlay.getContext('2d');
    this.state = CAM_STATE.OFF;
    this.fps = 0;
    this.hands = [];             // [{x, y, pinch, openPalm}] x,y en 0..1 (espejadas: 0 = izquierda de la pantalla)
    this._slots = [];            // estado por mano (suavizado y pellizco), emparejado por cercanía
    this._landmarker = null;
    this._stream = null;
    this._running = false;
    this._lastVideoTime = -1;
    this._frames = 0;
    this._fpsT = performance.now();
    this._sim = null;
  }

  setState(state, detail = '') {
    this.state = state;
    this.dispatchEvent(new CustomEvent('state', { detail: { state, message: detail } }));
  }

  /** Descarga WASM + modelo (con respaldo GPU -> CPU). */
  async load(onProgress = () => {}) {
    if (this._landmarker) return;
    onProgress(0.1);
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    onProgress(0.4);
    const make = (delegate) => HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minTrackingConfidence: 0.5,
    });
    try {
      this._landmarker = await make('GPU');
    } catch (err) {
      console.warn('[hands] GPU no disponible, usando CPU', err);
      this._landmarker = await make('CPU');
    }
    onProgress(1);
  }

  /** Pide la cámara y arranca la detección. Debe llamarse desde un gesto del usuario (clic). */
  async start(onProgress) {
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      this.setState(CAM_STATE.UNSUPPORTED, 'La cámara solo está disponible en HTTPS o en localhost.');
      return false;
    }
    this.setState(CAM_STATE.LOADING);
    try {
      this._stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } },
      });
    } catch (err) {
      const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError';
      const missing = err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError';
      this.setState(denied ? CAM_STATE.DENIED : missing ? CAM_STATE.NOCAM : CAM_STATE.ERROR, err?.message || '');
      return false;
    }
    try {
      await this.load(onProgress);
    } catch (err) {
      console.error(err);
      this._releaseStream();
      this.setState(CAM_STATE.ERROR, 'No se pudo cargar el modelo de detección de manos.');
      return false;
    }
    this.video.srcObject = this._stream;
    await this.video.play().catch(() => {});
    this._running = true;
    this.setState(CAM_STATE.ON);
    this._schedule();
    return true;
  }

  stop() {
    this._running = false;
    this._releaseStream();
    this.hands = [];
    this._slots = [];
    this.fps = 0;
    this.octx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    if (this.state !== CAM_STATE.OFF) this.setState(CAM_STATE.OFF);
  }

  _releaseStream() {
    this._stream?.getTracks().forEach((t) => t.stop());
    this._stream = null;
    this.video.srcObject = null;
  }

  _schedule() {
    if (!this._running) return;
    if ('requestVideoFrameCallback' in this.video) this.video.requestVideoFrameCallback(() => this._tick());
    else requestAnimationFrame(() => this._tick());
  }

  _tick() {
    if (!this._running) return;
    const v = this.video;
    if (v.readyState >= 2 && v.currentTime !== this._lastVideoTime) {
      this._lastVideoTime = v.currentTime;
      try {
        const res = this._landmarker.detectForVideo(v, performance.now());
        this._ingest(res.landmarks || []);
      } catch (err) {
        console.warn('[hands] error de detección', err);
      }
      this._countFps();
    }
    this._schedule();
  }

  _countFps() {
    this._frames++;
    const now = performance.now();
    if (now - this._fpsT >= 1000) {
      this.fps = (this._frames * 1000) / (now - this._fpsT);
      this._frames = 0;
      this._fpsT = now;
    }
  }

  /** Suaviza, empareja con las manos del cuadro anterior (por cercanía) y calcula gestos. */
  _ingest(landmarkSets) {
    const prev = this._slots;
    const used = new Set();
    const next = [];
    for (const lm of landmarkSets) {
      const tip = lm[INDEX_TIP];
      const rx = 1 - tip.x, ry = tip.y;          // espejo horizontal
      let best = -1, bestD = 0.3;
      prev.forEach((s, i) => {
        if (used.has(i)) return;
        const d = Math.hypot(s.x - rx, s.y - ry);
        if (d < bestD) { bestD = d; best = i; }
      });
      const slot = best >= 0 ? prev[best] : { x: rx, y: ry, pinch: false };
      if (best >= 0) used.add(best);
      slot.x += (rx - slot.x) * CFG.SMOOTH;
      slot.y += (ry - slot.y) * CFG.SMOOTH;
      slot.pinch = updatePinch(lm, slot.pinch);
      slot.openPalm = isOpenPalm(lm);
      slot.lm = lm;
      next.push(slot);
    }
    this._slots = next;
    this.hands = next.map(({ x, y, pinch, openPalm }) => ({ x, y, pinch, openPalm }));
    this._drawOverlay(next);
  }

  _drawOverlay(slots) {
    const c = this.octx, { width: w, height: h } = this.overlay;
    c.clearRect(0, 0, w, h);
    for (const s of slots) {
      const col = s.pinch ? '#ffc857' : '#6ee7ff';
      c.strokeStyle = col + 'aa';
      c.lineWidth = 2;
      c.beginPath();
      for (const [a, b] of CONNECTIONS) {
        c.moveTo(s.lm[a].x * w, s.lm[a].y * h);
        c.lineTo(s.lm[b].x * w, s.lm[b].y * h);
      }
      c.stroke();
      c.fillStyle = col;
      for (const p of s.lm) {
        c.beginPath();
        c.arc(p.x * w, p.y * h, 2.6, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  /** Solo para pruebas (`?sim=1`): fija manos sin cámara. x,y en 0..1 (ya espejadas). */
  injectHands(hands) {
    this.hands = hands.map((h) => ({ pinch: false, openPalm: false, ...h }));
  }
}
