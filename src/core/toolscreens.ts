import { realOf } from './complex';
import { deserialize, toNum, type Value } from './exact';
import { rowText } from './expr';
import { formatNumber } from './format';
import { buttonLabel, formFields, formTitle } from './forms';
import { Num } from './numbers';
import { defaultForm, displayRow, exactDisplayable } from './result';
import {
  editLine,
  editorScreen,
  menuScreen,
  statusFor,
  textCells,
  type CursorView,
  type PixelRect,
  type ScreenModel,
} from './screen';
import type { CalcState } from './state';
import { DATA_ROWS, TABLE_ROWS, listName, tableValue, tableXs } from './tools';
import { GLYPH, VARIABLE_NAMES, glyphText, variableGlyph } from './tokens';
import type { DrawOp } from '../formulapr/layout';
import { LARGE_CELL_HEIGHT, LARGE_CELL_WIDTH, LARGE_GLYPH_HEIGHT, SMALL_FONT, SMALL_GLYPH_HEIGHT, SMALL_LETTER_SPACING } from '../lcd/fonts';

/**
 * Bildschirme der Werkzeuge (Phase 4). Gesichert (Handbuch-Abbildungen):
 * Dateneditor mit drei Spalten, Spaltenköpfen L1–L3 in der Statuszeile,
 * „-------“ am Listenende, Bearbeitungszeile „L1(5)=“ unter einer Linie;
 * Zellwerte mit höchstens acht Zeichen („4.230E-5“, „0.004854“);
 * Masken mit invertiertem Titel, „↑“, „↓“ und „CALC“ rechts unten; Ergebnisseite
 * „VALUE=…“, „STORE: No x y z t a b c d“; Tabelle „x | f(x) | g(x)“ mit Zeile „x=15“.
 * Gerät (Sitzung D): Zellen „⁻1“, „1.230ᴇ⁻5“; untere Zeile der Tabelle „f(x)=0“.
 * UNVERIFIED: OQ-54 – Schrift und Abstände, Kennzeichen von Formellisten.
 */

const WIDTH = 96;
/** Zeilenhöhe der kleinen Schrift im Dateneditor und in der Tabelle. */
const SMALL_ROW = SMALL_GLYPH_HEIGHT + 1;
/** Zeichen je Zelle (Handbuch-Abbildungen: „0.004854“, „4.230E-5“). */
export const CELL_CHARS = 8;

function smallText(text: string, x: number, y: number): DrawOp[] {
  const ops: DrawOp[] = [];
  let cursor = x;
  for (const glyph of text) {
    ops.push({ kind: 'glyph', font: 'small', glyph, x: cursor, y });
    cursor += (SMALL_FONT.get(glyph)?.width ?? 3) + SMALL_LETTER_SPACING;
  }
  return ops;
}

function smallWidth(text: string): number {
  let width = 0;
  for (const glyph of text) {
    width += (SMALL_FONT.get(glyph)?.width ?? 3) + SMALL_LETTER_SPACING;
  }
  return Math.max(0, width - SMALL_LETTER_SPACING);
}

function vline(x: number, top: number, bottom: number): DrawOp[] {
  return Array.from({ length: bottom - top + 1 }, (_, i): DrawOp => ({ kind: 'pixel', x, y: top + i }));
}

function largeText(text: string, x: number, top: number): DrawOp[] {
  return Array.from(text).map((glyph, index) => ({
    kind: 'glyph',
    font: 'large',
    glyph,
    x: x + index * LARGE_CELL_WIDTH,
    y: top,
  }));
}

// ---------------------------------------------------------------------------
// Zellwerte
// ---------------------------------------------------------------------------

function exponentText(exponent: number): string {
  return `${GLYPH.exponent}${exponent < 0 ? GLYPH.negative : ''}${Math.abs(exponent)}`;
}

