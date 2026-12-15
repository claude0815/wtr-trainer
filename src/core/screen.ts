import { LINE_WIDTH, MARKER_WIDTH, MORE_LEFT, MORE_RIGHT, editWindow } from './editview';
import { deserialize } from './exact';
import { hasTemplates, isTemplate, lineText, rowSize, rowText, type Row } from './expr';
import { MENUS, menuTab } from './menus';
import { MODE_ROWS } from './modes';
import { displayRow } from './result';
import {
  ERR_OPERATION_UNDEFINED,
  MAX_INPUT_CELLS,
  MENU_VISIBLE_ITEMS,
  editMetrics,
  type CalcState,
  type HistoryEntry,
} from './state';
import { VARIABLE_NAMES, glyphText, tokenGlyphs, variableGlyph } from './tokens';
import {
  dataScreen,
  exprScreen,
  formResultScreen,
  formScreen,
  funcEditScreen,
  statResultsScreen,
  tableScreen,
} from './toolscreens';
import { CURSOR_HEIGHT, CURSOR_WIDTH, findCaret, layoutRow, type Box, type DrawOp } from '../formulapr/layout';
import {
  LARGE_CELL_HEIGHT,
  LARGE_CELL_WIDTH,
  LARGE_GLYPH_HEIGHT,
  LARGE_GLYPH_WIDTH,
  SMALL_FONT,
  SMALL_GLYPH_HEIGHT,
  SMALL_LETTER_SPACING,
  smallTextWidth,
} from '../lcd/fonts';

/**
 * Bildschirm-Modell: was das LCD zeigt, unabhängig von Pixeln (SPEC C-20, D-06).
 * Die Pixeldarstellung übernimmt src/lcd.
 */

export const COLUMNS = 16;
export const ROWS = 4;

export type CursorKind = 'block' | 'insert' | 'limit';

export interface Cell {
  /** Glyphen-Kennung (siehe src/lcd/fonts.ts), Leerzeichen für leere Zellen. */
  readonly glyph: string;
  readonly inverted?: boolean;
  readonly cursor?: CursorKind;
}

export interface StatusModel {
  readonly second: boolean;
  readonly fix: boolean;
  readonly notation: 'SCI' | 'ENG' | null;
  readonly angle: 'DEG' | 'RAD' | 'GRAD';
  readonly up: boolean;
  readonly down: boolean;
  readonly multiTap: boolean;
  /** Dateneditor: Spaltenköpfe L1, L2, L3 in der Statuszeile (Handbuch-Abbildungen). */
  readonly listHeaders?: boolean;
}

export interface ModeOptionView {
  readonly label: string;
  readonly selected: boolean;
  readonly cursor: boolean;
}

export interface PixelRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface CursorView extends PixelRect {
  readonly kind: CursorKind;
}

export type ScreenModel =
  | { readonly kind: 'off' }
  | {
      readonly kind: 'math';
      readonly status: StatusModel;
      /** Zeichenbefehle im Textbereich (x 0…95, y 0…31). */
      readonly ops: readonly DrawOp[];
      /** Invertierte Bereiche (Auswahl im Verlauf, D-06). */
      readonly inverts: readonly PixelRect[];
      readonly cursor: CursorView | null;
      /** Textform der sichtbaren Zeilen (Tests, Screenreader). */
      readonly lines: readonly string[];
    }
  | { readonly kind: 'cells'; readonly status: StatusModel; readonly rows: readonly (readonly Cell[])[] }
  | { readonly kind: 'mode'; readonly status: StatusModel; readonly rows: readonly (readonly ModeOptionView[])[] };

const ANGLE_INDICATOR = { DEGREE: 'DEG', RADIAN: 'RAD', GRADIAN: 'GRAD' } as const;

/** Text für die Anzeige nach einem Reset. Eigene Zeilen statt Herstellername (N-30, N-31). */
export const MEMORY_CLEARED_LINES = ['MEMORY CLEARED', 'WTR-Trainer', '', ''] as const;

