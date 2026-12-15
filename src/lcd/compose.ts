import type { Cell, CursorView, ModeOptionView, PixelRect, ScreenModel, StatusModel } from '../core/screen';
import type { DrawOp } from '../formulapr/layout';
import { createBitmap, setPixel, type Bitmap } from './bitmap';
import {
  LARGE_CELL_HEIGHT,
  LARGE_CELL_WIDTH,
  LARGE_FONT,
  LARGE_GLYPH_HEIGHT,
  LARGE_GLYPH_WIDTH,
  SMALL_FONT,
  SMALL_GLYPH_HEIGHT,
  SMALL_LETTER_SPACING,
  smallTextWidth,
  type Glyph,
} from './fonts';
import { LCD_HEIGHT, LCD_WIDTH, STATUS_BAR_HEIGHT } from './geometry';

/**
 * Setzt ein Bildschirm-Modell in die Punktmatrix um.
 *
 * @param blinkOn Phase des Cursor-Blinkens (C-24). Die Oberfläche schaltet sie um.
 */
export function composeScreen(screen: ScreenModel, blinkOn: boolean): Bitmap {
  const bitmap = createBitmap(LCD_WIDTH, LCD_HEIGHT);
  switch (screen.kind) {
    case 'off':
      break;
    case 'cells':
      drawStatus(bitmap, screen.status);
      screen.rows.forEach((row, index) => {
        drawCellRow(bitmap, row, STATUS_BAR_HEIGHT + index * LARGE_CELL_HEIGHT, blinkOn);
      });
      break;
    case 'mode':
      drawModeScreen(bitmap, screen.rows, blinkOn);
      break;
    case 'math':
      drawStatus(bitmap, screen.status);
      drawMath(bitmap, screen.ops, screen.inverts, screen.cursor, blinkOn);
      break;
  }
  return bitmap;
}

/** Setzt ein Pixel im Textbereich (unterhalb der Statuszeile). */
function setText(bitmap: Bitmap, x: number, y: number, on: boolean): void {
  const row = y + STATUS_BAR_HEIGHT;
  if (row >= STATUS_BAR_HEIGHT) {
    setPixel(bitmap, x, row, on);
  }
}

function drawOp(bitmap: Bitmap, op: DrawOp): void {
  switch (op.kind) {
    case 'glyph': {
      const glyph = op.font === 'large' ? largeGlyph(op.glyph) : smallGlyph(op.glyph);
      glyph.rows.forEach((row, dy) => {
        for (let dx = 0; dx < row.length; dx++) {
          if (row[dx] === '#') {
            setText(bitmap, op.x + dx, op.y + dy, true);
          }
        }
      });
      break;
    }
    case 'hline':
      for (let dx = 0; dx < op.w; dx++) {
        setText(bitmap, op.x + dx, op.y, true);
      }
      break;
    case 'pixel':
      setText(bitmap, op.x, op.y, true);
      break;
    case 'placeholder':
      // Gerätefoto: leerer Platzhalter als gepunktetes Kästchen.
      for (let dy = 0; dy < op.h; dy++) {
        for (let dx = 0; dx < op.w; dx++) {
          const border = dx === 0 || dy === 0 || dx === op.w - 1 || dy === op.h - 1;
          if (border && (dx + dy) % 2 === 0) {
            setText(bitmap, op.x + dx, op.y + dy, true);
          }
        }
      }
      break;
  }
}

function invertRect(bitmap: Bitmap, rect: PixelRect): void {
  for (let dy = 0; dy < rect.h; dy++) {
    for (let dx = 0; dx < rect.w; dx++) {
      const x = rect.x + dx;
      const y = rect.y + dy + STATUS_BAR_HEIGHT;
      if (y >= STATUS_BAR_HEIGHT && y < bitmap.height && x >= 0 && x < bitmap.width) {
        bitmap.data[y * bitmap.width + x] = bitmap.data[y * bitmap.width + x] === 1 ? 0 : 1;
      }
    }
  }
}