/** Dezimalzahl mit höchstens `width` Zeichen (fest, sonst wissenschaftlich). */
export function compactNumber(value: Num, width = CELL_CHARS): string {
  if (value.isZero()) {
    return '0';
  }
  const sign = value.isNegative() ? GLYPH.negative : '';
  const magnitude = value.abs();
  const room = width - sign.length;
  const intDigits = Math.max(1, magnitude.e + 1);
  if (intDigits <= room) {
    const decimals = Math.max(0, room - intDigits - 1);
    const fixed = magnitude.toDecimalPlaces(decimals, Num.ROUND_HALF_UP);
    const text = fixed.toFixed(decimals).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    const significant = text.replace('.', '').replace(/^0+/, '').length;
    if (!fixed.isZero() && (significant >= 4 || fixed.equals(magnitude))) {
      return sign + text;
    }
  }
  let exponent = magnitude.e;
  let mantissaDigits = Math.max(1, room - exponentText(exponent).length - 1);
  let mantissa = magnitude.dividedBy(new Num(10).pow(exponent)).toDecimalPlaces(mantissaDigits - 1, Num.ROUND_HALF_UP);
  if (mantissa.greaterThanOrEqualTo(10)) {
    exponent += 1;
    mantissaDigits = Math.max(1, room - exponentText(exponent).length - 1);
    mantissa = magnitude.dividedBy(new Num(10).pow(exponent)).toDecimalPlaces(mantissaDigits - 1, Num.ROUND_HALF_UP);
  }
  return sign + mantissa.toFixed(mantissaDigits - 1) + exponentText(exponent);
}

/** Zellwert: exakte Form, wenn sie passt (Handbuch: „1/4“, „2π“), sonst dezimal. */
export function cellText(value: Value, state: CalcState): string {
  const classic = { ...state.modes, display: 'CLASSIC' as const };
  if (value.kind !== 'complex' && exactDisplayable(value) && defaultForm(value) === 'exact') {
    const text = rowText(displayRow(value, 'exact', classic));
    if (Array.from(text).length <= CELL_CHARS) {
      return text;
    }
  }
  if (value.kind === 'complex') {
    const text = rowText(displayRow(value, 'decimal', classic));
    return Array.from(text).length <= CELL_CHARS ? text : `${Array.from(text).slice(0, CELL_CHARS - 1).join('')}…`;
  }
  return compactNumber(toNum(value));
}

// ---------------------------------------------------------------------------
// Dateneditor
// ---------------------------------------------------------------------------

const COLUMN_WIDTH = 32;
const END_MARK = '-------';

export function dataScreen(state: CalcState): ScreenModel {
  const ops: DrawOp[] = [];
  const inverts: PixelRect[] = [];
  const lines: string[] = [];
  const { col, row, top } = state.dataCursor;
  for (let r = 0; r < DATA_ROWS; r++) {
    const texts: string[] = [];
    for (let c = 0; c < 3; c++) {
      const name = listName(c);
      const values = state.lists[name];
      const index = top + r;
      const x0 = c * COLUMN_WIDTH;
      const y = r * SMALL_ROW;
      const stored = values[index];
      let text = '';
      if (stored !== undefined) {
        text = cellText(deserialize(stored), state);
      } else if (index === values.length) {
        text = END_MARK;
      }
      ops.push(...smallText(text, x0 + 1, y));
      texts.push(text.padEnd(CELL_CHARS, ' '));
      if (c === col && index === row && !state.formulaEdit) {
        inverts.push({ x: x0, y, w: COLUMN_WIDTH - 1, h: SMALL_ROW });
      }
    }
    lines.push(texts.join('|').replace(/[ |]+$/, ''));
  }
  if (state.formulaEdit) {
    // Handbuch-Abbildung: Beim Bearbeiten einer Formel ist die Spalte invertiert.
    inverts.push({ x: col * COLUMN_WIDTH, y: 0, w: COLUMN_WIDTH - 1, h: DATA_ROWS * SMALL_ROW });
  }
  ops.push(...vline(COLUMN_WIDTH - 1, 0, DATA_ROWS * SMALL_ROW - 1), ...vline(2 * COLUMN_WIDTH - 1, 0, DATA_ROWS * SMALL_ROW - 1));
  ops.push({ kind: 'hline', x: 0, y: DATA_ROWS * SMALL_ROW, w: WIDTH });

  const name = listName(col);
  const formulaList = state.formulas[name] !== null;
  const prefix = state.formulaEdit ? `${state.formulaEdit}=` : `${name}(${row + 1})=`;
  const line = editLine(state, Array.from(prefix), DATA_ROWS * SMALL_ROW + 1, {
    invertPrefix: formulaList && !state.formulaEdit,
  });
  ops.push(...line.ops);
  inverts.push(...line.inverts);
  lines.push(line.text);
  return {
    kind: 'math',
    status: { ...statusFor(state, false, false), listHeaders: true },
    ops,
    inverts,
    cursor: line.cursor,
    lines,
  };
}

// ---------------------------------------------------------------------------
// Eingabemasken
// ---------------------------------------------------------------------------

const FORM_ROWS = 3;

function rowWidth(text: string): number {
  return Array.from(text).length * LARGE_CELL_WIDTH;
}

