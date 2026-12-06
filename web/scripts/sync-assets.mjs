// Copia/genera los recursos que la web necesita a partir del proyecto Python (misma fuente de verdad):
//  - data/planets.json            -> src/data/planets.json
//  - assets/hand_landmarker.task  -> public/models/
//  - @mediapipe/tasks-vision/wasm -> public/wasm/   (sin CDN: funciona sin conexión y no depende de terceros)
//  - assets/textures/*.jpg        -> public/textures/<id>-1k.webp (tarjetas) y <id>-2k.webp (detalle)
import { cpSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(root, '..');
const ensure = (p) => mkdirSync(p, { recursive: true });

const SOURCES = {
  sol: '2k_sun', mercurio: '2k_mercury', venus: '2k_venus_surface', tierra: '2k_earth_daymap',
  marte: '2k_mars', jupiter: '2k_jupiter', saturno: '2k_saturn', urano: '2k_uranus', neptuno: '2k_neptune',
};

ensure(join(root, 'src/data'));
cpSync(join(repo, 'data/planets.json'), join(root, 'src/data/planets.json'));

ensure(join(root, 'public/models'));
cpSync(join(repo, 'assets/hand_landmarker.task'), join(root, 'public/models/hand_landmarker.task'));

ensure(join(root, 'public/wasm'));
cpSync(join(root, 'node_modules/@mediapipe/tasks-vision/wasm'), join(root, 'public/wasm'), { recursive: true });

ensure(join(root, 'public/textures'));
let made = 0;
for (const [id, file] of Object.entries(SOURCES)) {
  const src = join(repo, 'assets/textures', `${file}.jpg`);
  if (!existsSync(src)) { console.warn(`[sync] falta ${src}`); continue; }
  for (const [suffix, width] of [['1k', 1024], ['2k', 2048]]) {
    const dest = join(root, 'public/textures', `${id}-${suffix}.webp`);
    if (existsSync(dest) && statSync(dest).mtimeMs > statSync(src).mtimeMs) continue;
    await sharp(src).resize({ width }).webp({ quality: suffix === '1k' ? 80 : 86 }).toFile(dest);
    made++;
  }
}
console.log(`[sync] listo (${made} texturas generadas)`);