export function textCells(text: string, inverted = false): Cell[] {
  return Array.from(text).map((glyph) => (inverted ? { glyph, inverted } : { glyph }));
}

function blank(count: number): Cell[] {
  return Array.from({ length: Math.max(0, count) }, () => ({ glyph: ' ' }));
}

function centered(text: string): Cell[] {
  const left = Math.floor((COLUMNS - Array.from(text).length) / 2);
  return [...blank(left), ...textCells(text)];
}

function padRows(rows: Cell[][]): Cell[][] {
  const padded = rows.slice(0, ROWS);
  while (padded.length < ROWS) {
    padded.push([]);
  }
  return padded;
}

export function statusFor(state: CalcState, up: boolean, down: boolean): StatusModel {
  const { modes } = state;
  return {
    second: state.second,
    fix: modes.decimals !== 'FLOAT',
    notation: modes.notation === 'NORMAL' ? null : modes.notation,
    angle: ANGLE_INDICATOR[modes.angle],
    up,
    down,
    multiTap: state.multiTap !== null,
  };
}

export function buildScreen(state: CalcState): ScreenModel {
  if (state.power === 'off') {
    return { kind: 'off' };
  }
  switch (state.screen) {
    case 'home':
      return homeScreen(state);
    case 'mode':
      return modeScreen(state);
    case 'recall':
      return recallScreen(state);
    case 'clearvar':
      return menuScreen(state, 'CLEAR VAR', [textCells('Yes'), textCells('No')]);
    case 'menu':
      return tabbedMenuScreen(state);
    case 'setop':
      return setOpScreen(state);
    case 'data':
      return dataScreen(state);
    case 'form':
      return formScreen(state);
    case 'formResult':
      return formResultScreen(state);
    case 'statResults':
      return statResultsScreen(state);
    case 'funcEdit':
      return funcEditScreen(state);
    case 'table':
      return tableScreen(state);
    case 'expr':
      return exprScreen(state);
    case 'message':
      return {
        kind: 'cells',
        status: statusFor(state, false, false),
        rows: padRows((state.message ?? []).map((line) => centered(line))),
      };
    case 'error':
      return errorScreen(state);
    case 'memoryCleared':
      return {
        kind: 'cells',
        status: statusFor(state, false, false),
        rows: MEMORY_CLEARED_LINES.map((line) => centered(line)),
      };
  }
}

// ---------------------------------------------------------------------------
// Hauptbildschirm (FORMULAPR-Layout, Zeilen variabler Höhe)
// ---------------------------------------------------------------------------

/** Höhe des Textbereichs unter der Statuszeile in Pixeln. */
export const TEXT_AREA_HEIGHT = 32;

interface Block {
  readonly ascent: number;
  readonly descent: number;
  readonly ops: readonly DrawOp[];
  readonly inverts: readonly PixelRect[];
  readonly cursor: CursorView | null;
  readonly text: string;
  readonly selected: boolean;
}

const blockHeight = (block: Block): number => block.ascent + block.descent + 1;

function glyphWidth(op: DrawOp): number {
  if (op.kind === 'glyph') {
    return op.font === 'large' ? LARGE_GLYPH_WIDTH : (SMALL_FONT.get(op.glyph)?.width ?? 3);
  }
  if (op.kind === 'hline' || op.kind === 'placeholder') {
    return op.w;
  }
  return 1;
}

/** Ops verschieben und auf den Bereich [left, right) beschneiden (ganze Glyphen). */
export function clipOps(ops: readonly DrawOp[], dx: number, left: number, right: number): DrawOp[] {
  const result: DrawOp[] = [];
  for (const op of ops) {
    const x = op.x + dx;
    if (op.kind === 'hline') {
      const x0 = Math.max(x, left);
      const x1 = Math.min(x + op.w, right);
      if (x1 > x0) {
        result.push({ ...op, x: x0, w: x1 - x0 });
      }
    } else if (x >= left && x + glyphWidth(op) <= right) {
      result.push({ ...op, x });
    }
  }
  return result;
}

