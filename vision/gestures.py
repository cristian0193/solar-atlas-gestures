"""Reconocimiento de gestos a partir de los 21 landmarks de MediaPipe (coords normalizadas)."""
import math

WRIST, THUMB_TIP, INDEX_TIP, MIDDLE_MCP = 0, 4, 8, 9
FINGER_TIPS = (8, 12, 16, 20)
FINGER_PIPS = (6, 10, 14, 18)

PINCH_ON = 0.30   # distancia pulgar-índice / tamaño de palma para activar
PINCH_OFF = 0.50  # para desactivar (histéresis, evita parpadeo)


def _dist(a, b):
    return math.hypot(a.x - b.x, a.y - b.y)


def pinch_ratio(lm):
    palm = _dist(lm[WRIST], lm[MIDDLE_MCP]) or 1e-6
    return _dist(lm[THUMB_TIP], lm[INDEX_TIP]) / palm


def update_pinch(lm, was_pinching):
    r = pinch_ratio(lm)
    return r < (PINCH_OFF if was_pinching else PINCH_ON)


def is_open_palm(lm):
    """Palma abierta: los 4 dedos extendidos (punta más lejos de la muñeca que la articulación PIP)."""
    return all(_dist(lm[t], lm[WRIST]) > _dist(lm[p], lm[WRIST]) * 1.1
               for t, p in zip(FINGER_TIPS, FINGER_PIPS))
