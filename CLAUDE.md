# CLAUDE.md

Proyecto: **Solar Atlas Gestures**, galería 3D del Sistema Solar controlada con gestos de mano. Idioma de la UI, textos y comentarios: **español**.

## Estructura
- Raíz = versión de escritorio (Python 3.14, Ursina, MediaPipe Tasks, OpenCV). `main.py` es la máquina de estados galería/detalle; `scene/` (planeta, galería), `ui/detail_view.py`, `vision/` (hand_tracker, gestures).
- `web/` = versión web (Vite + Three.js + `@mediapipe/tasks-vision`). `web/src/`: `config.js` (parámetros), `interaction.js` (dwell y manipulación, lógica pura), `input/`, `scene/` (stage, planetModel), `ui/`, `vision/`, `styles/`, `data/theme.js`.
- `data/planets.json` es la fuente única de datos; `web/scripts/sync-assets.mjs` la copia (y el modelo, WASM y texturas WebP) a `web/` en `predev`/`prebuild`. Esos archivos generados están en `.gitignore`.

## Comandos
- Escritorio: `.venv\Scripts\python main.py` (depuración: `UNIVERSE_SHOT=ruta.png [UNIVERSE_OPEN=Tierra] [UNIVERSE_HOVER=Marte]`).
- Web (en `web/`): `npm run dev`, `npm test` (Vitest, lógica pura), `npm run build`.
- Web de prueba: `?sim=1` expone `window.__sim` (manos simuladas en px) y `window.__app`; `?debug` muestra fps.

## Parámetros (mantener iguales en ambas versiones)
Abrir tarjeta 2 s, gracia 0,3 s, Volver 2 s, palma 1 s, giro 220°/alto de pantalla, zoom exponente 0,6, inclinación 0,6, pellizco ON 0,30 / OFF 0,50. Web: `web/src/config.js`; escritorio: constantes al inicio de `main.py` y `scene/planet.py`.

## Trampas conocidas
- Ursina: no compartir un `Mesh` entre entidades (usar `uv_sphere()` por cuerpo); `color.rgba32` es 0–255 y `color.rgba` 0–1; la cámara es ortográfica con `fov=1` (unidades de UI = mundo).
- OpenCV: usar `opencv-python<5` (v5 no abre la cámara por índice con DSHOW).
- Web: un único `WebGLRenderer` en un canvas fijo **sobre** el DOM (`pointer-events:none`), dibuja cada vista con viewport+scissor del rectángulo de su elemento; el Sol debe caber en la vista (el halo se recorta).
- La cámara del navegador solo funciona en HTTPS o `localhost`; el navegador integrado de pruebas la bloquea.
- Texturas con atribución obligatoria (CC BY 4.0); mantener los créditos en el pie y el README.