const largeGlyph = (glyph: string, x: number): DrawOp => ({ kind: 'glyph', font: 'large', glyph, x, y: -LARGE_GLYPH_HEIGHT });

/** Textform einer Zeile mit Kürzung auf 16 Zeichen (Gerät: 15 Zeichen und „▶“). */
function clippedText(text: string): string {
  const chars = Array.from(text);
  return chars.length <= COLUMNS ? text : chars.slice(0, COLUMNS - 1).join('') + MORE_RIGHT;
}

function partBox(row: Row): { box: Box; ops: DrawOp[]; width: number } {
  const box = layoutRow(row, 'large');
  if (box.width <= LINE_WIDTH) {
    return { box, ops: [...box.ops], width: box.width };
  }
  // Gerätefoto: Zu lange Verlaufseinträge zeigen 15 Zeichen und „▶“ am Zeilenende.
  const limit = LINE_WIDTH - MARKER_WIDTH;
  return { box, ops: [...clipOps(box.ops, 0, 0, limit), largeGlyph(MORE_RIGHT, limit)], width: LINE_WIDTH };
}

/** Anzahl der Zeichenzellen einer Zeile in der Textform („◂▸“ belegt eine Zelle). */
function cellCount(row: Row): number {
  return row.reduce(
    (sum, item) => sum + (isTemplate(item) ? Array.from(rowText([item])).length : tokenGlyphs(item).length),
    0,
  );
}

/** Mindestabstand zwischen Eingabe und Ergebnis in derselben Zeile (zwei Zeichen). */
const SAME_LINE_GAP = 2 * LARGE_CELL_WIDTH;

/** Abstand zwischen Iterationszähler und Ergebnis (Handbuch-Abbildung „n=1 11“). */
const COUNTER_GAP = 4;

/** Ergebnis, ggf. mit dem Iterationszähler einer gespeicherten Operation davor (kleine Schrift). */
function outputPart(entry: HistoryEntry): { box: Box; ops: DrawOp[]; width: number } {
  const output = partBox(entry.output);
  if (entry.counter === undefined) {
    return output;
  }
  const label = `n=${entry.counter}`;
  const ops: DrawOp[] = [];
  let x = 0;
  for (const glyph of label) {
    ops.push({ kind: 'glyph', font: 'small', glyph, x, y: -SMALL_GLYPH_HEIGHT });
    x += (SMALL_FONT.get(glyph)?.width ?? 3) + SMALL_LETTER_SPACING;
  }
  const shift = smallTextWidth(label) + COUNTER_GAP;
  ops.push(...output.ops.map((op) => ({ ...op, x: op.x + shift })));
  return { box: output.box, ops, width: shift + output.width };
}

