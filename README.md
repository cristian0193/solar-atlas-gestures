# Solar Atlas Gestures

Explora el Sol y los ocho planetas en 3D con **gestos de mano** (cámara), mouse o pantalla táctil.
Dos versiones con la misma experiencia: **web** (Three.js + MediaPipe) y **escritorio** (Python + Ursina).

> English: explore the Solar System in 3D using hand gestures via webcam, mouse or touch. Web (Three.js + MediaPipe Tasks) and desktop (Python + Ursina) versions. See the setup commands below.

![Galería de planetas](docs/gallery.jpg)

| Tierra | Saturno |
|---|---|
| ![Detalle de la Tierra](docs/detail-earth.jpg) | ![Detalle de Saturno](docs/detail-saturn.jpg) |

## Qué hace
- **Galería** de 9 cuerpos (Sol + 8 planetas) con modelos 3D girando.
- **Detalle**: planeta grande que puedes girar y acercar, con ficha (datos físicos, movimiento, ambiente, curiosidades).
- **Gestos** con la cámara, procesados 100 % en tu equipo (no se envía video a ningún servidor).
- **Respaldo mouse / táctil** en la versión web.

## Gestos
| Gesto | Acción |
|---|---|
| ☝️ Apuntar con el índice | Mueve el cursor |
| ⏱️ Mantener 2 s sobre una tarjeta | Abre el planeta |
| 🤏 Pellizcar y mover | Gira el planeta |
| 🙌 Pellizcar con dos manos | Separar = zoom, girar = inclinar |
| ✋ Palma abierta 1 s (o botón Volver 2 s) | Volver a la galería |

Mouse/táctil: clic abre, arrastrar gira, rueda o dos dedos acercan, `Esc` vuelve, flechas cambian de planeta.

## Versión web (`web/`)
```bash
cd web
npm install
npm run dev       # http://localhost:5173  (?debug muestra fps)
npm test          # pruebas de gestos e interacción (Vitest)
npm run build     # genera dist/ (sitio estático)
```
La cámara exige **HTTPS** o `localhost`. `predev`/`prebuild` copian `data/planets.json`, el modelo de manos y los WASM de MediaPipe, y generan texturas WebP. Despliegue: GitHub Pages, Netlify o Vercel (`dist/`).

## Versión de escritorio (raíz)
```bash
python -m venv .venv
.venv\Scripts\activate          # Windows
pip install -r requirements.txt
python main.py
```
Requiere una webcam; con mouse también funciona (clic abre, arrastrar gira, `Esc` vuelve).

## Estructura
```
main.py, scene/, ui/, vision/   Versión de escritorio (Ursina + MediaPipe + OpenCV)
data/planets.json               Datos de los cuerpos (compartidos por ambas versiones)
assets/                         Texturas 2K y modelo hand_landmarker.task
web/                            Versión web (Vite + Three.js + MediaPipe tasks-vision)
docs/                           Capturas del README
```

## Licencia
Código bajo licencia [MIT](LICENSE). Las texturas de `assets/` y el modelo de manos conservan sus propias licencias (ver abajo).

## Créditos y licencias
- Texturas: [Solar System Scope](https://www.solarsystemscope.com/textures/) — CC BY 4.0.
- Detección de manos: [MediaPipe](https://ai.google.dev/edge/mediapipe) — Apache 2.0.
- 3D: [Three.js](https://threejs.org) (MIT), [Ursina](https://www.ursinaengine.org) (MIT).

> Los datos de `data/planets.json` se escribieron de memoria: revísalos antes de usarlos como fuente fiable.