export function formScreen(state: CalcState): ScreenModel {
  const form = state.form;
  if (!form) {
    return menuScreen(state, '', []);
  }
  const fields = formFields(form);
  const title = formTitle(form);
  const ops: DrawOp[] = [...largeText(title, 0, 0), ...largeText('↑', 15 * LARGE_CELL_WIDTH, 0)];
  const inverts: PixelRect[] = [{ x: 0, y: 0, w: rowWidth(title) - 1, h: LARGE_GLYPH_HEIGHT }];
  const lines: string[] = [title.padEnd(15, ' ') + '↑'];
  let cursor: CursorView | null = null;
  for (let r = 0; r < FORM_ROWS; r++) {
    const index = form.scroll + r;
    const field = fields[index];
    const top = (r + 1) * LARGE_CELL_HEIGHT;
    if (index === fields.length) {
      // Schaltfläche in eigener Zeile rechts (Handbuch-Abbildungen „CALC“).
      const label = buttonLabel(form);
      const x = WIDTH - rowWidth(label) + 1;
      ops.push(...largeText(label, x, top));
      const rect = { x: x - 1, y: top, w: rowWidth(label), h: LARGE_GLYPH_HEIGHT };
      inverts.push(rect);
      if (form.cursor === index) {
        cursor = { ...rect, kind: 'block' };
      }
      lines.push(label.padStart(16, ' '));
      continue;
    }
    if (!field) {
      lines.push('');
      continue;
    }
    if (field.kind === 'choice') {
      const selected = form.choices[field.id] ?? 0;
      const text = field.label + field.options.join(' ');
      if (Array.from(text).length <= 16) {
        let x = rowWidth(field.label);
        ops.push(...largeText(field.label, 0, top));
        field.options.forEach((option, i) => {
          ops.push(...largeText(option, x, top));
          if (i === selected) {
            inverts.push({ x: x - 1, y: top, w: rowWidth(option) + 1, h: LARGE_GLYPH_HEIGHT });
          }
          x += rowWidth(option) + LARGE_CELL_WIDTH;
        });
      } else {
        // Zu lang für die große Schrift (z. B. „FREQ: ONE L1 L2 L3“): kleine Schrift.
        const y = top + 1;
        ops.push(...smallText(field.label, 0, y));
        let x = smallWidth(field.label) + 4;
        field.options.forEach((option, i) => {
          ops.push(...smallText(option, x, y));
          if (i === selected) {
            inverts.push({ x: x - 1, y: top, w: smallWidth(option) + 2, h: SMALL_GLYPH_HEIGHT + 2 });
          }
          x += smallWidth(option) + 5;
        });
      }
      lines.push(text);
    } else if (index === form.cursor) {
      const line = editLine(state, Array.from(field.label), top);
      ops.push(...line.ops);
      cursor = line.cursor;
      lines.push(line.text);
    } else {
      const value = form.values[field.id] ?? [];
      const preview = editLine(
        { ...state, input: value, caret: { path: [], pos: value.length } },
        Array.from(field.label),
        top,
        { showCursor: false },
      );
      ops.push(...preview.ops);
      lines.push(preview.text);
    }
  }
  if (form.scroll + FORM_ROWS < fields.length + 1) {
    const bottom = 3 * LARGE_CELL_HEIGHT;
    ops.push(...largeText('\u2193', 15 * LARGE_CELL_WIDTH, bottom));
    lines[3] = `${(lines[3] ?? '').padEnd(15, ' ')}\u2193`;
  }
  return { kind: 'math', status: statusFor(state, false, false), ops, inverts, cursor, lines: lines.map((l) => l.trimEnd()) };
}

// ---------------------------------------------------------------------------
// Ergebnisseiten
// ---------------------------------------------------------------------------

/** Wert mit bis zu 13 Stellen, gekürzt mit „…“ (Handbuch-Abbildung „SUM OF LIST=0.0758915335…“). */
function resultText(value: Value, state: CalcState): string {
  let text: string;
  if (value.kind !== 'complex' && exactDisplayable(value) && defaultForm(value) === 'exact') {
    text = rowText(displayRow(value, 'exact', { ...state.modes, display: 'CLASSIC' }));
  } else if (value.kind === 'complex') {
    text = rowText(displayRow(value, 'decimal', { ...state.modes, display: 'CLASSIC' }));
  } else {
    const number = toNum(value).toSignificantDigits(13, Num.ROUND_HALF_UP);
    text = Math.abs(number.e) < 10 ? number.toString().replace('-', GLYPH.negative) : formatNumber(number, state.modes);
  }
  return text;
}