function historyBlocks(entry: HistoryEntry, index: number, state: CalcState): Block[] {
  const inputSelected = state.selection?.entry === index && state.selection.part === 'input';
  const outputSelected = state.selection?.entry === index && state.selection.part === 'output';
  const input = partBox(entry.input);
  const output = outputPart(entry);
  const inputText = clippedText(lineText(entry.input));
  const outputText = (entry.counter === undefined ? '' : `n=${entry.counter} `) + clippedText(entry.outputText);
  const outputX = LINE_WIDTH - output.width;
  const invert = (selected: boolean, x: number, w: number, ascent: number, descent: number): PixelRect[] =>
    selected ? [{ x, y: -ascent, w, h: ascent + descent + 1 }] : [];

  // C-22: Ergebnis rechtsbündig, je nach Platz in derselben oder der nächsten Zeile.
  // Handbuch-Abbildungen: Mit 15 Zeichen zusammen steht das Ergebnis in der nächsten Zeile
  // („52 nCr 5“ / „2598960“, „rand“ / „0.000093165“, „5√2/2◂▸“ / „3.535533906“), mit 14 in
  // derselben („2π◂▸ 6.283185307“). Es braucht also mindestens zwei Zeichen Abstand.
  if (input.width + SAME_LINE_GAP + output.width <= LINE_WIDTH) {
    const ascent = Math.max(input.box.ascent, output.box.ascent);
    const descent = Math.max(input.box.descent, output.box.descent);
    const counterCells = entry.counter === undefined ? 0 : `n=${entry.counter} `.length;
    const gap = Math.max(1, COLUMNS - cellCount(entry.input) - cellCount(entry.output) - counterCells);
    return [
      {
        ascent,
        descent,
        ops: [...input.ops, ...output.ops.map((op) => ({ ...op, x: op.x + outputX }))],
        inverts: [
          ...invert(inputSelected, 0, input.width, ascent, descent),
          ...invert(outputSelected, outputX, output.width, ascent, descent),
        ],
        cursor: null,
        text: inputText + ' '.repeat(gap) + outputText,
        selected: inputSelected || outputSelected,
      },
    ];
  }
  return [
    {
      ascent: input.box.ascent,
      descent: input.box.descent,
      ops: input.ops,
      inverts: invert(inputSelected, 0, input.width, input.box.ascent, input.box.descent),
      cursor: null,
      text: inputText,
      selected: inputSelected,
    },
    {
      ascent: output.box.ascent,
      descent: output.box.descent,
      ops: output.ops.map((op) => ({ ...op, x: op.x + outputX })),
      inverts: invert(outputSelected, outputX, output.width, output.box.ascent, output.box.descent),
      cursor: null,
      text: ' '.repeat(Math.max(0, COLUMNS - cellCount(entry.output))) + outputText,
      selected: outputSelected,
    },
  ];
}

function editBlock(state: CalcState): Block {
  const box = layoutRow(state.input, 'large', [], state.selection ? undefined : state.caret);
  const metrics = editMetrics(state.input, state.caret);
  const view = editWindow(metrics.total, metrics.left, metrics.right, state.scroll);
  const left = view.moreLeft ? MARKER_WIDTH : 0;
  const right = left + view.width;
  const dx = left - view.scroll;
  const ops = clipOps(box.ops, dx, left, right);
  if (view.moreLeft) {
    ops.push(largeGlyph(MORE_LEFT, 0));
  }
  if (view.moreRight) {
    ops.push(largeGlyph(MORE_RIGHT, right));
  }

  let cursor: CursorView | null = null;
  if (!state.selection) {
    const slot = findCaret(box, state.caret.path, state.caret.pos);
    const size = slot?.size ?? 'large';
    const kind: CursorKind =
      rowSize(state.input) >= MAX_INPUT_CELLS ? 'limit' : state.insertMode ? 'insert' : 'block';
    cursor = {
      x: (slot?.x ?? box.width) + dx,
      y: slot?.y ?? -CURSOR_HEIGHT.large,
      w: CURSOR_WIDTH[size],
      h: CURSOR_HEIGHT[size],
      kind,
    };
  }

  let text = lineText(state.input);
  if (!hasTemplates(state.input) && (view.moreLeft || view.moreRight)) {
    const glyphs = Array.from(text);
    const first = Math.round(view.scroll / LARGE_CELL_WIDTH);
    const count = Math.round(view.width / LARGE_CELL_WIDTH);
    const visible = glyphs.slice(first, first + count).join('');
    text = (view.moreLeft ? MORE_LEFT : '') + visible.padEnd(view.moreRight ? count : 0, ' ') + (view.moreRight ? MORE_RIGHT : '');
  }
  return { ascent: box.ascent, descent: box.descent, ops, inverts: [], cursor, text, selected: false };
}

