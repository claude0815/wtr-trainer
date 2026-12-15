import { describe, expect, it } from 'vitest';
import {
  deleteAtCaret,
  insertItems,
  insertTemplate,
  moveLeft,
  moveRight,
  moveToEnd,
  moveToStart,
  moveVertical,
  precedingOperand,
  type Edit,
} from '../../src/core/editor';
import {
  add,
  approx,
  asInteger,
  deserialize,
  divide,
  exact,
  integer,
  isNegative,
  multiply,
  nthRoot,
  power,
  rationalize,
  reciprocal,
  serialize,
  squareRoot,
  subtract,
  toNum,
  type Real as Value,
} from '../../src/core/exact';
import { rowText, type Row } from '../../src/core/expr';
import { formatNumber } from '../../src/core/format';
import { realOf } from '../../src/core/complex';
import { DEFAULT_MODES } from '../../src/core/modes';
import { CalcError, Num } from '../../src/core/numbers';
import { defaultForm, displayRow, toggledForm } from '../../src/core/result';
import type { Token } from '../../src/core/tokens';
import { getPixel } from '../../src/lcd/bitmap';
import { composeScreen } from '../../src/lcd/compose';
import { STATUS_BAR_HEIGHT } from '../../src/lcd/geometry';
import { findCaret, layoutRow } from '../../src/formulapr/layout';

const n = (x: number | string): Value => (typeof x === 'number' ? integer(x) : approx(new Num(x)));
const text = (v: Value | ReturnType<typeof deserialize>): string => toNum(realOf(v)).toString();
const d = (digit: string): Token => ({ kind: 'digit', digit: digit as '0' });
const edit = (input: Row, path: Edit['caret']['path'] = [], pos = input.length, insertMode = false): Edit => ({
  input,
  caret: { path, pos },
  insertMode,
});
const errorOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
    return undefined;
  } catch (error) {
    return (error as CalcError).display;
  }
};

