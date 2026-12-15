import { describe, expect, it } from 'vitest';
import { clearBitmap, createBitmap, getPixel, setPixel } from '../../src/lcd/bitmap';
import { LCD_HEIGHT, LCD_WIDTH, TEXT_COLUMNS, TEXT_ROWS } from '../../src/lcd/geometry';
import { DEFAULT_PALETTE, renderBitmap, type LcdContext } from '../../src/lcd/renderer';
import { computeLcdScale } from '../../src/lcd/scale';

describe('Geometrie (D-02)', () => {
  it('bildet 4 Zeilen à 16 Zeichen ab (Handbuch)', () => {
    expect(TEXT_COLUMNS).toBe(16);
    expect(TEXT_ROWS).toBe(4);
  });

  it('hat eine Punktmatrix mit positiver ganzzahliger Größe', () => {
    expect(Number.isInteger(LCD_WIDTH)).toBe(true);
    expect(Number.isInteger(LCD_HEIGHT)).toBe(true);
    expect(LCD_WIDTH % TEXT_COLUMNS).toBe(0);
    expect(LCD_HEIGHT).toBeGreaterThan(0);
  });
});

describe('Bitmap', () => {
  it('startet leer und setzt/liest Pixel', () => {
    const bitmap = createBitmap(4, 3);
    expect(bitmap.data).toHaveLength(12);
    expect(getPixel(bitmap, 2, 1)).toBe(false);
    setPixel(bitmap, 2, 1, true);
    expect(getPixel(bitmap, 2, 1)).toBe(true);
    expect(bitmap.data[1 * 4 + 2]).toBe(1);
    setPixel(bitmap, 2, 1, false);
    expect(getPixel(bitmap, 2, 1)).toBe(false);
  });

  it('schneidet Koordinaten außerhalb ab', () => {
    const bitmap = createBitmap(2, 2);
    for (const [x, y] of [
      [-1, 0],
      [0, -1],
      [2, 0],
      [0, 2],
      [0.5, 0],
    ] as const) {
      setPixel(bitmap, x, y, true);
      expect(getPixel(bitmap, x, y)).toBe(false);
    }
    expect([...bitmap.data]).toEqual([0, 0, 0, 0]);
  });

  it('lässt sich löschen', () => {
    const bitmap = createBitmap(2, 2);
    setPixel(bitmap, 0, 0, true);
    setPixel(bitmap, 1, 1, true);
    clearBitmap(bitmap);
    expect([...bitmap.data]).toEqual([0, 0, 0, 0]);
  });

  it('lehnt ungültige Größen ab', () => {
    expect(() => createBitmap(0, 1)).toThrow(RangeError);
    expect(() => createBitmap(1, -1)).toThrow(RangeError);
    expect(() => createBitmap(1.5, 1)).toThrow(RangeError);
  });
});

describe('Skalierung (D-05)', () => {
  const base = { lcdWidth: 96, lcdHeight: 40 } as const;

  it('wählt den größten ganzzahligen Faktor, der passt', () => {
    const result = computeLcdScale({ ...base, availableWidth: 400, availableHeight: 200, devicePixelRatio: 1 });
    expect(result.scale).toBe(4);
    expect(result.backingWidth).toBe(384);
    expect(result.backingHeight).toBe(160);
    expect(result.cssWidth).toBe(384);
    expect(result.cssHeight).toBe(160);
  });

  it('wird von der knapperen Dimension begrenzt', () => {
    const result = computeLcdScale({ ...base, availableWidth: 1000, availableHeight: 85, devicePixelRatio: 1 });
    expect(result.scale).toBe(2);
  });

  it('rechnet in Gerätepixeln (devicePixelRatio)', () => {
    const result = computeLcdScale({ ...base, availableWidth: 300, availableHeight: 200, devicePixelRatio: 2 });
    expect(result.scale).toBe(6);
    expect(result.backingWidth).toBe(576);
    expect(result.cssWidth).toBe(288);
    expect(result.cssHeight).toBe(120);
  });

  it('nutzt auch gebrochene devicePixelRatio pixelgenau', () => {
    const result = computeLcdScale({ ...base, availableWidth: 300, availableHeight: 200, devicePixelRatio: 1.5 });
    expect(result.scale).toBe(4);
    expect(result.backingWidth).toBe(384);
    expect(result.cssWidth).toBeCloseTo(256);
  });

  it('fällt auf Faktor 1 und devicePixelRatio 1 zurück', () => {
    expect(computeLcdScale({ ...base, availableWidth: 10, availableHeight: 10, devicePixelRatio: 1 }).scale).toBe(1);
    expect(computeLcdScale({ ...base, availableWidth: -5, availableHeight: 10, devicePixelRatio: 1 }).scale).toBe(1);
    const invalid = computeLcdScale({ ...base, availableWidth: 200, availableHeight: 200, devicePixelRatio: Number.NaN });
    expect(invalid.scale).toBe(2);
    expect(invalid.cssWidth).toBe(192);
    expect(computeLcdScale({ ...base, availableWidth: 200, availableHeight: 200, devicePixelRatio: 0 }).scale).toBe(2);
  });
});