function homeScreen(state: CalcState): ScreenModel {
  const blocks: Block[] = [];
  state.history.forEach((entry, index) => {
    if (index >= state.visibleFrom) {
      blocks.push(...historyBlocks(entry, index, state));
    }
  });
  const historyHeight = blocks.reduce((sum, block) => sum + blockHeight(block), 0);
  blocks.push(editBlock(state));
  const total = historyHeight + blockHeight(blocks[blocks.length - 1] as Block);

  // Gerät und Handbuch-Abbildung: Ist die Eingabezeile leer, bleiben die letzten
  // Verlaufszeilen sichtbar; die Eingabezeile rückt erst beim Tippen ins Bild.
  const anchor = state.input.length === 0 && !state.selection && historyHeight >= TEXT_AREA_HEIGHT ? historyHeight : total;
  let offset = Math.max(0, anchor - TEXT_AREA_HEIGHT);

  const tops: number[] = [];
  let y = 0;
  for (const block of blocks) {
    tops.push(y);
    y += blockHeight(block);
  }
  const selectedIndex = blocks.findIndex((block) => block.selected);
  if (selectedIndex >= 0) {
    const top = tops[selectedIndex] ?? 0;
    if (top < offset) {
      offset = top;
    }
  }

  const ops: DrawOp[] = [];
  const inverts: PixelRect[] = [];
  const lines: string[] = [];
  let cursor: CursorView | null = null;
  blocks.forEach((block, index) => {
    const top = (tops[index] ?? 0) - offset;
    if (top + blockHeight(block) <= 0 || top >= TEXT_AREA_HEIGHT) {
      return;
    }
    const baseline = top + block.ascent;
    ops.push(...block.ops.map((op) => ({ ...op, y: op.y + baseline })));
    inverts.push(...block.inverts.map((rect) => ({ ...rect, y: rect.y + baseline })));
    if (block.cursor) {
      cursor = { ...block.cursor, y: block.cursor.y + baseline };
    }
    lines.push(block.text);
  });
  while (lines.length < ROWS) {
    lines.push('');
  }

  // Gerät (Sitzung E): ▲, solange der Verlauf nach oben weitergeht; ▼ beim Blättern
  // im Verlauf und direkt nach [enter].
  const canGoUp = state.selection
    ? state.selection.entry > 0 || state.selection.part === 'output'
    : state.history.length > 0;
  return {
    kind: 'math',
    status: statusFor(state, canGoUp, state.selection !== null || state.freshResult),
    ops,
    inverts,
    cursor,
    lines: lines.map((line) => line.trimEnd()),
  };
}

// ---------------------------------------------------------------------------
// Menüs
// ---------------------------------------------------------------------------

/**
 * Menü mit Titelzeile (C-71). Handbuch-Abbildungen und Gerätefotos: Titel invertiert,
 * Nummer des gewählten Eintrags invertiert, „↓“ statt „:“ am letzten sichtbaren Eintrag,
 * wenn darunter weitere folgen, „↑“ am ersten, wenn darüber weitere stehen.
 */
export function menuScreen(
  state: CalcState,
  title: string | readonly Cell[],
  items: readonly (readonly Cell[])[],
): ScreenModel {
  const rows: Cell[][] = [typeof title === 'string' ? textCells(title, true) : [...title]];
  const visible = items.slice(state.menuScroll, state.menuScroll + MENU_VISIBLE_ITEMS);
  const moreAbove = state.menuScroll > 0;
  const moreBelow = state.menuScroll + MENU_VISIBLE_ITEMS < items.length;
  visible.forEach((label, offset) => {
    const index = state.menuScroll + offset;
    let separator = ':';
    if (offset === visible.length - 1 && moreBelow) {
      separator = '\u2193';
    } else if (offset === 0 && moreAbove) {
      separator = '\u2191';
    }
    rows.push([...textCells(`${index + 1}${separator}`, index === state.menuCursor), ...label].slice(0, COLUMNS));
  });
  while (rows.length < ROWS) {
    rows.push([]);
  }
  return { kind: 'cells', status: statusFor(state, false, false), rows };
}

