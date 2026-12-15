import type { Bitmap } from './bitmap';

/** Farben des LCD. Eigenständig gewählt; nur Farben, keine Inhalte (D-01, D-07). */
export interface LcdPalette {
  /** Hintergrund (auch die Lücken zwischen den Pixeln). */
  readonly background: string;
  /**
   * Ausgeschaltetes Pixel. Festlegung der Lehrkraft (01.12.2026): wie der
   * Hintergrund – ein sichtbares Gitter aus ausgeschalteten Pixeln wirkte wie
   * Linien quer durch die Anzeige.
   */
  readonly pixelOff: string;
  /** Eingeschaltetes Pixel. */
  readonly pixelOn: string;
}

export const DEFAULT_PALETTE: LcdPalette = {
  background: '#c3ccb4',
  pixelOff: '#c3ccb4',
  pixelOn: '#1f261f',
};

/** D-07: Hochkontrast für schwache Beamer – schwarze Pixel auf weißem Grund. */
export const HIGH_CONTRAST_PALETTE: LcdPalette = {
  background: '#ffffff',
  pixelOff: '#ffffff',
  pixelOn: '#000000',
};

/** Ausschnitt der Canvas-API, den der Renderer braucht (testbar ohne DOM). */
export type LcdContext = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect' | 'beginPath' | 'rect' | 'fill'>;

/**
 * Zeichnet die Bitmap pixelgenau: Jedes LCD-Pixel wird zu einem Quadrat von
 * `scale − gap` Gerätepixeln. Die App zeichnet ohne Lücke (`gap` = 0):
 * Festlegung der Lehrkraft (01.12.2026) – Lücken zwischen den Pixeln wirkten
 * auf hochauflösenden Bildschirmen wie Linien durch die Zeichen.
 */
export function renderBitmap(ctx: LcdContext, bitmap: Bitmap, scale: number, gap: number, palette: LcdPalette): void {
  const size = scale - gap;
  const offset = Math.floor(gap / 2);

  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, bitmap.width * scale, bitmap.height * scale);

  // Ausgeschaltete Pixel nur zeichnen, wenn sie sich vom Hintergrund abheben.
  const layers = palette.pixelOff === palette.background ? [true] : [false, true];
  for (const on of layers) {
    ctx.beginPath();
    for (let y = 0; y < bitmap.height; y++) {
      for (let x = 0; x < bitmap.width; x++) {
        if ((bitmap.data[y * bitmap.width + x] === 1) === on) {
          ctx.rect(x * scale + offset, y * scale + offset, size, size);
        }
      }
    }
    ctx.fillStyle = on ? palette.pixelOn : palette.pixelOff;
    ctx.fill();
  }
}

function mix(from: readonly [number, number, number], to: readonly [number, number, number], t: number): string {
  const channel = (index: 0 | 1 | 2): string =>
    Math.round(from[index] + (to[index] - from[index]) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

/**
 * Palette für eine Kontraststufe (C-143). Nur die Pixelfarben ändern sich:
 * niedrige Stufen = blasse Pixel, hohe Stufen = dunkle Pixel.
 */
export function contrastPalette(level: number, levels: number): LcdPalette {
  const background: [number, number, number] = [0xc3, 0xcc, 0xb4];
  const black: [number, number, number] = [0x10, 0x14, 0x10];
  const t = levels <= 1 ? 1 : Math.min(1, Math.max(0, level / (levels - 1)));
  return {
    background: DEFAULT_PALETTE.background,
    pixelOff: DEFAULT_PALETTE.pixelOff,
    pixelOn: mix(background, black, 0.55 + 0.45 * t),
  };
}