/** Kürzt einen Text in kleiner Schrift auf die Zeilenbreite, mit „…“ am Ende. */
function fitSmall(text: string): string {
  if (smallWidth(text) <= WIDTH) {
    return text;
  }
  const chars = Array.from(text);
  while (chars.length > 0 && smallWidth(`${chars.join('')}…`) > WIDTH) {
    chars.pop();
  }
  return `${chars.join('')}…`;
}

export function formResultScreen(state: CalcState): ScreenModel {
  const result = state.formResult;
  if (!result) {
    return menuScreen(state, '', []);
  }
  const ops: DrawOp[] = [...largeText(result.title, 0, 0), ...largeText('↑', 15 * LARGE_CELL_WIDTH, 0)];
  const inverts: PixelRect[] = [{ x: 0, y: 0, w: rowWidth(result.title) - 1, h: LARGE_GLYPH_HEIGHT }];
  // Handbuch-Abbildung „SUM OF LIST=0.0758915335…“: kleine Schrift, am Zeilenende gekürzt.
  const valueLine = fitSmall(`${result.label}=${resultText(deserialize(result.value), state)}`);
  ops.push(...smallText(valueLine, 0, LARGE_CELL_HEIGHT + 1));

  // Zeile STORE in kleiner Schrift (Handbuch: passt mit allen acht Variablen in eine Zeile).
  const storeTop = 2 * LARGE_CELL_HEIGHT + 1;
  let x = 0;
  ops.push(...smallText('STORE: ', x, storeTop));
  x += smallWidth('STORE: ') + 3;
  const options = ['No', ...VARIABLE_NAMES.map((name) => variableGlyph(name))];
  options.forEach((option, i) => {
    const glyphs = option.startsWith('var:') ? [option] : Array.from(option);
    const start = x;
    for (const glyph of glyphs) {
      ops.push({ kind: 'glyph', font: 'small', glyph, x, y: storeTop });
      x += (SMALL_FONT.get(glyph)?.width ?? 3) + SMALL_LETTER_SPACING;
    }
    if (i === result.store) {
      inverts.push({ x: start - 1, y: storeTop - 1, w: x - start + 1, h: SMALL_GLYPH_HEIGHT + 2 });
    }
    x += 3;
  });

  const actionsTop = 3 * LARGE_CELL_HEIGHT;
  const actionTexts = result.actions;
  if (actionTexts.length === 1) {
    const label = actionTexts[0] ?? 'DONE';
    const ax = WIDTH - rowWidth(label) + 1;
    ops.push(...largeText(label, ax, actionsTop));
    inverts.push({ x: ax - 1, y: actionsTop, w: rowWidth(label), h: LARGE_GLYPH_HEIGHT });
  } else {
    const [left = '', right = ''] = actionTexts;
    const rx = WIDTH - rowWidth(right) + 1;
    ops.push(...largeText(left, 0, actionsTop), ...largeText(right, rx, actionsTop));
    if (result.row === 1) {
      const selected = result.action === 0 ? { x: 0, w: rowWidth(left) - 1 } : { x: rx - 1, w: rowWidth(right) };
      inverts.push({ ...selected, y: actionsTop, h: LARGE_GLYPH_HEIGHT });
    }
  }
  const storeText = `STORE: ${options.map((option) => glyphText(option)).join(' ')}`;
  const actionLine =
    actionTexts.length === 1
      ? (actionTexts[0] ?? '').padStart(16, ' ')
      : `${actionTexts[0] ?? ''}${' '.repeat(Math.max(1, 16 - (actionTexts[0] ?? '').length - (actionTexts[1] ?? '').length))}${actionTexts[1] ?? ''}`;
  return {
    kind: 'math',
    status: statusFor(state, false, false),
    ops,
    inverts,
    cursor: null,
    lines: [result.title.padEnd(15, ' ') + '↑', valueLine, storeText, actionLine],
  };
}

/** Handbuch-Abbildung „1-Var:L1,1 / 1:n=4 / 2:Σx=210 / 3:Σx²=11100“. */
export function statResultsScreen(state: CalcState): ScreenModel {
  const stat = state.statResult;
  const classic = { ...state.modes, display: 'CLASSIC' as const };
  const items = (stat?.values ?? []).map(([name, stored]) => {
    const value = deserialize(stored);
    return textCells(`${name}=${rowText(displayRow(value, defaultForm(value), classic))}`);
  });
  return menuScreen(state, stat?.title ?? '', items);
}

