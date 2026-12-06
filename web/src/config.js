// Parámetros de interacción: mismos valores que la versión de escritorio (Python).
export const CFG = {
  // permanencia (segundos)
  OPEN_SECONDS: 2,      // sobre una tarjeta para abrirla
  GRACE_SECONDS: 0.3,   // tolera que el cursor salga un instante (temblor de la mano)
  BACK_SECONDS: 2,      // sobre el botón Volver
  NAV_SECONDS: 1.2,     // sobre Anterior / Siguiente
  PALM_SECONDS: 1,      // palma abierta para volver

  // manipulación del planeta
  ROTATE_SENS: 220,     // grados por alto de pantalla al arrastrar (menor = más lento)
  ZOOM_SENS: 0.6,       // exponente sobre la razón de distancias entre manos (<1 = más lento)
  ROLL_SENS: 0.6,       // inclinación con dos manos
  TOUCH_ZOOM_SENS: 1,   // pellizco de dos dedos en pantalla táctil (natural)
  WHEEL_STEP: 1.06,
  MAX_SPIN: 250,        // °/s máx. de la inercia
  INERTIA_DECAY: 4.5,   // mayor = la inercia se apaga antes
  SCALE_LERP: 5,
  HOVER_SCALE: 1.12,
  MIN_SCALE: 0.5,
  MAX_SCALE: 2.4,
  DEFAULT_PITCH: 16,    // inclinación inicial (se ven los anillos de Saturno)

  // mano
  PINCH_ON: 0.30,       // distancia pulgar-índice / tamaño de palma
  PINCH_OFF: 0.50,      // histéresis
  SMOOTH: 0.45,         // 0..1, mayor = más reactivo
  HAND_MARGIN: 0.08,    // zona muerta en los bordes de la cámara: permite llegar a los bordes de la pantalla
  MAX_DT: 0.05,
};
