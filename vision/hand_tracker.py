"""Hilo de visión: cámara + MediaPipe HandLandmarker -> estado compartido de manos."""
import threading
import time
from dataclasses import dataclass
from pathlib import Path

import cv2
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

from . import gestures

MODEL_PATH = Path(__file__).resolve().parent.parent / "assets" / "hand_landmarker.task"
SMOOTH = 0.45  # 0..1, mayor = más reactivo, menor = más suave


@dataclass
class Hand:
    x: float          # 0..1 (espejado, 0 = izquierda de la pantalla)
    y: float          # 0..1 (0 = arriba)
    pinch: bool
    open_palm: bool


class HandTracker:
    def __init__(self, camera_index=0, show_preview=True, show_window=False):
        self.camera_index = camera_index
        self.show_preview = show_preview   # dibuja landmarks y genera la imagen de vista previa
        self.show_window = show_window     # ventana aparte de OpenCV (solo para pruebas del módulo)
        self._preview = None               # bytes BGRA 320x240, volteados verticalmente (orden de textura)
        self._preview_id = 0
        self._hands: list[Hand] = []
        self._lock = threading.Lock()
        self._running = False
        self._thread = None
        self._pinch_state: dict[int, bool] = {}
        self._smooth: dict[int, tuple[float, float]] = {}
        self.fps = 0.0
        self.error = None

    def start(self):
        if not MODEL_PATH.exists():
            self.error = f"Falta el modelo: {MODEL_PATH}"
            return False
        self._running = True
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self._thread.start()
        return True

    def stop(self):
        self._running = False

    PREVIEW_SIZE = (320, 240)

    def get_preview(self):
        """(id, bytes BGRA, (ancho, alto)) de la última imagen de la cámara, lista para usar como textura."""
        with self._lock:
            return self._preview_id, self._preview, self.PREVIEW_SIZE

    def get_hands(self) -> list[Hand]:
        with self._lock:
            return list(self._hands)

    def _loop(self):
        cap = cv2.VideoCapture(self.camera_index, cv2.CAP_DSHOW)
        if not cap.isOpened():
            self.error = "No se pudo abrir la cámara"
            return
        # MJPG 640x480 a 60 FPS: menos datos por fotograma y menos latencia (si la cámara no lo admite, lo ignora)
        cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
        cap.set(cv2.CAP_PROP_FPS, 60)
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        opts = vision.HandLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=str(MODEL_PATH)),
            running_mode=vision.RunningMode.VIDEO,
            num_hands=2,
            min_hand_detection_confidence=0.6,
            min_tracking_confidence=0.5,
        )
        landmarker = vision.HandLandmarker.create_from_options(opts)
        t0, last, frames = time.time(), time.time(), 0
        while self._running:
            ok, frame = cap.read()
            if not ok:
                continue
            frame = cv2.flip(frame, 1)
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            res = landmarker.detect_for_video(image, int((time.time() - t0) * 1000))

            hands = []
            for i, lm in enumerate(res.hand_landmarks):
                tip = lm[gestures.INDEX_TIP]
                px, py = self._smooth.get(i, (tip.x, tip.y))
                px += (tip.x - px) * SMOOTH
                py += (tip.y - py) * SMOOTH
                self._smooth[i] = (px, py)
                pinch = gestures.update_pinch(lm, self._pinch_state.get(i, False))
                self._pinch_state[i] = pinch
                hands.append(Hand(px, py, pinch, gestures.is_open_palm(lm)))
                if self.show_preview:
                    h, w = frame.shape[:2]
                    for p in lm:
                        cv2.circle(frame, (int(p.x * w), int(p.y * h)), 3, (0, 255, 0), -1)
                    if pinch:
                        cv2.putText(frame, "PINCH", (int(px * w), int(py * h) - 12),
                                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 200, 255), 2)
            for k in list(self._smooth):
                if k >= len(hands):
                    self._smooth.pop(k); self._pinch_state.pop(k, None)
            with self._lock:
                self._hands = hands

            frames += 1
            now = time.time()
            if now - last >= 1:
                self.fps, frames, last = frames / (now - last), 0, now
            if self.show_preview:
                small = cv2.resize(frame, self.PREVIEW_SIZE)
                data = cv2.cvtColor(cv2.flip(small, 0), cv2.COLOR_BGR2BGRA).tobytes()
                with self._lock:
                    self._preview, self._preview_id = data, self._preview_id + 1
                if self.show_window:
                    cv2.putText(small, f"{self.fps:.0f} fps", (6, 20),
                                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
                    cv2.imshow("Camara (q para cerrar vista)", small)
                    if cv2.waitKey(1) & 0xFF == ord("q"):
                        self.show_window = False
                        cv2.destroyAllWindows()
        cap.release()
        landmarker.close()


if __name__ == "__main__":
    t = HandTracker(show_window=True)
    if not t.start():
        raise SystemExit(t.error)
    try:
        while True:
            time.sleep(0.5)
            print(t.get_hands(), f"{t.fps:.0f} fps", t.error or "")
    except KeyboardInterrupt:
        t.stop()
