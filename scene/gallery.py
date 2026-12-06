"""Pantalla principal: cuadrícula 3x3 de tarjetas con cada cuerpo girando en 3D."""
from ursina import Entity, Text, camera, color

from .planet import DATA, PlanetModel

COLS, GAP = 3, 0.025
CARD_H = 0.24
TOP = 0.415  # borde superior de la cuadrícula (la UI va de -0.5 a 0.5)
# diámetro visual en la tarjeta (unidades de UI); Saturno más pequeño por el anillo
DIAMETER = {"Sol": 0.17, "Mercurio": 0.08, "Venus": 0.12, "Tierra": 0.125, "Marte": 0.09,
            "Júpiter": 0.17, "Saturno": 0.10, "Urano": 0.115, "Neptuno": 0.11}
BG, BG_HOVER = color.rgba32(14, 22, 48, 255), color.rgba32(24, 42, 88, 255)
EDGE, EDGE_HOVER = color.rgba32(45, 70, 120, 255), color.rgba32(255, 200, 60, 255)


class Card:
    def __init__(self, info, x, y, w, h, world, ui):
        self.info, self.x, self.y, self.w, self.h = info, x, y, w, h
        self.edge = Entity(parent=world, model="quad", position=(x, y, 1.1), scale=(w + 0.008, h + 0.008), color=EDGE)
        self.bg = Entity(parent=world, model="quad", position=(x, y, 1.0), scale=(w, h), color=BG)
        self.bar_bg = Entity(parent=world, model="quad", position=(x, y - h / 2 + 0.008, 0.9),
                             scale=(w - 0.03, 0.008), color=color.rgba32(255, 255, 255, 25))
        self.bar = Entity(parent=world, model="quad", origin=(-.5, 0), position=(x - (w - 0.03) / 2, y - h / 2 + 0.008, 0.8),
                          scale=(0.0001, 0.008), color=EDGE_HOVER)
        self.planet = PlanetModel(info["name"], DIAMETER[info["name"]], parent=world,
                                  position=(x - w / 2 + 0.165, y + 0.005, 0))
        tx = x - w / 2 + 0.31
        self.name = Text(parent=ui, text=info["name"], position=(tx, y + h / 2 - 0.028, -0.1),
                         origin=(-.5, .5), scale=2.0, color=color.white)
        self.tipo = Text(parent=ui, text=info["tipo"], position=(tx, y + h / 2 - 0.075, -0.1),
                         origin=(-.5, .5), scale=0.95, color=color.rgba32(255, 190, 90, 255))
        f = info["fisicos"]["Diámetro"]
        d = info["movimiento"]["Distancia al Sol"].replace("millones km", "M km").replace("Centro del sistema", "Centro")
        self.facts = Text(parent=ui, text=f"Diámetro: {f}\nDistancia: {d}",
                          position=(tx, y + h / 2 - 0.112, -0.1), origin=(-.5, .5), scale=0.72,
                          color=color.rgba32(200, 212, 235, 255))
        self.count = Text(parent=ui, text="", position=(x + w / 2 - 0.018, y - h / 2 + 0.032, -0.1),
                          origin=(.5, -.5), scale=0.9, color=EDGE_HOVER)

    def contains(self, p):
        return abs(p.x - self.x) <= self.w / 2 and abs(p.y - self.y) <= self.h / 2

    def update(self, dt, hovered, progress, seconds_left):
        self.edge.color = EDGE_HOVER if hovered else EDGE
        self.bg.color = BG_HOVER if hovered else BG
        self.bar.scale_x = max(0.0001, (self.w - 0.03) * progress)
        self.bar.visible = progress > 0
        self.count.text = f"Abriendo en {seconds_left:.0f} s" if hovered and progress > 0 else ""
        self.planet.step(dt, size_mult=1.12 if hovered else 1.0)

    def set_enabled(self, value):
        for e in (self.edge, self.bg, self.bar_bg, self.bar, self.planet, self.name, self.tipo, self.facts, self.count):
            e.enabled = value


class Gallery:
    def __init__(self):
        self.world = Entity()
        self.ui = Entity(parent=camera.ui)
        aspect = camera.aspect_ratio
        w = min(0.56, (aspect - 0.12 - GAP * (COLS - 1)) / COLS)
        self.cards = []
        total_w = COLS * w + (COLS - 1) * GAP
        for i, info in enumerate(DATA):
            r, c = divmod(i, COLS)
            x = -total_w / 2 + w / 2 + c * (w + GAP)
            y = TOP - CARD_H / 2 - r * (CARD_H + GAP)
            self.cards.append(Card(info, x, y, w, CARD_H, self.world, self.ui))
        self.title = Text(parent=self.ui, text="Explora los cuerpos del Sistema Solar", position=(-total_w / 2, 0.485, -0.1),
                          origin=(-.5, .5), scale=1.5, color=color.white)
        self.help = Text(parent=self.ui, text="Mantén el dedo 2 s sobre un planeta para verlo en 3D",
                         position=(-total_w / 2, -0.44, -0.1), origin=(-.5, .5), scale=0.95,
                         color=color.rgba32(190, 205, 230, 255))

    def hover_at(self, p):
        for c in self.cards:
            if c.contains(p):
                return c
        return None

    def update(self, dt, hover=None, progress=0.0, seconds_left=0.0):
        for c in self.cards:
            c.update(dt, c is hover, progress if c is hover else 0.0, seconds_left)

    def set_enabled(self, value):
        self.world.enabled = value
        self.ui.enabled = value
        for c in self.cards:
            c.set_enabled(value)