function drawMath(
  bitmap: Bitmap,
  ops: readonly DrawOp[],
  inverts: readonly PixelRect[],
  cursor: CursorView | null,
  blinkOn: boolean,
): void {
  for (const op of ops) {
    drawOp(bitmap, op);
  }
  for (const rect of inverts) {
    invertRect(bitmap, rect);
  }
  if (!cursor || !blinkOn) {
    return;
  }
  for (let dy = 0; dy < cursor.h; dy++) {
    for (let dx = 0; dx < cursor.w; dx++) {
      if (cursor.kind === 'block') {
        setText(bitmap, cursor.x + dx, cursor.y + dy, true);
      } else if (cursor.kind === 'limit') {
        setText(bitmap, cursor.x + dx, cursor.y + dy, (dx + dy) % 2 === 0);
      }
    }
  }
  if (cursor.kind === 'insert') {
    for (let dx = 0; dx < cursor.w; dx++) {
      setText(bitmap, cursor.x + dx, cursor.y + cursor.h, true);
    }
  }
}

function fillRect(bitmap: Bitmap, x: number, y: number, width: number, height: number, on: boolean): void {
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      setPixel(bitmap, x + dx, y + dy, on);
    }
  }
}

/** Zeichnet eine Glyphe; `inverted` setzt die Glyphenpixel aus statt an. */
function drawGlyph(bitmap: Bitmap, glyph: Glyph, x: number, y: number, inverted = false): void {
  glyph.rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      if (row[dx] === '#') {
        setPixel(bitmap, x + dx, y + dy, !inverted);
      }
    }
  });
}

function largeGlyph(key: string): Glyph {
  return LARGE_FONT.get(key) ?? LARGE_FONT.get('?') ?? { width: 0, height: 0, rows: [] };
}

function smallGlyph(key: string): Glyph {
  return SMALL_FONT.get(key) ?? SMALL_FONT.get('?') ?? { width: 0, height: 0, rows: [] };
}

function drawCellRow(bitmap: Bitmap, row: readonly Cell[], y: number, blinkOn: boolean): void {
  row.forEach((cell, column) => {
    const x = column * LARGE_CELL_WIDTH;
    if (cell.inverted) {
      fillRect(bitmap, x, y, LARGE_CELL_WIDTH, LARGE_CELL_HEIGHT, true);
    }
    const cursorVisible = cell.cursor !== undefined && blinkOn;
    if (cursorVisible && cell.cursor === 'block') {
      // Block-Cursor überdeckt das Zeichen; im Wechsel erscheint das Zeichen.
      fillRect(bitmap, x, y, LARGE_GLYPH_WIDTH, LARGE_GLYPH_HEIGHT, true);
      return;
    }
    if (cursorVisible && cell.cursor === 'limit') {
      for (let dy = 0; dy < LARGE_GLYPH_HEIGHT; dy++) {
        for (let dx = 0; dx < LARGE_GLYPH_WIDTH; dx++) {
          setPixel(bitmap, x + dx, y + dy, (dx + dy) % 2 === 0);
        }
      }
      return;
    }
    if (cell.glyph.startsWith('sub:')) {
      // Tiefgestellter Index (Konstanten im Menü): kleine Schrift im unteren Teil der Zelle.
      drawGlyph(bitmap, smallGlyph(cell.glyph.slice(4)), x, y + LARGE_GLYPH_HEIGHT - SMALL_GLYPH_HEIGHT + 1, cell.inverted === true);
    } else {
      drawGlyph(bitmap, largeGlyph(cell.glyph), x, y, cell.inverted === true);
    }
    if (cursorVisible && cell.cursor === 'insert') {
      fillRect(bitmap, x, y + LARGE_GLYPH_HEIGHT, LARGE_GLYPH_WIDTH, 1, true);
    }
  });
}

