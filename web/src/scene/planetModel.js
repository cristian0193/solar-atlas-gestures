// Planeta 3D: esfera de alta resolución con textura, luz fija, brillo de borde (Fresnel) y anillo de Saturno.
// Orientación acumulada con cuaterniones (giro tipo "trackball" sin bloqueo de cardán) + inercia.
import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, Group, LinearFilter, Mesh, MeshBasicMaterial, Quaternion,
  RingGeometry, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Texture,
  TextureLoader, Vector3,
} from 'three';
import { CFG } from '../config.js';

const BASE = import.meta.env.BASE_URL;
const loader = new TextureLoader();
const cache = new Map();
let maxAnisotropy = 8;
export const setMaxAnisotropy = (n) => { maxAnisotropy = n; };

/** Carga (con caché) la textura de un cuerpo en la resolución indicada ('1k' | '2k'). */
export function loadPlanetTexture(id, size = '1k') {
  const key = `${id}-${size}`;
  if (!cache.has(key)) {
    cache.set(key, new Promise((resolve, reject) => {
      loader.load(`${BASE}textures/${key}.webp`, (tex) => {
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = maxAnisotropy;
        tex.minFilter = LinearFilter;
        tex.generateMipmaps = true;
        resolve(tex);
      }, undefined, reject);
    }));
  }
  return cache.get(key);
}

