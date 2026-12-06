import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/base.css';
import './styles/welcome.css';
import './styles/gallery.css';
import './styles/detail.css';
import './styles/overlay.css';

import { CFG } from './config.js';
import PLANETS from './data/planets.json';
import { DwellTracker } from './interaction.js';
import { mapHandToScreen } from './input/mapping.js';
import { Stage } from './scene/stage.js';
import { CAM_STATE, HandTracker } from './vision/handTracker.js';
import { CameraPreview } from './ui/cameraPreview.js';
import { HandCursor } from './ui/cursor.js';
import { Detail } from './ui/detail.js';
import { $ } from './ui/dom.js';
import { Gallery } from './ui/gallery.js';
import { CAM_MESSAGES, Hud, toast } from './ui/hud.js';
import { buildSky } from './ui/sky.js';
import { Welcome } from './ui/welcome.js';

buildSky($('sky'));

const state = { view: 'welcome', index: 0 };
const stage = new Stage($('stage'));
const tracker = new HandTracker({ video: $('cam-video'), overlay: $('cam-overlay') });
const preview = new CameraPreview();
const cursor = new HandCursor();
const hud = new Hud({ tracker, stage });
const dwell = new DwellTracker();
const VIEWS = ['welcome', 'gallery', 'detail'];

const welcome = new Welcome({ stage, isVisible: () => state.view === 'welcome' });
const gallery = new Gallery({ planets: PLANETS, stage, isVisible: () => state.view === 'gallery', onOpen: (i) => openDetail(i) });
const detail = new Detail({
  planets: PLANETS, stage, isVisible: () => state.view === 'detail',
  onBack: () => goBack(),
  onNavigate: (d) => openDetail((state.index + d + PLANETS.length) % PLANETS.length),
});

function setView(name) {
  state.view = name;
  document.body.dataset.view = name;
  for (const v of VIEWS) $(v).hidden = v !== name;
  window.scrollTo(0, 0);
  dwell.disarm();
  preview.setView(name);
  document.title = name === 'detail' ? `${PLANETS[state.index].name} · Atlas del Sistema Solar` : 'Atlas del Sistema Solar · Explora con tus manos';
}

function openDetail(i) {
  state.index = i;
  detail.open(i);
  if (state.view !== 'detail') setView('detail'); else dwell.disarm();
  $('back').focus({ preventScroll: true });
}

function goBack() {
  detail.close();
  setView('gallery');
  gallery.cards[state.index]?.el.focus({ preventScroll: true });
}

// ---------- cámara ----------
async function startCamera(fromWelcome) {
  if (tracker.state === CAM_STATE.LOADING) return;
  if (fromWelcome) welcome.loading(0);
  const ok = await tracker.start((p) => fromWelcome && welcome.loading(p));
  if (ok) {
    hud.mode = 'idle';
    if (state.view === 'welcome') setView('gallery');
  } else {
    const msg = CAM_MESSAGES[tracker.state] || CAM_MESSAGES[CAM_STATE.ERROR];
    if (fromWelcome) welcome.error(msg); else toast(msg);
  }
}

tracker.addEventListener('state', () => {
  preview.show(tracker.state === CAM_STATE.ON);
  if (tracker.state !== CAM_STATE.ON) cursor.hide();
});
$('start-camera').addEventListener('click', () => startCamera(true));
$('start-pointer').addEventListener('click', () => { hud.mode = 'pointer'; hud.refresh(); setView('gallery'); });
$('btn-camera').addEventListener('click', () => (tracker.state === CAM_STATE.ON ? tracker.stop() : startCamera(false)));
$('brand').addEventListener('click', (e) => { e.preventDefault(); detail.close(); welcome.reset(); setView('welcome'); });

window.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
  if (state.view === 'detail') {
    if (e.key === 'Escape') goBack();
    else if (e.key === 'ArrowLeft') detail.onNavigate(-1);
    else if (e.key === 'ArrowRight') detail.onNavigate(1);
    else if (e.key === '+' || e.key === '=') detail.model?.setUserScale(detail.model.userScale * 1.1);
    else if (e.key === '-') detail.model?.setUserScale(detail.model.userScale / 1.1);
  }
});

// ---------- bucle principal ----------
stage.onFrame((dt) => {
  const hands = tracker.hands.map((h) => ({ ...mapHandToScreen(h.x, h.y, window.innerWidth, window.innerHeight), pinch: h.pinch, openPalm: h.openPalm }));
  const usingHand = hands.length > 0;
  const cur = hands[0];
  let progress = 0;

  if (state.view === 'gallery') {
    const hover = usingHand ? gallery.hit(cur.x, cur.y) : null;
    const res = dwell.update(dt, hover, CFG.OPEN_SECONDS);
    progress = res.progress;
    gallery.frame(dt, { usingHand, hover, target: res.target, progress });
    if (res.fired !== null) openDetail(res.fired);
  } else if (state.view === 'detail') {
    const hover = usingHand ? detail.hit(cur.x, cur.y) : null;
    const res = dwell.update(dt, hover, hover === 'back' ? CFG.BACK_SECONDS : CFG.NAV_SECONDS);
    progress = res.progress;
    const m = detail.frame(dt, { hands, usingHand, hover, target: res.target, progress });
    if (res.fired === 'back' || m.back) goBack();
    else if (res.fired === 'prev') detail.onNavigate(-1);
    else if (res.fired === 'next') detail.onNavigate(1);
  } else {
    welcome.frame(dt);
  }

  if (usingHand) cursor.update(cur.x, cur.y, hands.some((h) => h.pinch), progress);
  else cursor.hide();
});

stage.start();

// ---------- pruebas: ?sim=1 expone manos simuladas ----------
if (new URLSearchParams(location.search).has('sim')) {
  const span = 1 - 2 * CFG.HAND_MARGIN;
  const norm = (p, size) => CFG.HAND_MARGIN + (p / size) * span;
  window.__sim = {
    /** hands: [{x, y (px de pantalla), pinch, openPalm}] */
    hands: (list) => tracker.injectHands(list.map((h) => ({ ...h, x: norm(h.x, innerWidth), y: norm(h.y, innerHeight) }))),
    clear: () => tracker.injectHands([]),
  };
  window.__app = { state, openDetail, goBack, setView, gallery, detail, stage };
}