/** Zeichnet Text in der kleinen Schrift, gibt die Breite zurück. */
function drawSmallText(bitmap: Bitmap, text: string, x: number, y: number, inverted = false): number {
  let cursor = x;
  for (const ch of text) {
    const glyph = SMALL_FONT.get(ch);
    if (glyph) {
      drawGlyph(bitmap, glyph, cursor, y, inverted);
      cursor += glyph.width + SMALL_LETTER_SPACING;
    }
  }
  return smallTextWidth(text);
}

/**
 * Statuszeile (C-11, D-04). Reihenfolge und Lage nach Gerätefotos (auch ausgeschaltete
 * Segmente sichtbar): 2ND, FIX, …, SCI/ENG, DEG, ▲▼ rechts; Multi-Tap ganz rechts
 * (Handbuch-Abbildung). Am Gerät ist die Schrift feiner als die Punktmatrix; die App
 * nutzt die kleine Pixelschrift, die Anfänge liegen an den gemessenen Stellen.
 * UNVERIFIED: OQ-28 – Lage von RAD/GRAD, L1–L3 und weiterer Segmente.
 */
export const STATUS_POSITIONS = {
  second: 1,
  fix: 13,
  notation: 36,
  angle: 50,
  up: 82,
  down: 88,
  multiTap: 93,
} as const;

function drawStatus(bitmap: Bitmap, status: StatusModel): void {
  if (status.second) {
    drawSmallText(bitmap, '2ND', STATUS_POSITIONS.second, 0);
  }
  if (status.fix) {
    drawSmallText(bitmap, 'FIX', STATUS_POSITIONS.fix, 0);
  }
  if (status.notation) {
    drawSmallText(bitmap, status.notation, STATUS_POSITIONS.notation, 0);
  }
  drawSmallText(bitmap, status.angle, STATUS_POSITIONS.angle, 0);
  if (status.up) {
    drawSmallText(bitmap, '▲', STATUS_POSITIONS.up, 0);
  }
  if (status.down) {
    drawSmallText(bitmap, '▼', STATUS_POSITIONS.down, 0);
  }
  if (status.multiTap) {
    drawSmallText(bitmap, '▶', STATUS_POSITIONS.multiTap, 0);
  }
  if (status.listHeaders) {
    // Handbuch-Abbildungen: invertierte Spaltenköpfe L1, L2, L3 über den Spalten.
    LIST_HEADER_POSITIONS.forEach((x, index) => {
      fillRect(bitmap, x, 0, LIST_HEADER_WIDTH, STATUS_BAR_HEIGHT - 1, true);
      drawSmallText(bitmap, `L${index + 1}`, x + 1, 0, true);
    });
  }
}

/** Lage der Spaltenköpfe im Dateneditor (Spalten zu je 32 Pixeln). */
const LIST_HEADER_POSITIONS = [0, 32, 64] as const;
const LIST_HEADER_WIDTH = 9;

/** Abstand zwischen zwei Optionen einer Zeile im Mode-Bildschirm (Pixel). */
export const MODE_OPTION_GAP = 4;
/** Zeilenabstand im Mode-Bildschirm: 5 Zeilen über die volle Höhe. */
export const MODE_LINE_PITCH = 7;

/**
 * Mode-Bildschirm (C-10): gewählte Optionen invertiert, die Cursorposition blinkt.
 * UNVERIFIED: OQ-02 – genaue Abstände; die Handbuch-Abbildung zeigt 5 Zeilen ohne Statuszeile.
 */
function drawModeScreen(bitmap: Bitmap, rows: readonly (readonly ModeOptionView[])[], blinkOn: boolean): void {
  rows.forEach((options, rowIndex) => {
    const y = 1 + rowIndex * MODE_LINE_PITCH;
    let x = 1;
    for (const option of options) {
      const width = smallTextWidth(option.label);
      const highlighted = option.selected !== (option.cursor && blinkOn);
      if (highlighted) {
        fillRect(bitmap, x - 1, y - 1, width + 2, SMALL_GLYPH_HEIGHT + 1, true);
      }
      drawSmallText(bitmap, option.label, x, y, highlighted);
      x += width + MODE_OPTION_GAP;
    }
  });
}
