// Estrellas en 3 capas (CSS puro: deriva lenta y parpadeo).
export function buildSky(root) {
  const layers = [{ n: 70, size: [1, 1.6], t: 220, o: 0.55 }, { n: 42, size: [1.4, 2.2], t: 160, o: 0.75 }, { n: 18, size: [2, 3], t: 110, o: 0.95 }];
  for (const L of layers) {
    const layer = document.createElement('div');
    layer.className = 'sky__layer';
    layer.style.setProperty('--t', `${L.t}s`);
    const frag = document.createDocumentFragment();
    for (let i = 0; i < L.n; i++) {
      const s = document.createElement('i');
      const size = L.size[0] + Math.random() * (L.size[1] - L.size[0]);
      s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${size}px;height:${size}px;opacity:${L.o * (0.5 + Math.random() * 0.5)};--tw:${3 + Math.random() * 5}s;animation-delay:${-Math.random() * 6}s`;
      frag.appendChild(s);
    }
    layer.appendChild(frag);
    root.appendChild(layer);
  }
}