const VERT = /* glsl */`
  varying vec2 vUv;
  varying vec3 vN;
  void main() {
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Luz direccional fija (arriba-izquierda-delante), ambiente + difusa y brillo de borde del color de acento.
const FRAG = /* glsl */`
  uniform sampler2D map;
  uniform vec3 uRim;
  uniform float uRimPower;
  varying vec2 vUv;
  varying vec3 vN;
  void main() {
    vec3 N = normalize(vN);
    vec3 L = normalize(vec3(-0.5, 0.6, 0.8));
    float d = max(dot(N, L), 0.0);
    vec3 albedo = texture2D(map, vUv).rgb;
    vec3 lit = albedo * (0.34 + 1.05 * d);
    float fres = pow(1.0 - max(N.z, 0.0), uRimPower);
    lit += uRim * fres * (0.25 + 0.9 * d);
    gl_FragColor = vec4(lit, 1.0);
    #include <colorspace_fragment>
  }`;

let glowTexture = null;
function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,200,110,0.95)');
  grad.addColorStop(0.35, 'rgba(255,150,60,0.45)');
  grad.addColorStop(1, 'rgba(255,100,20,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  glowTexture = new CanvasTexture(c);
  glowTexture.colorSpace = SRGBColorSpace;
  return glowTexture;
}

/** Textura procedural de los anillos de Saturno (bandas con división de Cassini), sin descargas. */
let ringTexture = null;
function getRingTexture() {
  if (ringTexture) return ringTexture;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 4;
  const g = c.getContext('2d');
  const img = g.createImageData(1024, 4);
  for (let x = 0; x < 1024; x++) {
    const t = x / 1023;
    let a = 0.55 + 0.25 * Math.sin(t * 61) * Math.sin(t * 17 + 1) + 0.15 * Math.sin(t * 190);
    if (t < 0.08) a *= t / 0.08;                         // borde interior difuso
    if (t > 0.93) a *= (1 - t) / 0.07;                   // borde exterior difuso
    if (t > 0.58 && t < 0.64) a *= 0.12;                 // división de Cassini
    if (t < 0.12) a *= 0.45;                             // anillo C tenue
    a = Math.max(0, Math.min(1, a));
    const shade = 200 + 40 * Math.sin(t * 33);
    for (let y = 0; y < 4; y++) {
      const i = (y * 1024 + x) * 4;
      img.data[i] = shade; img.data[i + 1] = shade * 0.92; img.data[i + 2] = shade * 0.76; img.data[i + 3] = a * 235;
    }
  }
  g.putImageData(img, 0, 0);
  ringTexture = new CanvasTexture(c);
  ringTexture.colorSpace = SRGBColorSpace;
  return ringTexture;
}

function makeRing(inner, outer) {
  const geo = new RingGeometry(inner, outer, 160, 1);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {            // u = posición radial (0 interior .. 1 exterior)
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - inner) / (outer - inner), 0.5);
  }
  geo.rotateX(-Math.PI / 2);                       // el anillo queda en el plano ecuatorial
  const mat = new MeshBasicMaterial({ map: getRingTexture(), transparent: true, side: DoubleSide, depthWrite: false });
  return new Mesh(geo, mat);
}

export class PlanetModel {
  /**
   * @param {object} opts {id, accent, spin, ring, isSun, minScale, maxScale, textureSize}
   * El grupo mide 1 unidad = alto de la vista; `diameter` es la fracción del alto que ocupa el planeta.
   */
  constructor({ id, accent = '#ffffff', spin = 10, ring = false, isSun = false, diameter = 0.7,
    minScale = CFG.MIN_SCALE, maxScale = CFG.MAX_SCALE, textureSize = '1k' }) {
    this.id = id;
    this.spin = spin;
    this.diameter = diameter;
    this.minScale = minScale;
    this.maxScale = maxScale;
    this.userScale = 1;
    this.roll = 0;                                  // grados, alrededor del eje de la pantalla
    this.orient = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (CFG.DEFAULT_PITCH * Math.PI) / 180);
    this.velYaw = 0; this.velPitch = 0;             // °/s alrededor de los ejes de pantalla
    this.sizeMult = 1;
    this.currentScale = diameter;
    this.appear = 0;                                // 0..1 animación de entrada
    this.isSun = isSun;

    this.group = new Group();
    this.tilt = new Group();                        // orientación del usuario (arrastre, inclinación)
    this.group.add(this.tilt);

    const geo = new SphereGeometry(0.5, 128, 64);
    if (isSun) {
      this.material = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    } else {
      this.material = new ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG,
        uniforms: { map: { value: null }, uRim: { value: new Color(accent).multiplyScalar(0.55) }, uRimPower: { value: 3.2 } },
      });
    }
    this.globe = new Mesh(geo, this.material);
    this.globe.visible = false;                     // se muestra cuando carga la textura
    this.tilt.add(this.globe);

    if (ring) {
      this.ring = makeRing(0.68, 1.25);
      this.ring.rotation.z = (14 * Math.PI) / 180;
      this.tilt.add(this.ring);
      this.ring.visible = false;
    }
    if (isSun) {
      this.glow = new Sprite(new SpriteMaterial({ map: getGlowTexture(), blending: AdditiveBlending, depthWrite: false, transparent: true }));
      this.glow.scale.setScalar(1.55);
      this.group.add(this.glow);
      this.glow.visible = false;
    }

    this.ready = loadPlanetTexture(id, textureSize).then((tex) => {
      if (isSun) this.material.map = tex; else this.material.uniforms.map.value = tex;
      this.material.needsUpdate = true;
      this.globe.visible = true;
      if (this.ring) this.ring.visible = true;
      if (this.glow) this.glow.visible = true;
    });
  }

  /** Cambia a la textura de mayor resolución sin parpadeo (al abrir el detalle). */
  async upgradeTexture(size = '2k') {
    const tex = await loadPlanetTexture(this.id, size);
    if (this.isSun) this.material.map = tex; else this.material.uniforms.map.value = tex;
    this.material.needsUpdate = true;
  }

  setUserScale(s) {
    this.userScale = Math.max(this.minScale, Math.min(this.maxScale, s));
  }

  /** dx, dy en píxeles; viewHeight = alto en píxeles de la vista. Arrastre tipo trackball. */
  drag(dx, dy, dt, viewHeight = 800) {
    const k = CFG.ROTATE_SENS / viewHeight;          // grados por píxel
    const dyaw = dx * k, dpitch = dy * k;
    this._rotate(dyaw, dpitch);
    const f = 0.35;                                  // suavizado de la velocidad para la inercia
    this.velYaw += (dyaw / Math.max(dt, 1e-3) - this.velYaw) * f;
    this.velPitch += (dpitch / Math.max(dt, 1e-3) - this.velPitch) * f;
    this.velYaw = Math.max(-CFG.MAX_SPIN, Math.min(CFG.MAX_SPIN, this.velYaw));
    this.velPitch = Math.max(-CFG.MAX_SPIN, Math.min(CFG.MAX_SPIN, this.velPitch));
  }

  _rotate(yawDeg, pitchDeg) {
    const q = new Quaternion();
    const qy = q.setFromAxisAngle(new Vector3(0, 1, 0), (yawDeg * Math.PI) / 180).clone();
    const qx = q.setFromAxisAngle(new Vector3(1, 0, 0), (pitchDeg * Math.PI) / 180).clone();
    this.orient.premultiply(qy).premultiply(qx).normalize();
  }

  step(dt, dragging = false, sizeMult = 1) {
    if (!dragging && (this.velYaw || this.velPitch)) {
      this._rotate(this.velYaw * dt, this.velPitch * dt);
      const decay = Math.exp(-CFG.INERTIA_DECAY * dt);
      this.velYaw *= decay; this.velPitch *= decay;
      if (Math.abs(this.velYaw) < 0.01) this.velYaw = 0;
      if (Math.abs(this.velPitch) < 0.01) this.velPitch = 0;
    }
    this.globe.rotation.y += (this.spin * Math.PI / 180) * dt;   // giro propio (en la galería)

    this.appear = Math.min(1, this.appear + dt * 3.2);
    const ease = 1 - Math.pow(1 - this.appear, 3);
    const target = this.diameter * this.userScale * sizeMult;
    this.currentScale += (target - this.currentScale) * Math.min(1, dt * CFG.SCALE_LERP * (sizeMult === 1 ? 1 : 2));
    this.group.scale.setScalar(this.currentScale * (0.82 + 0.18 * ease));
    this.group.rotation.z = (this.roll * Math.PI) / 180;
    this.tilt.quaternion.copy(this.orient);
    if (this.glow) this.glow.material.opacity = 0.85 * ease;
  }

  dispose() {
    this.globe.geometry.dispose();
    this.material.dispose();
    if (this.ring) { this.ring.geometry.dispose(); this.ring.material.dispose(); }
    if (this.glow) this.glow.material.dispose();
  }
}