describe('Exakte Arithmetik', () => {
  it('rechnet mit Brüchen und Wurzeln exakt', () => {
    const half = exact(1n, 2n);
    expect(add(half, exact(1n, 3n))).toMatchObject({ n: 5n, d: 6n });
    expect(subtract(half, half)).toMatchObject({ n: 0n });
    expect(multiply(exact(1n, 1n, 2n), exact(1n, 1n, 3n))).toMatchObject({ n: 1n, r: 6n });
    expect(multiply(exact(1n, 1n, 2n), exact(1n, 1n, 2n))).toMatchObject({ n: 2n, r: 1n });
    expect(reciprocal(exact(1n, 1n, 2n))).toMatchObject({ n: 1n, d: 2n, r: 2n });
    // Gerät (Sitzung E): √2 + √3 bleibt exakt (√3+√2).
    expect(add(exact(1n, 1n, 2n), exact(1n, 1n, 3n)).kind).toBe('surd');
    expect(multiply(exact(1n, 1n, 1n, 1), exact(1n, 1n, 1n, 1)).kind).toBe('approx');
    expect(add(integer(0), exact(1n, 2n, 1n, 0, true))).toMatchObject({ shown: true });
    expect(add(exact(1n, 2n, 1n, 0, true), integer(0))).toMatchObject({ shown: true });
    expect(add(divide(integer(1), integer(4), true), divide(integer(1), integer(2), false))).toMatchObject({ n: 3n, d: 4n, shown: true });
  });

  it('zeigt Ergebnisse der Bruchvorlage exakt, reine ÷-Division nicht (Gerät)', () => {
    expect(divide(integer(1), integer(4), true)).toMatchObject({ n: 1n, d: 4n, shown: false });
    expect(divide(integer(1), integer(4), false)).toMatchObject({ shown: true });
    expect(power(integer(2), integer(-1))).toMatchObject({ n: 1n, d: 2n, shown: true });
    expect(squareRoot(integer(8))).toMatchObject({ shown: true });
    expect(errorOf(() => divide(integer(1), integer(0), true))).toBe('Division by 0');
    expect(errorOf(() => reciprocal(integer(0)))).toBe('Division by 0');
    expect(text(reciprocal(n('0.5')))).toBe('2');
    expect(text(reciprocal(exact(1n, 1n, 1n, 1)))).toBe('0.3183098861837697');
  });

  it('berechnet Potenzen', () => {
    expect(power(integer(10), integer(-2))).toMatchObject({ n: 1n, d: 100n });
    expect(power(exact(1n, 1n, 2n), integer(2))).toMatchObject({ n: 2n, r: 1n });
    expect(power(integer(0), integer(3))).toMatchObject({ n: 0n });
    expect(errorOf(() => power(integer(0), integer(0)))).toBe('Domain');
    expect(errorOf(() => power(integer(0), integer(-1)))).toBe('Division by 0');
    expect(text(power(exact(1n, 1n, 1n, 1), integer(2)))).toBe('9.869604401090657');
    expect(text(power(integer(2), n('0.5')))).toBe('1.414213562373095');
    const shown = (v: Value): string => formatNumber(toNum(v), DEFAULT_MODES);
    expect(shown(power(n('-8'), exact(1n, 3n)))).toBe('⁻2');
    expect(shown(power(n('-8'), exact(2n, 3n)))).toBe('4');
    expect(text(power(n('-2'), integer(3)))).toBe('-8');
    expect(errorOf(() => power(n('-8'), n('0.5')))).toBe('Domain');
    expect(errorOf(() => power(n('0'), n('0')))).toBe('Domain');
    expect(errorOf(() => power(n('0'), n('-0.5')))).toBe('Division by 0');
    expect(text(power(n('0'), n('0.5')))).toBe('0');
    expect(errorOf(() => power(integer(2), integer(2000)))).toBe('Overflow');
  });

  it('zieht Wurzeln exakt, wo möglich', () => {
    expect(squareRoot(integer(8))).toMatchObject({ n: 2n, r: 2n });
    expect(squareRoot(exact(1n, 4n))).toMatchObject({ n: 1n, d: 2n, r: 1n });
    expect(squareRoot(exact(1n, 1n, 2n)).kind).toBe('approx');
    expect(errorOf(() => squareRoot(integer(-4)))).toBe('Domain');
    expect(nthRoot(integer(3), integer(27))).toMatchObject({ n: 3n });
    expect(nthRoot(integer(3), integer(-8))).toMatchObject({ n: -2n });
    expect(nthRoot(integer(2), integer(9))).toMatchObject({ n: 3n });
    expect(nthRoot(integer(3), integer(2)).kind).toBe('approx');
    expect(text(nthRoot(n('0.5'), integer(3)))).toBe('9');
    expect(errorOf(() => nthRoot(integer(0), integer(8)))).toBe('Domain');
    expect(errorOf(() => nthRoot(integer(2), integer(-8)))).toBe('Domain');
    expect(formatNumber(toNum(nthRoot(integer(3), n('-27.0'))), DEFAULT_MODES)).toBe('⁻3');
  });

  it('findet Brüche zu Dezimalzahlen', () => {
    expect(rationalize(n('0.25'), 999999n)).toMatchObject({ n: 1n, d: 4n });
    expect(rationalize(n('0.3333333333333'), 999999n)).toMatchObject({ n: 1n, d: 3n });
    expect(rationalize(n('-0.75'), 999999n)).toMatchObject({ n: -3n, d: 4n });
    expect(rationalize(n('0'), 999999n)).toMatchObject({ n: 0n });
    expect(rationalize(n('3.14159265359'), 999999n)).toBeNull();
    expect(rationalize(exact(1n, 3n), 99n)).toMatchObject({ shown: true });
    expect(rationalize(exact(1n, 1n, 2n), 99n)).toBeNull();
    expect(rationalize(n('2'), 99n)).toMatchObject({ n: 2n, d: 1n });
  });

  it('speichert und liest Werte', () => {
    for (const value of [exact(-3n, 4n, 2n, 1, true), n('0.125')]) {
      expect(deserialize(serialize(value))).toEqual(value);
    }
    expect(deserialize('15')).toMatchObject({ kind: 'exact', n: 15n });
    expect(deserialize('0.5')).toMatchObject({ kind: 'approx' });
    expect(asInteger(n('7'))).toBe(7n);
    expect(asInteger(exact(1n, 2n))).toBeNull();
    expect(isNegative(n('-0.1'))).toBe(true);
    expect(errorOf(() => exact(1n, 0n))).toBe('Division by 0');
    expect(exact(10n ** 16n).kind).toBe('approx');
  });
});

describe('Ergebnisdarstellung', () => {
  it('wählt Bruch, Wurzelterm oder Dezimalzahl', () => {
    const modes = DEFAULT_MODES;
    expect(rowText(displayRow(exact(-3n, 4n), 'exact', modes))).toBe('⁻3/4');
    expect(rowText(displayRow(exact(1n, 2n, 2n), 'exact', modes))).toBe('√(2)/2');
    expect(rowText(displayRow(exact(3n, 1n, 2n), 'exact', modes))).toBe('3√(2)');
    const classic = { ...modes, display: 'CLASSIC' as const };
    expect(rowText(displayRow(exact(3n, 5n), 'exact', classic))).toBe('3⁄5');
    expect(rowText(displayRow(exact(1n, 2n, 2n), 'exact', classic))).toBe('√(2)⁄2');
    expect(rowText(displayRow(exact(1n, 10000000n), 'exact', modes))).toBe('0.0000001');
    expect(defaultForm(exact(1n, 3n, 1n, 0, true))).toBe('exact');
    expect(defaultForm(exact(1n, 3n))).toBe('decimal');
    expect(defaultForm(exact(1n, 1001n, 1n, 0, true))).toBe('decimal');
    expect(defaultForm(exact(3001n, 3n, 1n, 0, true))).toBe('decimal');
    expect(defaultForm(exact(2999n, 3n, 1n, 0, true))).toBe('exact');
    expect(defaultForm(exact(1n, 3n, 1n, 1))).toBe('decimal');
    expect(toggledForm(integer(5), 'decimal')).toBeNull();
    expect(toggledForm(n('0.3333333333333'), 'decimal')).toMatchObject({ form: 'exact' });
    expect(toggledForm(n('3.14159265359'), 'decimal')).toBeNull();
  });
});

