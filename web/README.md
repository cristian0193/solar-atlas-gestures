# Atlas del Sistema Solar (versión web)

Galería 3D del Sol y los 8 planetas controlada con gestos de mano (cámara), mouse o pantalla táctil.
Vite + Three.js + MediaPipe Hand Landmarker (todo se ejecuta en el navegador; no se envía video a ningún servidor).

## Comandos
```
npm install
npm run dev        # desarrollo (http://localhost:5173)
npm test           # pruebas de gestos e interacción
npm run build      # genera dist/ (estático)
npm run preview    # sirve dist/
```
`predev`/`prebuild` ejecutan `scripts/sync-assets.mjs`: copian `../data/planets.json`, el modelo `hand_landmarker.task`, los WASM de MediaPipe y generan texturas WebP 1K/2K.

## Uso
- Cámara: apunta con el índice; mantén 2 s sobre una tarjeta; pellizca y mueve para girar; dos manos pellizcando = zoom e inclinación; palma abierta 1 s o botón Volver (2 s) para regresar.
- Mouse/táctil: clic abre, arrastrar gira, rueda o dos dedos = zoom, `Esc` vuelve, flechas navegan.
- `?debug` muestra fps; `?sim=1` expone `window.__sim` / `window.__app` para pruebas.

## Despliegue
Sitio estático (`dist/`) en GitHub Pages, Netlify o Vercel. La cámara exige **HTTPS** (o localhost).

## Atribuciones
Texturas: Solar System Scope (CC BY 4.0) · MediaPipe (Apache 2.0) · Three.js (MIT).
Los datos de `planets.json` se escribieron de memoria: conviene revisarlos antes de publicar.
