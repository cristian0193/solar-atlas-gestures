"""Galería interactiva de planetas controlada con gestos de mano.

Galería: índice = cursor · mantener 5 s sobre un cuerpo = abrir su vista 3D.
Detalle: pellizco + mover = girar · dos manos en pellizco = zoom e inclinación ·
         palma abierta 1 s o botón "Volver" (2 s) = regresar.
Respaldo con mouse: clic abre, arrastrar gira, rueda / +/- zoom, ESC vuelve.
"""
import math
import os

from panda3d.core import ClockObject
from PIL import Image
from ursina import Texture, Entity, Text, Ursina, Vec2, application, camera, color, invoke, mouse, time, window

from scene.gallery import Gallery
from ui.detail_view import DetailView
from vision.hand_tracker import HandTracker

OPEN_SECONDS = 2.0     # permanencia sobre una tarjeta para abrirla
TARGET_FPS = 60
ZOOM_SENS = 0.6        # <1 = zoom más lento (exponente sobre la razón de distancias entre manos)
ROLL_SENS = 0.6        # <1 = inclinación más lenta
GRACE_SECONDS = 0.3    # tolerancia si el cursor sale un instante (temblor de la mano)
BACK_SECONDS = 2.0     # permanencia sobre el botón Volver
PALM_SECONDS = 1.0     # palma abierta para volver
CURSOR_IDLE, CURSOR_PINCH = color.rgba32(80, 220, 255, 230), color.rgba32(255, 200, 60, 240)

app = Ursina(title="Explorador de planetas - Gestos", borderless=False, vsync=False)
clock = ClockObject.get_global_clock()
clock.set_mode(ClockObject.M_limited)
clock.set_frame_rate(TARGET_FPS)
window.color = color.rgb32(5, 8, 20)
window.exit_button.visible = False
window.fps_counter.enabled = window.entity_counter.enabled = window.collider_counter.enabled = False
camera.orthographic = True
camera.fov = 1          # alto = 1 -> las unidades de mundo coinciden con las de la UI

gallery = Gallery()
detail = DetailView()
tracker = HandTracker(show_preview=True, show_window=False)
tracker_ok = tracker.start()

# --- vista previa de la cámara dentro de la propia ventana (esquina inferior; cambia de sitio según la pantalla) ---
PREVIEW_W, PREVIEW_H = 0.17, 0.1275
cam_tex = Texture(Image.new("RGBA", tracker.PREVIEW_SIZE, (10, 14, 30, 255)))
cam_frame = Entity(parent=camera.ui, model="quad", scale=(PREVIEW_W + 0.008, PREVIEW_H + 0.008),
                   color=color.rgba32(90, 180, 255, 255), z=-0.45)
cam_view = Entity(parent=camera.ui, model="quad", texture=cam_tex, scale=(PREVIEW_W, PREVIEW_H), z=-0.5)
cam_label = Text(parent=camera.ui, text="Cámara", origin=(-.5, .5), scale=0.7, color=color.rgba32(200, 212, 235, 255), z=-0.6)
S_PREVIEW = {"id": -1}


def place_preview(mode):
    """Galería: esquina inferior derecha. Detalle: esquina superior izquierda."""
    ar = camera.aspect_ratio
    if mode == "gallery":
        x, y = ar / 2 - PREVIEW_W / 2 - 0.045, -0.5 + PREVIEW_H / 2 + 0.01
    else:
        x, y = -ar / 2 + PREVIEW_W / 2 + 0.03, 0.5 - PREVIEW_H / 2 - 0.03
    for e in (cam_frame, cam_view):
        e.x, e.y = x, y
    cam_label.position = (x - PREVIEW_W / 2 + 0.005, y + PREVIEW_H / 2 - 0.004, -0.6)


def update_preview():
    pid, data, (w, h) = tracker.get_preview()
    if data is None or pid == S_PREVIEW["id"]:
        return
    S_PREVIEW["id"] = pid
    cam_tex._texture.set_ram_image_as(data, "BGRA")


place_preview("gallery")

cursor = Entity(parent=camera.ui, model="circle", scale=0.03, color=CURSOR_IDLE, z=-1)
status = Text(parent=camera.ui, text="", position=(0.86, 0.485), origin=(.5, .5), scale=0.8, color=color.gray)

S = dict(mode="gallery", dwell_card=None, dwell=0.0, grace=0.0, armed=True, back_dwell=0.0,
         palm=0.0, last=None, zoom_start=None, scale_start=1.0, angle_start=0.0, roll_start=0.0,
         was_pinch=False)


def open_detail(card):
    S.update(mode="detail", dwell_card=None, dwell=0.0, back_dwell=0.0, palm=0.0, last=None, zoom_start=None)
    gallery.set_enabled(False)
    detail.open(card.info)
    place_preview("detail")


def back_to_gallery():
    S.update(mode="gallery", dwell_card=None, dwell=0.0, grace=0.0, armed=False, back_dwell=0.0, palm=0.0,
             last=None, zoom_start=None)
    detail.close()
    gallery.set_enabled(True)
    place_preview("gallery")


def input(key):
    if S["mode"] == "gallery":
        if key == "left mouse down":
            card = gallery.hover_at(Vec2(mouse.x, mouse.y))
            if card:
                open_detail(card)
    else:
        m = detail.model
        if key == "escape":
            back_to_gallery()
        elif key == "left mouse down" and detail.back_contains(Vec2(mouse.x, mouse.y)):
            back_to_gallery()
        elif m and key in ("scroll up", "+", "="):
            m.set_user_scale(m.user_scale * 1.06)
        elif m and key in ("scroll down", "-"):
            m.set_user_scale(m.user_scale / 1.06)