describe('Editor', () => {
  const frac = (num: Row, den: Row): Row => [{ kind: 'frac', num, den }];

  it('fügt ein und überschreibt keine Vorlagen', () => {
    const start = edit([d('1'), { kind: 'sqrt', arg: [] }], [], 0);
    expect(insertItems(start, [d('2'), d('3')], 80)?.input).toHaveLength(3);
    expect(insertItems(edit([d('1')], [], 0), [d('9')], 80)?.input).toEqual([d('9')]);
    expect(insertItems(edit([d('1')], [], 0, true), [d('9')], 80)?.input).toEqual([d('9'), d('1')]);
    expect(insertItems(edit([d('1')]), [d('2')], 1)).toBeNull();
  });

  it('erkennt den Operanden vor dem Cursor', () => {
    const number: Row = [d('1'), { kind: 'ee' }, { kind: 'neg' }, d('2')];
    expect(precedingOperand(number, 4)).toBe(0);
    expect(precedingOperand([{ kind: 'lparen' }, d('1'), { kind: 'rparen' }], 3)).toBe(0);
    expect(precedingOperand([{ kind: 'rparen' }], 1)).toBeNull();
    expect(precedingOperand([{ kind: 'ans' }], 1)).toBe(0);
    expect(precedingOperand([d('2'), { kind: 'square' }], 2)).toBe(0);
    expect(precedingOperand([d('2'), { kind: 'pow', exp: [d('3')] }], 2)).toBe(0);
    expect(precedingOperand([{ kind: 'sqrt', arg: [d('2')] }], 1)).toBe(0);
    expect(precedingOperand([{ kind: 'op', op: '+' }], 1)).toBeNull();
    expect(precedingOperand([], 0)).toBeNull();
  });

  it('setzt Vorlagen ein und begrenzt die Tiefe', () => {
    const root = insertTemplate(edit([d('6')]), 'root', { pullPrevious: true }, 80);
    expect(root && rowText(root.input)).toBe('6√(□)');
    expect(root?.caret.path).toEqual([{ index: 0, slot: 'arg' }]);
    const emptyRoot = insertTemplate(edit([]), 'root', { pullPrevious: true }, 80);
    expect(emptyRoot?.caret.path).toEqual([{ index: 0, slot: 'index' }]);
    const deep = edit([], [1, 2, 3, 4].map(() => ({ index: 0, slot: 'num' as const })), 0);
    expect(insertTemplate(deep, 'frac', {}, 80)).toBeNull();
    expect(insertTemplate(edit([d('1')]), 'sqrt', {}, 1)).toBeNull();
  });

  it('löscht Zeichen und leere Vorlagen', () => {
    expect(deleteAtCaret(edit([d('1'), d('2')], [], 0))?.input).toEqual([d('2')]);
    expect(deleteAtCaret(edit([]))).toBeNull();
    const filled = frac([d('1')], []);
    // Gerät (Sitzung E): 1/□ → 1, der Zähler bleibt.
    expect(deleteAtCaret(edit(filled, [{ index: 0, slot: 'den' }], 0))).toMatchObject({ input: [d('1')], caret: { path: [], pos: 1 } });
    // Cursor vor einer Vorlage: ohne Wirkung (Gerät).
    expect(deleteAtCaret(edit([...frac([d('1')], [d('2')]), d('3')], [], 0))).toBeNull();
    expect(deleteAtCaret(edit(frac([], []), [{ index: 0, slot: 'num' }], 0))?.input).toEqual([]);
  });

  it('bewegt den Cursor durch Vorlagen', () => {
    const row: Row = [d('2'), ...frac([d('1')], [d('3')])];
    let e = edit(row, [], 1);
    e = moveRight(e);
    expect(e.caret).toEqual({ path: [{ index: 1, slot: 'num' }], pos: 0 });
    e = moveRight(moveRight(e));
    expect(e.caret).toEqual({ path: [{ index: 1, slot: 'den' }], pos: 0 });
    e = moveRight(moveRight(e));
    expect(e.caret).toEqual({ path: [], pos: 2 });
    expect(moveRight(e).caret).toEqual({ path: [], pos: 2 });
    e = moveLeft(e);
    expect(e.caret).toEqual({ path: [{ index: 1, slot: 'den' }], pos: 1 });
    e = moveLeft(moveLeft(e));
    expect(e.caret).toEqual({ path: [{ index: 1, slot: 'num' }], pos: 1 });
    e = moveLeft(moveLeft(e));
    expect(e.caret).toEqual({ path: [], pos: 1 });
    expect(moveLeft(edit(row, [], 0)).caret).toEqual({ path: [], pos: 0 });
    expect(moveToStart(e).caret).toEqual({ path: [], pos: 0 });
    expect(moveToEnd(e).caret).toEqual({ path: [], pos: 2 });
  });

  it('wechselt mit ▲/▼ zwischen Zähler und Nenner, auch verschachtelt', () => {
    const nested: Row = frac([{ kind: 'sqrt', arg: [d('5')] }], [d('2')]);
    const inSqrt = edit(nested, [{ index: 0, slot: 'num' }, { index: 0, slot: 'arg' }], 1);
    expect(moveVertical(inSqrt, 'down')?.caret).toEqual({ path: [{ index: 0, slot: 'den' }], pos: 1 });
    expect(moveVertical(edit(nested, [{ index: 0, slot: 'den' }], 0), 'up')?.caret.path).toEqual([
      { index: 0, slot: 'num' },
    ]);
    expect(moveVertical(edit(nested), 'up')).toBeNull();
    const rootInNum = edit([{ kind: 'root', index: [], arg: [] }], [{ index: 0, slot: 'index' }], 0);
    expect(moveVertical(rootInNum, 'down')).toBeNull();
  });
});

