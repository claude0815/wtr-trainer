import { describe, expect, it } from 'vitest';
import {
  ARROW_KEY_IDS,
  KEYPAD_COLUMNS,
  KEYPAD_ROWS,
  KEYS,
  MULTI_TAP_CYCLES,
  PRIMARY_KEY_IDS,
  SECOND_KEY_IDS,
  getKey,
  isArrowKey,
  isMultiTapKey,
  isPrimaryKeyId,
  isSecondKeyId,
  keyCaption,
  primaryKeyOf,
  secondFunctionOf,
  type PrimaryKeyId,
} from '../../src/core/keys';

/** SPEC 3.1, Tabelle „Tastenfeld (Primärbelegung)“, zeilenweise. */
const LAYOUT_3_1: readonly (readonly string[])[] = [
  ['2nd', 'mode', 'delete', '◄', '▲'],
  ['ln log', 'math', 'data', '▼', '►'],
  ['e□ 10□', 'EE', '! nCr', 'table', 'clear'],
  ['π e i', 'sin sin⁻¹', 'cos cos⁻¹', 'tan tan⁻¹', '÷'],
  ['x□', 'n/d', '(', ')', '×'],
  ['x²', '7', '8', '9', '−'],
  ['x yzt abcd', '4', '5', '6', '+'],
  ['sto→', '1', '2', '3', '◄►≈'],
  ['on', '0', '.', '(−)', 'enter'],
];

/** SPEC 3.2, Tabelle „Zweitbelegungen“: Taste → [Tasten-ID 2nd, Beschriftung]. */
const SECOND_3_2: Readonly<Partial<Record<PrimaryKeyId, readonly [string, string]>>> = {
  mode: ['quit', 'quit'],
  delete: ['insert', 'insert'],
  data: ['statdistr', 'stat/distr'],
  fact: ['random', 'random'],
  table: ['expreval', 'expr-eval'],
  pi: ['complex', 'complex'],
  pow: ['nroot', '□√'],
  frac: ['recip', '1/□'],
  lparen: ['constants', 'constants'],
  rparen: ['op', 'op'],
  mul: ['setop', 'set op'],
  x2: ['sqrt', '√'],
  sub: ['contrastDown', '◄◐'],
  add: ['contrastUp', '◐►'],
  var: ['clearvar', 'clear var'],
  sto: ['recall', 'recall'],
  toggle: ['fd', 'f◄►d'],
  on: ['offreset', 'off/reset'],
  dot: ['comma', ','],
  neg: ['ans', 'answer'],
};

/** SPEC 3.2: „Keine Zweitfunktion haben: …“ */
const WITHOUT_SECOND: readonly PrimaryKeyId[] = [
  '2nd', 'lnlog', 'math', 'epow', 'ee', 'sin', 'cos', 'tan', 'div', 'clear',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'enter',
  'left', 'up', 'down', 'right',
];

describe('Tastenfeld (SPEC 3.1)', () => {
  it('hat 9 Reihen × 5 Spalten mit 45 eindeutigen Tasten', () => {
    expect(KEYPAD_ROWS).toBe(9);
    expect(KEYPAD_COLUMNS).toBe(5);
    expect(KEYS).toHaveLength(45);
    expect(new Set(KEYS.map((key) => key.id)).size).toBe(45);
    expect(KEYS.map((key) => key.id)).toEqual([...PRIMARY_KEY_IDS]);
  });

  it('belegt jede Position genau einmal', () => {
    const positions = new Set(KEYS.map((key) => `${key.row}/${key.col}`));
    expect(positions.size).toBe(45);
    for (const key of KEYS) {
      expect(key.row).toBeGreaterThanOrEqual(1);
      expect(key.row).toBeLessThanOrEqual(9);
      expect(key.col).toBeGreaterThanOrEqual(1);
      expect(key.col).toBeLessThanOrEqual(5);
    }
  });

  it('entspricht der Tabelle 3.1 (Aufdrucke je Reihe und Spalte)', () => {
    const grid = Array.from({ length: 9 }, (_, row) =>
      Array.from({ length: 5 }, (_, col) => KEYS.find((key) => key.row === row + 1 && key.col === col + 1)?.label),
    );
    expect(grid).toEqual(LAYOUT_3_1);
  });

  it('bildet das Steuerkreuz aus Reihen 1–2, Spalten 4–5', () => {
    expect(ARROW_KEY_IDS.map((id) => [getKey(id).row, getKey(id).col])).toEqual([
      [1, 4],
      [1, 5],
      [2, 4],
      [2, 5],
    ]);
    for (const id of ARROW_KEY_IDS) {
      expect(getKey(id).group).toBe('arrow');
      expect(isArrowKey(id)).toBe(true);
    }
    expect(isArrowKey('enter')).toBe(false);
  });

  it('gruppiert die Tasten optisch wie am Gerät', () => {
    const byGroup = (group: string): string[] => KEYS.filter((key) => key.group === group).map((key) => key.id);
    expect(byGroup('accent')).toEqual(['2nd']);
    // Gerätefoto: 0–9, Punkt und (−) sind hell.
    expect(byGroup('digit').sort()).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'dot', 'neg'].sort());
    expect(byGroup('arrow')).toEqual(['left', 'up', 'down', 'right']);
    expect(byGroup('dark')).toHaveLength(45 - 1 - 12 - 4);
  });
});

