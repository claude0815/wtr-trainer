/**
 * Pixelgenaue Skalierung des LCD (SPEC D-05).
 *
 * Ein LCD-Pixel wird immer auf eine ganze Zahl von Gerätepixeln abgebildet,
 * damit die Punktmatrix am Beamer scharf bleibt. Die Canvas-Größe in
 * Gerätepixeln entspricht genau der Matrix × Faktor; die CSS-Größe ergibt sich
 * aus devicePixelRatio.
 */

export interface LcdScaleInput {
  /** Verfügbare Breite in CSS-Pixeln. */
  readonly availableWidth: number;
  /** Verfügbare Höhe in CSS-Pixeln. */
  readonly availableHeight: number;
  readonly devicePixelRatio: number;
  /** Größe der Punktmatrix in LCD-Pixeln. */
  readonly lcdWidth: number;
  readonly lcdHeight: number;
}

export interface LcdScale {
  /** Gerätepixel pro LCD-Pixel (ganzzahlig, ≥ 1). */
  readonly scale: number;
  /** Größe des Canvas-Puffers in Gerätepixeln. */
  readonly backingWidth: number;
  readonly backingHeight: number;
  /** Darstellungsgröße in CSS-Pixeln. */
  readonly cssWidth: number;
  readonly cssHeight: number;
}

export function computeLcdScale(input: LcdScaleInput): LcdScale {
  const dpr = Number.isFinite(input.devicePixelRatio) && input.devicePixelRatio > 0 ? input.devicePixelRatio : 1;
  const maxX = Math.floor((Math.max(0, input.availableWidth) * dpr) / input.lcdWidth);
  const maxY = Math.floor((Math.max(0, input.availableHeight) * dpr) / input.lcdHeight);
  const scale = Math.max(1, Math.min(maxX, maxY));
  const backingWidth = input.lcdWidth * scale;
  const backingHeight = input.lcdHeight * scale;
  return {
    scale,
    backingWidth,
    backingHeight,
    cssWidth: backingWidth / dpr,
    cssHeight: backingHeight / dpr,
  };
}