describe('FORMULAPR-Layout', () => {
  it('setzt Brüche, Potenzen und Wurzeln', () => {
    const fraction = layoutRow([{ kind: 'frac', num: [d('1')], den: [d('2'), d('3')] }], 'large');
    expect(fraction.ascent).toBeGreaterThan(7);
    expect(fraction.descent).toBeGreaterThan(0);
    const power = layoutRow([d('2'), { kind: 'pow', exp: [d('3')] }], 'large');
    expect(power.ascent).toBeGreaterThan(7);
    const root = layoutRow([{ kind: 'root', index: [d('3')], arg: [d('8')] }], 'small');
    expect(root.width).toBeGreaterThan(0);
    const empty = layoutRow([{ kind: 'sqrt', arg: [] }], 'large');
    expect(empty.ops.some((op) => op.kind === 'placeholder')).toBe(true);
    expect(findCaret(empty, [{ index: 0, slot: 'arg' }], 0)?.placeholder).toBe(true);
    expect(() => layoutRow([{ kind: 'square' }], 'small')).not.toThrow();
  });
});

describe('Zeichnen der FORMULAPR-Anzeige', () => {
  const status = { second: false, fix: false, notation: null, angle: 'DEG', up: false, down: false, multiTap: false } as const;

  it('zeichnet Platzhalter, Auswahl und Cursorarten', () => {
    const screen = (cursorKind: 'block' | 'insert' | 'limit') =>
      ({
        kind: 'math',
        status,
        ops: [
          { kind: 'placeholder', x: 0, y: 0, w: 5, h: 7 },
          { kind: 'glyph', font: 'small', glyph: '§', x: 10, y: 0 },
          { kind: 'pixel', x: 20, y: -3 },
        ],
        inverts: [{ x: 30, y: 0, w: 2, h: 2 }],
        cursor: { x: 40, y: 0, w: 5, h: 7, kind: cursorKind },
        lines: [],
      }) as const;
    const block = composeScreen(screen('block'), true);
    const y0 = STATUS_BAR_HEIGHT;
    expect(getPixel(block, 0, y0)).toBe(true);
    expect(getPixel(block, 1, y0)).toBe(false);
    expect(getPixel(block, 30, y0)).toBe(true);
    expect(getPixel(block, 44, y0 + 6)).toBe(true);
    expect(getPixel(block, 20, y0 - 3)).toBe(false);
    const insert = composeScreen(screen('insert'), true);
    expect(getPixel(insert, 40, y0 + 7)).toBe(true);
    const limit = composeScreen(screen('limit'), true);
    expect(getPixel(limit, 40, y0)).toBe(true);
    expect(getPixel(limit, 41, y0)).toBe(false);
    const off = composeScreen(screen('block'), false);
    expect(getPixel(off, 44, y0 + 6)).toBe(false);
  });
});