function recallScreen(state: CalcState): ScreenModel {
  // Handbuch-Abbildung: „1:x=15“, Werte im eingestellten Zahlenformat (z. B. „196ᴇ3“ in ENG).
  const modes = { ...state.modes, display: 'CLASSIC' as const };
  const items = VARIABLE_NAMES.map((name) => [
    { glyph: variableGlyph(name) },
    ...textCells(`=${rowText(displayRow(deserialize(state.vars[name]), 'decimal', modes))}`),
  ]);
  return menuScreen(state, 'RECALL VAR', items);
}

/**
 * Menü mit Registern (Handbuch-Abbildungen „NAMES UNITS“, „RANDOM“): Titelzeile
 * mit allen Registern, das aktive invertiert.
 */
function tabbedMenuScreen(state: CalcState): ScreenModel {
  const menu = state.menu;
  if (!menu) {
    return menuScreen(state, '', []);
  }
  const header: Cell[] = [];
  MENUS[menu.id].forEach((tab, index) => {
    if (index > 0) {
      header.push({ glyph: ' ' });
    }
    header.push(...textCells(tab.title, index === menu.tab));
  });
  const items = menuTab(menu.id, menu.tab).items.map((item) => item.label.map((glyph) => ({ glyph })));
  return menuScreen(state, header, items);
}

/** Zeile 1 „op=“ und die Operation; ohne Operation ein Hinweis (Handbuch-Abbildung). */
export const SET_OP_HINT = ['Enter operation.', 'Set op:[enter]'] as const;
const SET_OP_PREFIX = 'op=';

export function textOps(text: string, row: number, column = 0): DrawOp[] {
  return Array.from(text).map((glyph, index) => ({
    kind: 'glyph',
    font: 'large',
    glyph,
    x: (column + index) * LARGE_CELL_WIDTH,
    y: row * LARGE_CELL_HEIGHT,
  }));
}

/**
 * Bearbeitungszeile mit vorangestelltem Text (z. B. „op=“, „f(x)=“, „L1(5)=“) ab
 * Pixelzeile `top`. Der Text wird aus Glyphen-Kennungen gesetzt.
 */
export function editLine(
  state: CalcState,
  prefix: readonly string[],
  top: number,
  options: { readonly invertPrefix?: boolean; readonly showCursor?: boolean } = {},
): { ops: DrawOp[]; inverts: PixelRect[]; cursor: CursorView | null; text: string; height: number } {
  const box = layoutRow(state.input, 'large', [], state.caret);
  const offset = prefix.length * LARGE_CELL_WIDTH;
  const baseline = top + Math.max(box.ascent, LARGE_GLYPH_HEIGHT);
  const ops: DrawOp[] = [
    ...prefix.map((glyph, index): DrawOp => ({
      kind: 'glyph',
      font: 'large',
      glyph,
      x: index * LARGE_CELL_WIDTH,
      y: baseline - LARGE_GLYPH_HEIGHT,
    })),
    ...clipOps(box.ops, offset, offset, LINE_WIDTH).map((op) => ({ ...op, y: op.y + baseline })),
  ];
  const inverts: PixelRect[] = options.invertPrefix
    ? [{ x: 0, y: baseline - LARGE_GLYPH_HEIGHT, w: offset - 1, h: LARGE_GLYPH_HEIGHT }]
    : [];
  let cursor: CursorView | null = null;
  if (options.showCursor !== false) {
    const slot = findCaret(box, state.caret.path, state.caret.pos);
    const size = slot?.size ?? 'large';
    cursor = {
      x: offset + (slot?.x ?? box.width),
      y: baseline + (slot?.y ?? -CURSOR_HEIGHT.large),
      w: CURSOR_WIDTH[size],
      h: CURSOR_HEIGHT[size],
      kind: state.insertMode ? 'insert' : 'block',
    };
  }
  const text = prefix.map((glyph) => glyphText(glyph)).join('') + lineText(state.input);
  return { ops, inverts, cursor, text, height: baseline - top + box.descent };
}

