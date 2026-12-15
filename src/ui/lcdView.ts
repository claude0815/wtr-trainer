import { createBitmap, type Bitmap } from '../lcd/bitmap';
import { LCD_HEIGHT, LCD_WIDTH } from '../lcd/geometry';
import { DEFAULT_PALETTE, renderBitmap, type LcdPalette } from '../lcd/renderer';
import { computeLcdScale, type LcdScale } from '../lcd/scale';
import { h } from './dom';

/**
 * LCD-Ansicht: `<canvas>` mit pixelgenauer Punktmatrix (D-01, D-05).
 * Passt den ganzzahligen Skalierungsfaktor an verfügbare Fläche und
 * devicePixelRatio an.
 */
export interface LcdView {
  readonly element: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  setBitmap(bitmap: Bitmap): void;
  setPalette(palette: LcdPalette): void;
  /** Aktueller Skalierungsfaktor (für Tests und Screenshots). */
  currentScale(): LcdScale | undefined;
  destroy(): void;
}

export function createLcdView(
  initialPalette: LcdPalette = DEFAULT_PALETTE,
  options: { readonly variant?: 'device' | 'stage' } = {},
): LcdView {
  let palette = initialPalette;
  const stage = options.variant === 'stage';
  const canvas = h('canvas', stage ? 'lcd__canvas-stage' : 'lcd__canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Anzeige des Rechners');
  canvas.width = LCD_WIDTH;
  canvas.height = LCD_HEIGHT;
  const screen = h('div', 'lcd__screen', canvas);
  const element = h('div', stage ? 'lcd lcd--stage' : 'lcd', screen);

  const context = canvas.getContext('2d', { alpha: false });
  let bitmap = createBitmap(LCD_WIDTH, LCD_HEIGHT);
  let scale: LcdScale | undefined;

  const draw = (): void => {
    if (!context || !scale) {
      return;
    }
    renderBitmap(context, bitmap, scale.scale, 0, palette);
  };

  const layout = (): void => {
    const style = getComputedStyle(screen);
    const width = screen.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const height = screen.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    if (width <= 0 || height <= 0) {
      return;
    }
    const next = computeLcdScale({
      availableWidth: width,
      availableHeight: height,
      devicePixelRatio: window.devicePixelRatio,
      lcdWidth: bitmap.width,
      lcdHeight: bitmap.height,
    });
    canvas.width = next.backingWidth;
    canvas.height = next.backingHeight;
    canvas.style.width = `${next.cssWidth}px`;
    canvas.style.height = `${next.cssHeight}px`;
    canvas.dataset['scale'] = String(next.scale);
    scale = next;
    draw();
  };

  const resizeObserver = new ResizeObserver(layout);
  resizeObserver.observe(screen);

  // Browser-Zoom und Wechsel zwischen Bildschirmen ändern devicePixelRatio.
  let dprQuery: MediaQueryList | undefined;
  const watchDpr = (): void => {
    dprQuery?.removeEventListener('change', onDprChange);
    dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    dprQuery.addEventListener('change', onDprChange);
  };
  function onDprChange(): void {
    watchDpr();
    layout();
  }
  watchDpr();

  return {
    element,
    canvas,
    setBitmap(next) {
      const sizeChanged = next.width !== bitmap.width || next.height !== bitmap.height;
      bitmap = next;
      if (sizeChanged) {
        layout();
      } else {
        draw();
      }
    },
    setPalette(next) {
      if (next.pixelOn !== palette.pixelOn || next.pixelOff !== palette.pixelOff || next.background !== palette.background) {
        palette = next;
        draw();
      }
    },
    currentScale: () => scale,
    destroy() {
      resizeObserver.disconnect();
      dprQuery?.removeEventListener('change', onDprChange);
    },
  };
}
