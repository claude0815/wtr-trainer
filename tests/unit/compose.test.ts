import { describe, expect, it } from 'vitest';
import type { PrimaryKeyId } from '../../src/core/keys';
import { buildScreen, type ScreenModel, type StatusModel } from '../../src/core/screen';
import { createInitialState, reduce } from '../../src/core/state';
import { getPixel, type Bitmap } from '../../src/lcd/bitmap';
import { STATUS_POSITIONS, composeScreen } from '../../src/lcd/compose';
import {
  LARGE_FONT,
  LARGE_GLYPH_HEIGHT,
  LARGE_GLYPH_WIDTH,
  SMALL_FONT,
  SMALL_GLYPH_HEIGHT,
  smallTextWidth,
} from '../../src/lcd/fonts';
import { LCD_HEIGHT, LCD_WIDTH, STATUS_BAR_HEIGHT } from '../../src/lcd/geometry';
import { contrastPalette } from '../../src/lcd/renderer';

const STATUS: StatusModel = {
  second: false,
  fix: false,
  notation: null,
  angle: 'DEG',
  up: false,
  down: false,
  multiTap: false,
};

function screenFor(keys: string): ScreenModel {
  const state = keys
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .reduce((current, key) => reduce(current, key as PrimaryKeyId), createInitialState());
  return buildScreen(state);
}

function countOn(bitmap: Bitmap, x0 = 0, y0 = 0, x1 = bitmap.width, y1 = bitmap.height): number {
  let count = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (getPixel(bitmap, x, y)) {
        count++;
      }
    }
  }
  return count;
}