def update():
    dt = max(time.dt, 1e-3)
    hands = tracker.get_hands() if tracker_ok else []
    using_hand = bool(hands)
    ar = camera.aspect_ratio

    # --- cursor: mano si existe; si no, mouse ---
    if using_hand:
        h = hands[0]
        cpos = Vec2((h.x - 0.5) * ar, 0.5 - h.y)
        cursor.color = CURSOR_PINCH if h.pinch else CURSOR_IDLE
    else:
        cpos = Vec2(mouse.x, mouse.y)
        cursor.color = color.rgba32(255, 255, 255, 150)
    cursor.position = (cpos.x, cpos.y, -1)
    cursor.scale = 0.03

    if S["mode"] == "gallery":
        update_gallery(dt, cpos, using_hand)
    else:
        update_detail(dt, cpos, hands, ar)

    msg = tracker.error or (f"Manos: {len(hands)} · {tracker.fps:.0f} fps" if tracker_ok else "")
    status.text = msg
    update_preview()


def update_gallery(dt, cpos, using_hand):
    hover = gallery.hover_at(cpos)
    if hover is None:
        S["armed"] = True
    if using_hand and S["armed"] and hover is not None:
        if hover is S["dwell_card"]:
            S["dwell"] += dt
        else:
            S["dwell_card"], S["dwell"] = hover, 0.0
        S["grace"] = 0.0
        if S["dwell"] >= OPEN_SECONDS:
            open_detail(hover)
            return
    elif S["dwell_card"] is not None and not S.get("debug_hold"):
        S["grace"] += dt           # tolera salidas cortas; si dura más, se reinicia
        if S["grace"] > GRACE_SECONDS or (hover is not None and hover is not S["dwell_card"]):
            S["dwell_card"], S["dwell"], S["grace"] = None, 0.0, 0.0
    progress = S["dwell"] / OPEN_SECONDS if S["dwell_card"] else 0.0
    shown = S["dwell_card"] if (S["dwell_card"] and hover is S["dwell_card"]) else hover
    gallery.update(dt, shown, progress if shown is S["dwell_card"] else 0.0, max(0.0, OPEN_SECONDS - S["dwell"]) + 0.49)


def update_detail(dt, cpos, hands, ar):
    m = detail.model
    dragging = False
    using_hand = bool(hands)

    # botón Volver (permanencia con la mano)
    over_back = detail.back_contains(cpos)
    S["back_dwell"] = S["back_dwell"] + dt if (over_back and using_hand) else 0.0
    detail.set_back_progress(S["back_dwell"] / BACK_SECONDS)
    if S["back_dwell"] >= BACK_SECONDS:
        back_to_gallery()
        return

    if using_hand:
        pinching = [h for h in hands if h.pinch]
        if len(pinching) >= 2:
            # zoom = distancia entre manos; inclinación = giro de la línea entre manos
            a, b = pinching[0], pinching[1]
            d = math.hypot(a.x - b.x, (a.y - b.y) / ar)
            ang = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
            if S["zoom_start"] is None:
                S.update(zoom_start=max(d, 1e-3), scale_start=m.user_scale, angle_start=ang, roll_start=m.roll)
            m.set_user_scale(S["scale_start"] * (d / S["zoom_start"]) ** ZOOM_SENS)
            m.roll = S["roll_start"] - ROLL_SENS * ((ang - S["angle_start"] + 180) % 360 - 180)
            S["last"] = None
            dragging = True
        else:
            S["zoom_start"] = None
            if len(pinching) == 1 and not over_back:
                # gira con la mano que pellizca, aunque la otra mano también esté a la vista
                p = pinching[0]
                pp = Vec2((p.x - 0.5) * ar, 0.5 - p.y)
                if S["last"] is not None:
                    m.drag(pp.x - S["last"].x, pp.y - S["last"].y, dt)
                S["last"] = pp
                dragging = True
            else:
                S["last"] = None
        # palma abierta -> volver (cualquier mano con la palma abierta y sin pellizcar)
        S["palm"] = S["palm"] + dt if (any(h.open_palm and not h.pinch for h in hands) and not pinching) else 0.0
        if S["palm"] >= PALM_SECONDS:
            back_to_gallery()
            return
    else:
        # mouse: arrastrar gira
        if mouse.left and S["last"] is not None:
            m.drag(cpos.x - S["last"].x, cpos.y - S["last"].y, dt)
            dragging = True
        S["last"] = cpos if (mouse.left and not over_back) else None
    m.step(dt, dragging)


# --- depuración: UNIVERSE_SHOT=ruta.png [UNIVERSE_OPEN=Tierra] [UNIVERSE_HOVER=Marte] [UNIVERSE_DELAY=5] ---
if os.environ.get("UNIVERSE_SHOT"):
    def _setup():
        name = os.environ.get("UNIVERSE_OPEN")
        hov = os.environ.get("UNIVERSE_HOVER")
        for c in gallery.cards:
            if name and c.info["name"] == name:
                open_detail(c)
            if hov and c.info["name"] == hov:
                S.update(dwell_card=c, dwell=3.0, grace=0.0, debug_hold=True)
                gallery.hover_at = lambda p, c=c: c

    def _shoot():
        from panda3d.core import Filename
        print("FPS_RENDER", round(clock.get_average_frame_rate(), 1), flush=True)
        application.base.win.saveScreenshot(Filename.from_os_specific(os.environ["UNIVERSE_SHOT"]))
        application.quit()

    tracker_ok = False
    invoke(_setup, delay=0.5)
    invoke(_shoot, delay=float(os.environ.get("UNIVERSE_DELAY", "4")))

app.run()