describe('Zweitbelegungen (SPEC 3.2)', () => {
  it('entsprechen wörtlich der Tabelle 3.2', () => {
    const actual = Object.fromEntries(
      KEYS.filter((key) => key.second).map((key) => [key.id, [key.second?.id, key.second?.label]]),
    );
    expect(actual).toEqual(SECOND_3_2);
  });

  it('gibt es genau für 20 Tasten, jede ID nur einmal', () => {
    expect(SECOND_KEY_IDS).toHaveLength(20);
    expect(new Set(SECOND_KEY_IDS).size).toBe(20);
    expect(KEYS.filter((key) => key.second).map((key) => key.second?.id).sort()).toEqual([...SECOND_KEY_IDS].sort());
  });

  it('fehlen bei den Tasten ohne Zweitfunktion', () => {
    for (const id of WITHOUT_SECOND) {
      expect(secondFunctionOf(id), id).toBeUndefined();
    }
    expect(WITHOUT_SECOND.length + Object.keys(SECOND_3_2).length).toBe(45);
  });

  it('lassen sich in beide Richtungen nachschlagen', () => {
    for (const [primary, [second]] of Object.entries(SECOND_3_2) as [PrimaryKeyId, readonly [string, string]][]) {
      expect(secondFunctionOf(primary)).toBe(second);
      expect(isSecondKeyId(second)).toBe(true);
      if (isSecondKeyId(second)) {
        expect(primaryKeyOf(second)).toBe(primary);
      }
    }
  });
});

describe('Tasten-IDs (SPEC 3.3)', () => {
  it('erkennt gültige und ungültige IDs', () => {
    expect(isPrimaryKeyId('x2')).toBe(true);
    expect(isPrimaryKeyId('2nd')).toBe(true);
    expect(isPrimaryKeyId('sqrt')).toBe(false);
    expect(isPrimaryKeyId('toString')).toBe(false);
    expect(isSecondKeyId('sqrt')).toBe(true);
    expect(isSecondKeyId('x2')).toBe(false);
    expect(isSecondKeyId('constructor')).toBe(false);
  });

  it('erzeugt Beschriftungen für Tastenprotokoll und Arbeitsblätter', () => {
    expect(keyCaption('2nd')).toBe('[2nd]');
    expect(keyCaption('x2')).toBe('[x²]');
    expect(keyCaption('5')).toBe('[5]');
    expect(keyCaption('sqrt')).toBe('[2nd][√]');
    expect(keyCaption('recip')).toBe('[2nd][1/□]');
    expect(keyCaption('ans')).toBe('[2nd][answer]');
  });
});

describe('Multi-Tap-Zyklen (SPEC 3.4)', () => {
  it('liegen genau auf den 8 Tasten mit Mehrfachbelegung laut Handbuch', () => {
    expect(Object.keys(MULTI_TAP_CYCLES).sort()).toEqual(['cos', 'epow', 'fact', 'lnlog', 'pi', 'sin', 'tan', 'var']);
    for (const id of Object.keys(MULTI_TAP_CYCLES)) {
      expect(isPrimaryKeyId(id)).toBe(true);
    }
    expect(isMultiTapKey('sin')).toBe(true);
    expect(isMultiTapKey('x2')).toBe(false);
  });

  it('durchlaufen die Variablen in der Reihenfolge des Handbuchs', () => {
    expect(MULTI_TAP_CYCLES.var).toEqual(['x', 'y', 'z', 't', 'a', 'b', 'c', 'd']);
  });

  it('beginnen jeweils mit der Funktion des Aufdrucks', () => {
    expect(MULTI_TAP_CYCLES.sin).toEqual(['sin', 'asin', 'sinh', 'asinh']);
    expect(MULTI_TAP_CYCLES.cos).toEqual(['cos', 'acos', 'cosh', 'acosh']);
    expect(MULTI_TAP_CYCLES.tan).toEqual(['tan', 'atan', 'tanh', 'atanh']);
    expect(MULTI_TAP_CYCLES.fact[0]).toBe('factorial');
    expect(MULTI_TAP_CYCLES.lnlog[0]).toBe('ln');
    expect(MULTI_TAP_CYCLES.epow[0]).toBe('exp');
    expect(MULTI_TAP_CYCLES.pi[0]).toBe('pi');
  });
});
