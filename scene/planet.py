"""Modelo 3D de un cuerpo celeste: esfera UV de alta resolución con textura, luz fija y anillo de Saturno."""
import json
import math
from pathlib import Path

from ursina import Entity, Mesh, Texture, Vec3, color, destroy
from ursina.shader import Shader

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "data" / "planets.json").read_text(encoding="utf-8"))
TEX_DIR = ROOT / "assets" / "textures"
TEXTURES = {"Sol": "2k_sun", "Mercurio": "2k_mercury", "Venus": "2k_venus_surface", "Tierra": "2k_earth_daymap",
            "Marte": "2k_mars", "Júpiter": "2k_jupiter", "Saturno": "2k_saturn", "Urano": "2k_uranus",
            "Neptuno": "2k_neptune"}
FALLBACK_RGB = {"Sol": (255, 190, 40), "Mercurio": (160, 150, 140), "Venus": (225, 185, 110),
                "Tierra": (60, 120, 220), "Marte": (200, 90, 50), "Júpiter": (215, 170, 130),
                "Saturno": (225, 205, 150), "Urano": (150, 215, 225), "Neptuno": (70, 100, 220)}
SPIN = {"Sol": 6, "Mercurio": 10, "Venus": 6, "Tierra": 22, "Marte": 22, "Júpiter": 36, "Saturno": 34,
        "Urano": 28, "Neptuno": 28}
ROTATE_SENS = 220      # grados por unidad de UI al arrastrar (menor = más lento)
MAX_SPIN = 250         # velocidad angular máxima de la inercia (°/s)
INERTIA_DECAY = 4.5    # mayor = la inercia se apaga antes
DEFAULT_PITCH = 16  # inclinación inicial para que se vean los anillos de Saturno

# Luz direccional fija (hacia arriba-izquierda-delante de la cámara); la cara opuesta queda en penumbra.
planet_shader = Shader(name="planet_lit", language=Shader.GLSL, vertex='''#version 140
uniform mat4 p3d_ModelViewProjectionMatrix;
uniform mat4 p3d_ModelMatrix;
in vec4 p3d_Vertex;
in vec3 p3d_Normal;
in vec2 p3d_MultiTexCoord0;
out vec2 uvs;
out vec3 wn;
void main() {
    gl_Position = p3d_ModelViewProjectionMatrix * p3d_Vertex;
    uvs = p3d_MultiTexCoord0;
    wn = mat3(p3d_ModelMatrix) * p3d_Normal;
}''', fragment='''#version 140
uniform sampler2D p3d_Texture0;
uniform vec4 p3d_ColorScale;
in vec2 uvs;
in vec3 wn;
out vec4 fragColor;
void main() {
    vec3 L = normalize(vec3(-0.5, -0.8, 0.6));
    float d = max(dot(normalize(wn), L), 0.0);
    vec4 c = texture(p3d_Texture0, uvs) * p3d_ColorScale;
    vec3 lit = c.rgb * (0.42 + 0.85 * d);
    fragColor = vec4(pow(lit, vec3(0.85)), 1.0);
}''')

_tex_cache = {}


def _texture(name):
    path = TEX_DIR / f"{TEXTURES[name]}.jpg"
    if not path.exists():
        return None
    if name not in _tex_cache:
        _tex_cache[name] = Texture(path)
    return _tex_cache[name]


def uv_sphere(rings=48, seg=96):
    """Esfera de radio 0.5 con UV equirectangulares y normales suaves."""
    verts, uvs, norms, tris = [], [], [], []
    for j in range(rings + 1):
        phi = math.pi * j / rings
        y, rr = math.cos(phi), math.sin(phi)
        for i in range(seg + 1):
            th = math.tau * i / seg
            n = Vec3(rr * math.cos(th), y, rr * math.sin(th))
            verts.append(n * 0.5)
            norms.append(n)
            uvs.append((1 - i / seg, 1 - j / rings))
    for j in range(rings):
        for i in range(seg):
            a = j * (seg + 1) + i
            b = a + seg + 1
            tris += [(a, b, a + 1), (a + 1, b, b + 1)]
    return Mesh(vertices=verts, triangles=tris, uvs=uvs, normals=norms, mode="triangle")


def ring_mesh(inner, outer, seg=96):
    verts, uvs, tris = [], [], []
    for i in range(seg + 1):
        a = i * math.tau / seg
        c, s = math.cos(a), math.sin(a)
        verts += [Vec3(c * inner, 0, s * inner), Vec3(c * outer, 0, s * outer)]
        uvs += [(0, i / seg), (1, i / seg)]
    for i in range(seg):
        k = i * 2
        tris += [(k, k + 1, k + 3), (k, k + 3, k + 2)]
    return Mesh(vertices=verts, triangles=tris, uvs=uvs, mode="triangle")


class PlanetModel(Entity):
    """Raíz (posición, tamaño, orientación del usuario) + globo con textura que gira solo.

    `diameter` está en unidades de UI (cámara ortográfica con alto = 1).
    """

    def __init__(self, name, diameter, min_scale=0.5, max_scale=2.5, **kwargs):
        super().__init__(**kwargs)
        self.name_ = name
        self.base_diameter = diameter
        self.min_scale, self.max_scale = min_scale, max_scale
        self.user_scale = 1.0
        self.scale = diameter
        self.yaw, self.pitch, self.roll = 0.0, DEFAULT_PITCH, 0.0
        self.vel_yaw = self.vel_pitch = 0.0
        self.spin = SPIN[name]
        tex = _texture(name)
        self.globe = Entity(parent=self, model=uv_sphere(), texture=tex,
                            color=color.white if tex else color.rgb32(*FALLBACK_RGB[name]))
        if tex and name != "Sol":
            self.globe.shader = planet_shader
        if name == "Saturno":
            Entity(parent=self, model=ring_mesh(0.68, 1.25), double_sided=True,
                   color=color.rgba32(215, 195, 150, 190), rotation_z=14)

    def set_user_scale(self, s):
        self.user_scale = max(self.min_scale, min(self.max_scale, s))

    def drag(self, dx, dy, dt):
        """dx, dy: desplazamiento del cursor en unidades de UI."""
        dyaw, dpitch = -dx * ROTATE_SENS, dy * ROTATE_SENS
        self.yaw += dyaw
        self.pitch = max(-85, min(85, self.pitch + dpitch))
        k = 0.35
        self.vel_yaw += (dyaw / max(dt, 1e-3) - self.vel_yaw) * k
        self.vel_pitch += (dpitch / max(dt, 1e-3) - self.vel_pitch) * k
        self.vel_yaw = max(-MAX_SPIN, min(MAX_SPIN, self.vel_yaw))
        self.vel_pitch = max(-MAX_SPIN, min(MAX_SPIN, self.vel_pitch))

    def step(self, dt, dragging=False, size_mult=1.0):
        if not dragging:  # inercia que se apaga sola
            self.yaw += self.vel_yaw * dt
            self.pitch = max(-85, min(85, self.pitch + self.vel_pitch * dt))
            decay = math.exp(-INERTIA_DECAY * dt)
            self.vel_yaw *= decay
            self.vel_pitch *= decay
        target = self.base_diameter * self.user_scale * size_mult
        self.scale = self.scale_x + (target - self.scale_x) * min(1, dt * 5)
        self.rotation = (self.pitch, self.yaw, self.roll)
        self.globe.rotation_y += self.spin * dt

    def dispose(self):
        destroy(self)