/** Editor mit einer Zeile oben, Hinweistexten und den Markierungen ↑ / ↓ rechts (Handbuch-Abbildungen). */
export function editorScreen(
  state: CalcState,
  prefix: readonly string[],
  hints: readonly string[],
  markers: { readonly up: boolean; readonly down: boolean },
): ScreenModel {
  const line = editLine(state, prefix, 0);
  const ops = [...line.ops];
  const lines = [line.text, '', '', ''];
  if (state.input.length === 0) {
    hints.forEach((hint, index) => {
      ops.push(...textOps(hint, 4 - hints.length + index));
      lines[4 - hints.length + index] = hint;
    });
  }
  if (markers.up) {
    ops.push(...textOps('\u2191', 0, 15));
  }
  if (markers.down) {
    ops.push(...textOps('\u2193', 3, 15));
    lines[3] = (lines[3] ?? '').padEnd(15, ' ') + '\u2193';
  }
  return { kind: 'math', status: statusFor(state, false, false), ops, inverts: line.inverts, cursor: line.cursor, lines };
}

function setOpScreen(state: CalcState): ScreenModel {
  // Handbuch-Abbildungen: „op=“, ohne Operation zwei Hinweiszeilen, „↓“ rechts unten.
  return editorScreen(state, Array.from(SET_OP_PREFIX), state.input.length === 0 ? SET_OP_HINT : [], {
    up: false,
    down: true,
  });
}

// ---------------------------------------------------------------------------
// Fehler und Mode-Bildschirm
// ---------------------------------------------------------------------------

/** Bricht einen Text an Leerzeichen in Zeilen à 16 Zeichen um. */
export function wrapText(text: string, width = COLUMNS): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= width) {
      line = candidate;
    } else {
      if (line) {
        lines.push(line);
      }
      line = word;
    }
  }
  if (line) {
    lines.push(line);
  }
  return lines;
}

/** Gerät: Zeile 1 „Error“, darunter die Meldung (z. B. „Division by 0“). */
export const ERROR_TITLE = 'Error';

/** Meldungen mit eigener Zeilenaufteilung. Gerät (Sitzung C): „Error“, dann drei Zeilen. */
const MESSAGE_LINES: Readonly<Record<string, readonly string[]>> = {
  [ERR_OPERATION_UNDEFINED]: ['Error', '[2nd][set op]:', 'Operation', 'is not defined.'],
};

function errorScreen(state: CalcState): ScreenModel {
  const message = state.error?.message ?? '';
  // UNVERIFIED: OQ-22 – Umbruch langer Meldungen auf mehrere Zeilen.
  const rows: Cell[][] = (MESSAGE_LINES[message] ?? [ERROR_TITLE, ...wrapText(message)])
    .slice(0, ROWS)
    .map((line) => textCells(line));
  while (rows.length < ROWS) {
    rows.push([]);
  }
  return { kind: 'cells', status: statusFor(state, false, false), rows };
}

function modeScreen(state: CalcState): ScreenModel {
  const rows = MODE_ROWS.map((options, rowIndex) =>
    options.map((option, column) => ({
      label: option.label,
      selected: option.isSelected(state.modes),
      cursor: state.modeCursor.row === rowIndex && state.modeCursor.col === column,
    })),
  );
  return { kind: 'mode', status: statusFor(state, false, false), rows };
}

/** Textabbild des Bildschirms für Tests und Screenreader (ohne Cursor und Hervorhebung). */
export function screenText(screen: ScreenModel): string[] {
  if (screen.kind === 'off') {
    return [];
  }
  if (screen.kind === 'mode') {
    return screen.rows.map((options) => options.map((option) => option.label).join(' '));
  }
  if (screen.kind === 'math') {
    return [...screen.lines];
  }
  return screen.rows.map((row) =>
    row
      .map((cell) => glyphText(cell.glyph))
      .join('')
      .trimEnd(),
  );
}
