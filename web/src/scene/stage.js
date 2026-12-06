// Un único WebGLRenderer dibuja todas las vistas (tarjetas y detalle) sobre un <canvas> fijo por encima del DOM.
// Cada vista = {el, model}: se dibuja con viewport + scissor del rectángulo de su elemento.
import { OrthographicCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { CFG } from '../config.js';
import { setMaxAnisotropy } from './planetModel.js';

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = false;
    setMaxAnisotropy(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    this.views = new Set();
    this.camera = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -10, 10);
    this.camera.position.z = 5;
    this.scene = new Scene();
    this.last = performance.now();
    this.running = false;
    this.listeners = [];
    this.fps = 0;
    this._frames = 0;
    this._fpsT = this.last;
    this._resize();
    window.addEventListener('resize', () => this._resize());
    document.addEventListener('visibilitychange', () => {
      this.last = performance.now();
      if (!document.hidden) this.start();
    });
  }

  addView(view) { this.views.add(view); this.scene.add(view.model.group); return view; }
  removeView(view) { this.views.delete(view); this.scene.remove(view.model.group); }
  onFrame(fn) { this.listeners.push(fn); }

  _resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.w, this.h, false);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _loop(now) {
    if (document.hidden) { this.running = false; return; }
    const dt = Math.min(CFG.MAX_DT, (now - this.last) / 1000);
    this.last = now;
    this._frames++;
    if (now - this._fpsT >= 1000) { this.fps = (this._frames * 1000) / (now - this._fpsT); this._frames = 0; this._fpsT = now; }

    for (const fn of this.listeners) fn(dt);

    const r = this.renderer;
    r.setScissorTest(false);
    r.clear();
    r.setScissorTest(true);
    for (const view of this.views) {
      if (!view.visible?.()) continue;
      const rect = view.el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2 || rect.bottom < 0 || rect.top > this.h || rect.right < 0 || rect.left > this.w) continue;
      const x = rect.left, y = this.h - rect.bottom;       // WebGL cuenta Y desde abajo
      r.setViewport(x, y, rect.width, rect.height);
      r.setScissor(x, y, rect.width, rect.height);
      const aspect = rect.width / rect.height;
      this.camera.left = -aspect / 2; this.camera.right = aspect / 2;
      this.camera.updateProjectionMatrix();
      // solo el modelo de esta vista es visible en este pase
      for (const v of this.views) v.model.group.visible = v === view;
      r.render(this.scene, this.camera);
    }
    requestAnimationFrame((t) => this._loop(t));
  }
}
