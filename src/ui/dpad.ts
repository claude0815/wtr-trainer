import type { ArrowKeyId } from '../core/keys';

/**
 * Radius (relativ zur Kantenlänge) um die Mitte des Steuerkreuzes, in dem
 * keine Richtung eindeutig ist. Eine Berührung genau in der Mitte löst nichts aus.
 */
export const DPAD_DEAD_ZONE = 0.08;

/**
 * Richtung des Steuerkreuzes aus dem Berührungspunkt (SPEC 3.1).
 * Das Quadrat wird entlang der Diagonalen in vier Dreiecke geteilt.
 *
 * @param x Abstand vom linken Rand
 * @param y Abstand vom oberen Rand
 */
export function dpadDirection(x: number, y: number, width: number, height: number): ArrowKeyId | null {
  if (width <= 0 || height <= 0) {
    return null;
  }
  const dx = x / width - 0.5;
  const dy = y / height - 0.5;
  if (Math.hypot(dx, dy) < DPAD_DEAD_ZONE) {
    return null;
  }
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx < 0 ? 'left' : 'right';
  }
  return dy < 0 ? 'up' : 'down';
}
