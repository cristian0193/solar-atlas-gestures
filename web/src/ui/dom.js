export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const inRect = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