// ---------------------------------------------------------------------------
// Funktionen, Tabelle, expr-eval
// ---------------------------------------------------------------------------

export function funcEditScreen(state: CalcState): ScreenModel {
  const fn = state.funcEdit ?? 'f';
  // Handbuch-Abbildungen „f(x)=x(36−x)“ mit ↑ und ↓ rechts.
  return editorScreen(state, [fn, '(', variableGlyph('x'), ')', '='], [], { up: true, down: true });
}

export function exprScreen(state: CalcState): ScreenModel {
  const run = state.exprEval;
  if (!run || run.index < 0) {
    // Handbuch-Abbildung: „Expr=“, darunter „Enter Expression“, „↓“ rechts unten.
    return editorScreen(state, Array.from('Expr='), ['Enter Expression', ''], { up: false, down: true });
  }
  const name = run.vars[run.index] ?? 'x';
  return editorScreen(state, [variableGlyph(name), '='], [], { up: true, down: true });
}

function tableNumber(value: Value | null): string {
  if (!value) {
    return 'Error';
  }
  return compactNumber(toNum(realOf(value)));
}

export function tableScreen(state: CalcState): ScreenModel {
  const view = state.tableView;
  const ops: DrawOp[] = [];
  const inverts: PixelRect[] = [];
  const lines: string[] = [];
  const hasG = state.functions.g !== null;
  const headers = hasG ? ['x', 'f(x)', 'g(x)'] : ['x', 'f(x)'];
  const width = Math.floor(WIDTH / headers.length);
  const xs = tableXs(state);
  // Kopfzeile
  headers.forEach((header, c) => {
    const glyphs = header === 'x' ? 'x' : header;
    const text = glyphs;
    const x0 = c * width + Math.max(1, Math.floor((width - smallWidth(text)) / 2));
    ops.push(...smallText(text, x0, 0));
  });
  lines.push(headers.join(' | '));
  for (let r = 0; r < TABLE_ROWS; r++) {
    const x = xs[r] ?? null;
    const cells = [x === null ? '' : tableNumber(x)];
    if (x !== null) {
      cells.push(tableNumber(tableValue(state, 'f', x)));
      if (hasG) {
        cells.push(tableNumber(tableValue(state, 'g', x)));
      }
    }
    const y = (r + 1) * SMALL_ROW;
    cells.forEach((text, c) => {
      ops.push(...smallText(text, c * width + 1, y));
    });
    if (view && r === view.row) {
      inverts.push({ x: view.col * width, y, w: width - 1, h: SMALL_ROW });
    }
    lines.push(cells.map((text) => text.padEnd(CELL_CHARS, ' ')).join('|').trimEnd());
  }
  for (let c = 1; c < headers.length; c++) {
    ops.push(...vline(c * width - 1, 0, (TABLE_ROWS + 1) * SMALL_ROW - 1));
  }
  ops.push({ kind: 'hline', x: 0, y: (TABLE_ROWS + 1) * SMALL_ROW, w: WIDTH });
  const top = (TABLE_ROWS + 1) * SMALL_ROW + 1;
  const col = view?.col ?? 0;
  const row = view?.row ?? 0;
  let cursor: CursorView | null = null;
  if (col === 0 && state.input.length > 0) {
    const line = editLine(state, [variableGlyph('x'), '='], top);
    ops.push(...line.ops);
    cursor = line.cursor;
    lines.push(line.text);
  } else {
    // Handbuch-Abbildung: „x=15“ – Wert der markierten Zelle.
    const x = xs[row] ?? null;
    const value = x === null ? null : col === 0 ? x : tableValue(state, col === 1 ? 'f' : 'g', x);
    const label = headers[col] ?? 'x';
    const text = value === null ? '' : formatNumber(toNum(realOf(value)), state.modes);
    const prefix = label === 'x' ? [variableGlyph('x')] : Array.from(label.replace('x', '\u0000')).map((g) => (g === '\u0000' ? variableGlyph('x') : g));
    ops.push(...prefix.map((glyph, i): DrawOp => ({ kind: 'glyph', font: 'large', glyph, x: i * LARGE_CELL_WIDTH, y: top })));
    ops.push(...largeText(`=${text}`, prefix.length * LARGE_CELL_WIDTH, top));
    lines.push(`${label}=${text}`);
  }
  return { kind: 'math', status: statusFor(state, false, false), ops, inverts, cursor, lines };
}