describe('Renderer (D-01)', () => {
  interface Call {
    readonly op: string;
    readonly args: readonly number[];
    readonly fillStyle: string;
  }

  function recordingContext(): { ctx: LcdContext; calls: Call[] } {
    const calls: Call[] = [];
    const state = { fillStyle: '' };
    const record = (op: string, args: number[]): void => {
      calls.push({ op, args, fillStyle: state.fillStyle });
    };
    const ctx = {
      get fillStyle(): string {
        return state.fillStyle;
      },
      set fillStyle(value: string) {
        state.fillStyle = value;
      },
      fillRect: (...args: number[]) => {
        record('fillRect', args);
      },
      beginPath: () => {
        record('beginPath', []);
      },
      rect: (...args: number[]) => {
        record('rect', args);
      },
      fill: () => {
        record('fill', []);
      },
    };
    return { ctx, calls };
  }

  it('zeichnet Hintergrund und jedes Pixel genau einmal', () => {
    const bitmap = createBitmap(3, 2);
    setPixel(bitmap, 1, 0, true);
    const { ctx, calls } = recordingContext();
    const palette = { ...DEFAULT_PALETTE, pixelOff: '#b7c1a8' };
    renderBitmap(ctx, bitmap, 4, 1, palette);

    expect(calls[0]).toEqual({ op: 'fillRect', args: [0, 0, 12, 8], fillStyle: palette.background });
    const rects = calls.filter((call) => call.op === 'rect');
    expect(rects).toHaveLength(6);
    const fills = calls.filter((call) => call.op === 'fill').map((call) => call.fillStyle);
    expect(fills).toEqual([palette.pixelOff, palette.pixelOn]);

    // Das eingeschaltete Pixel (1, 0) kommt als einziges nach dem zweiten beginPath.
    const secondPath = calls.map((call) => call.op).lastIndexOf('beginPath');
    const onRects = calls.slice(secondPath).filter((call) => call.op === 'rect');
    expect(onRects).toEqual([{ op: 'rect', args: [4, 0, 3, 3], fillStyle: palette.pixelOff }]);
  });

  it('zeichnet ausgeschaltete Pixel in der Standardpalette nicht (kein Gitter)', () => {
    const bitmap = createBitmap(3, 2);
    setPixel(bitmap, 1, 0, true);
    const { ctx, calls } = recordingContext();
    renderBitmap(ctx, bitmap, 4, 0, DEFAULT_PALETTE);
    expect(calls.filter((call) => call.op === 'rect')).toHaveLength(1);
    expect(calls.filter((call) => call.op === 'fill').map((call) => call.fillStyle)).toEqual([DEFAULT_PALETTE.pixelOn]);
  });

  it('füllt ohne Gitter die ganze Zelle', () => {
    const bitmap = createBitmap(1, 1);
    setPixel(bitmap, 0, 0, true);
    const { ctx, calls } = recordingContext();
    renderBitmap(ctx, bitmap, 2, 0, DEFAULT_PALETTE);
    expect(calls.find((call) => call.op === 'rect')?.args).toEqual([0, 0, 2, 2]);
  });
});