describe('Pixelschriften (D-03)', () => {
  it('große Glyphen sind genau 5 × 7', () => {
    for (const [key, glyph] of LARGE_FONT) {
      expect(glyph.height, key).toBe(LARGE_GLYPH_HEIGHT);
      for (const row of glyph.rows) {
        expect(row, key).toMatch(/^[#.]{5}$/);
      }
      expect(glyph.width, key).toBe(LARGE_GLYPH_WIDTH);
    }
  });

  it('kleine Glyphen sind 5 hoch mit gleich breiten Zeilen', () => {
    for (const [key, glyph] of SMALL_FONT) {
      expect(glyph.height, key).toBe(SMALL_GLYPH_HEIGHT);
      expect(new Set(glyph.rows.map((row) => row.length)).size, key).toBe(1);
    }
  });

  it('enthält alle Zeichen der Phase-1-Texte', () => {
    const texts = [
      'Syntax',
      'Division by 0',
      'Overflow',
      'Expression is too long',
      'RECALL VAR',
      'CLEAR VAR',
      '1:Yes',
      '2:No',
      'MEMORY CLEARED',
      'WTR-Trainer',
      '0123456789.+−*/()=→⁻ᴇ…↑↓',
    ];
    for (const ch of texts.join('')) {
      expect(LARGE_FONT.has(ch), ch).toBe(true);
    }
    for (const name of ['x', 'y', 'z', 't', 'a', 'b', 'c', 'd']) {
      expect(LARGE_FONT.has(`var:${name}`)).toBe(true);
    }
    for (const ch of 'DEGREE RADIAN GRADIAN NORMAL SCI ENG FLOAT 0123456789 REAL a+bi FORMULAPR CLASSIC 2ND FIX ▲▼▶') {
      expect(SMALL_FONT.has(ch), ch).toBe(true);
    }
  });

  it('misst Textbreiten der kleinen Schrift', () => {
    expect(smallTextWidth('')).toBe(0);
    expect(smallTextWidth('DEG')).toBe(11);
    expect(smallTextWidth('M')).toBe(5);
    // Die längste Zeile des Mode-Bildschirms passt in 96 Pixel.
    expect(1 + smallTextWidth('FLOAT') + 10 * (4 + 3)).toBeLessThanOrEqual(LCD_WIDTH);
  });
});

describe('Bildschirmaufbau', () => {
  it('ist im ausgeschalteten Zustand leer', () => {
    const bitmap = composeScreen({ kind: 'off' }, true);
    expect(bitmap.width).toBe(LCD_WIDTH);
    expect(bitmap.height).toBe(LCD_HEIGHT);
    expect(countOn(bitmap)).toBe(0);
  });

  it('zeigt den Block-Cursor im Wechsel', () => {
    const screen = screenFor('');
    const on = composeScreen(screen, true);
    const off = composeScreen(screen, false);
    // Zelle 0 der ersten Textzeile: 5 × 7 Pixel an bzw. aus.
    expect(countOn(on, 0, STATUS_BAR_HEIGHT, 5, STATUS_BAR_HEIGHT + 7)).toBe(35);
    expect(countOn(off, 0, STATUS_BAR_HEIGHT, 5, STATUS_BAR_HEIGHT + 7)).toBe(0);
  });

  it('zeigt Einfüge- und Limit-Cursor', () => {
    const insert = composeScreen(
      { kind: 'cells', status: STATUS, rows: [[{ glyph: ' ', cursor: 'insert' }], [], [], []] },
      true,
    );
    expect(countOn(insert, 0, STATUS_BAR_HEIGHT + 7, 6, STATUS_BAR_HEIGHT + 8)).toBe(5);
    const limit = composeScreen(
      { kind: 'cells', status: STATUS, rows: [[{ glyph: '1', cursor: 'limit' }], [], [], []] },
      true,
    );
    expect(countOn(limit, 0, STATUS_BAR_HEIGHT, 5, STATUS_BAR_HEIGHT + 7)).toBe(18);
  });

  it('invertiert hervorgehobene Zellen', () => {
    const bitmap = composeScreen(
      { kind: 'cells', status: STATUS, rows: [[{ glyph: ' ', inverted: true }], [], [], []] },
      false,
    );
    expect(countOn(bitmap, 0, STATUS_BAR_HEIGHT, 6, STATUS_BAR_HEIGHT + 8)).toBe(48);
  });

  it('zeichnet unbekannte Glyphen als Fragezeichen', () => {
    const unknown = composeScreen({ kind: 'cells', status: STATUS, rows: [[{ glyph: '§' }], [], [], []] }, false);
    const question = composeScreen({ kind: 'cells', status: STATUS, rows: [[{ glyph: '?' }], [], [], []] }, false);
    expect([...unknown.data]).toEqual([...question.data]);
  });

  it('zeigt die Indikatoren der Statuszeile', () => {
    const empty = composeScreen({ kind: 'cells', status: STATUS, rows: [[], [], [], []] }, false);
    const all = composeScreen(
      {
        kind: 'cells',
        status: { second: true, fix: true, notation: 'SCI', angle: 'RAD', up: true, down: true, multiTap: true },
        rows: [[], [], [], []],
      },
      false,
    );
    expect(countOn(empty, 0, 0, STATUS_POSITIONS.angle, STATUS_BAR_HEIGHT)).toBe(0);
    for (const x of [STATUS_POSITIONS.second, STATUS_POSITIONS.fix, STATUS_POSITIONS.notation, STATUS_POSITIONS.up]) {
      expect(countOn(all, x, 0, x + 5, STATUS_BAR_HEIGHT), String(x)).toBeGreaterThan(0);
    }
    expect(countOn(all, STATUS_POSITIONS.multiTap, 0, LCD_WIDTH, STATUS_BAR_HEIGHT)).toBeGreaterThan(0);
  });

  it('zeigt den Mode-Bildschirm über die volle Höhe mit blinkendem Cursor', () => {
    const screen = screenFor('mode');
    const on = composeScreen(screen, true);
    const off = composeScreen(screen, false);
    // Zeile 1 (DEGREE gewählt, Cursor darauf): Hervorhebung wechselt mit dem Blinken.
    expect(countOn(off, 0, 0, 25, 6)).toBeGreaterThan(countOn(on, 0, 0, 25, 6));
    // Die letzte Zeile (FORMULAPR) liegt unterhalb der 32 Textpixel.
    expect(countOn(off, 0, 29, LCD_WIDTH, LCD_HEIGHT)).toBeGreaterThan(0);
  });
});

describe('Kontrast (C-143)', () => {
  it('liefert hellere und dunklere Pixel', () => {
    const low = contrastPalette(0, 9);
    const high = contrastPalette(8, 9);
    expect(low.pixelOn).not.toBe(high.pixelOn);
    expect(parseInt(low.pixelOn.slice(1, 3), 16)).toBeGreaterThan(parseInt(high.pixelOn.slice(1, 3), 16));
    expect(contrastPalette(5, 1).pixelOn).toBe(high.pixelOn);
    expect(low.background).toBe(high.background);
  });
});
