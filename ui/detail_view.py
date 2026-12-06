"""Vista de detalle: planeta 3D grande a la izquierda y ficha organizada por secciones a la derecha."""
from ursina import Entity, Text, camera, color, destroy

from scene.planet import PlanetModel

PANEL_W, PANEL_H = 0.84, 0.94
LABEL, VALUE = color.rgba32(150, 165, 195, 255), color.white
ACCENT = color.rgba32(255, 190, 90, 255)
SECTIONS = (("Datos físicos", "fisicos"), ("Movimiento", "movimiento"), ("Ambiente", "ambiente"))
DIAMETER = {"Saturno": 0.30}
MAX_SCALE = {"Saturno": 1.5}
BACK_RECT = (-0.74, -0.42, 0.24, 0.075)  # x, y, ancho, alto


def wrap(text, width):
    lines, line = [], ""
    for w in text.split():
        if line and len(line) + len(w) + 1 > width:
            lines.append(line)
            line = w
        else:
            line = f"{line} {w}".strip()
    return lines + [line]


class DetailView:
    def __init__(self):
        self.world = Entity()
        self.ui = Entity(parent=camera.ui)
        self.model = None
        self.info = None
        self._texts = []
        self.panel_x = camera.aspect_ratio / 2 - PANEL_W / 2 - 0.03
        self.bg = Entity(parent=self.ui, model="quad", position=(self.panel_x, 0, 1), scale=(PANEL_W, PANEL_H),
                         color=color.rgba32(8, 16, 40, 235))
        self.edge = Entity(parent=self.ui, model="quad", position=(self.panel_x, 0, 1.1),
                           scale=(PANEL_W + 0.006, PANEL_H + 0.006), color=color.rgba32(90, 180, 255, 255))
        bx, by, bw, bh = BACK_RECT
        self.back_edge = Entity(parent=self.ui, model="quad", position=(bx, by, 1.1), scale=(bw + 0.006, bh + 0.006),
                                color=color.rgba32(90, 180, 255, 255))
        self.back_bg = Entity(parent=self.ui, model="quad", position=(bx, by, 1.0), scale=(bw, bh),
                              color=color.rgba32(8, 16, 40, 235))
        self.back_bar = Entity(parent=self.ui, model="quad", origin=(-.5, 0), position=(bx - bw / 2, by - bh / 2 + 0.006, 0.9),
                               scale=(0.0001, 0.008), color=ACCENT)
        self.back_txt = Text(parent=self.ui, text="< Volver", position=(bx, by + 0.004, -0.1), origin=(0, 0),
                             scale=1.3, color=color.white)
        self.help = Text(parent=self.ui, text="Pellizca y mueve: girar   ·   Dos manos: zoom e inclinación   ·   Palma abierta 1 s: volver",
                         position=(-0.86, -0.465, -0.1), origin=(-.5, .5), scale=0.85, color=LABEL)
        self.set_enabled(False)

    # ---- ciclo de vida ----
    def open(self, info):
        self.info = info
        name = info["name"]
        self.model = PlanetModel(name, DIAMETER.get(name, 0.62), min_scale=0.5, max_scale=MAX_SCALE.get(name, 2.4),
                                 parent=self.world, position=(-0.36, 0.02, 0))
        self.model.spin = 0  # quieto al abrir: solo se mueve cuando tú lo manipulas
        self._build_text(info)
        self.set_enabled(True)
        self.set_back_progress(0)

    def close(self):
        self.set_enabled(False)
        if self.model:
            destroy(self.model)
            self.model = None
        self._clear_text()

    def set_enabled(self, value):
        self.world.enabled = value
        self.ui.enabled = value

    # ---- botón volver ----
    def back_contains(self, p):
        bx, by, bw, bh = BACK_RECT
        return abs(p.x - bx) <= bw / 2 and abs(p.y - by) <= bh / 2

    def set_back_progress(self, progress):
        self.back_bar.scale_x = max(0.0001, BACK_RECT[2] * progress)
        self.back_bg.color = color.rgba32(24, 42, 88, 255) if progress > 0 else color.rgba32(8, 16, 40, 235)

    # ---- ficha ----
    def _clear_text(self):
        for t in self._texts:
            destroy(t)
        self._texts = []

    def _text(self, txt, x, y, scale=1.0, col=VALUE):
        t = Text(parent=self.ui, text=txt, position=(x, y, -0.1), origin=(-.5, .5), scale=scale, color=col)
        self._texts.append(t)
        return t

    def _build_text(self, info):
        self._clear_text()
        left = self.panel_x - PANEL_W / 2 + 0.035
        right = self.panel_x + PANEL_W / 2 - 0.035
        y = PANEL_H / 2 - 0.035
        self._text(info["name"], left, y, 2.6, color.yellow)
        y -= 0.062
        self._text(info["resumen"], left, y, 1.0, LABEL)
        y -= 0.052
        for title, key in SECTIONS:
            self._section(title, left, right, y)
            y -= 0.036
            for k, v in info[key].items():
                self._text(k, left + 0.01, y, 0.9, LABEL)
                self._text(v, left + 0.21, y, 0.95, VALUE)
                y -= 0.031
            y -= 0.018
        self._section("Curiosidades", left, right, y)
        y -= 0.036
        for fact in info["curiosidades"]:
            for i, ln in enumerate(wrap(fact, 66)):
                self._text(("•  " if i == 0 else "    ") + ln, left + 0.01, y, 0.95, VALUE)
                y -= 0.03
            y -= 0.004

    def _section(self, title, left, right, y):
        self._text(title.upper(), left, y, 1.0, ACCENT)
        line = Entity(parent=self.ui, model="quad", position=((left + right) / 2, y - 0.024, 0.5),
                      scale=(right - left, 0.002), color=color.rgba32(90, 180, 255, 120))
        self._texts.append(line)
