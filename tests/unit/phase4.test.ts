import { describe, expect, it } from 'vitest';
import {
  ERR_BOUNDS,
  ERR_MEAN,
  ERR_NON_NEGATIVE_INTEGER,
  ERR_PROBABILITY,
  ERR_SIGMA,
  binomialAll,
  binomialBounds,
  normalCdf,
  poissonCdf,
  poissonPdf,
} from '../../src/core/distributions';
import {
  add,
  approx,
  asInteger,
  deserialize,
  divide,
  exact,
  integer,
  isNegative,
  isZero,
  multiply,
  negate,
  plain,
  power,
  rationalize,
  reciprocal,
  serialize,
  squareRoot,
  subtract,
  linearCombination,
  toNum,
  type Real,
  type Value,
} from '../../src/core/exact';
import { rowText } from '../../src/core/expr';
import { trig } from '../../src/core/functions';
import { DEFAULT_MODES } from '../../src/core/modes';
import { defaultForm, displayRow, toggledForm } from '../../src/core/result';
import { checkFormula, recalculate, sequence, sortList, sumList, NO_FORMULAS, EMPTY_LISTS } from '../../src/core/lists';
import type { PrimaryKeyId } from '../../src/core/keys';
import { CalcError, Num } from '../../src/core/numbers';
import { buildScreen, screenText } from '../../src/core/screen';
import { createInitialState, reduce, type CalcState } from '../../src/core/state';
import { oneVar, twoVar } from '../../src/core/stats';
import { compactNumber } from '../../src/core/toolscreens';
import { complex, realAbs, realOf, valueMultiply } from '../../src/core/complex';
import { composeScreen } from '../../src/lcd/compose';
import type { Row } from '../../src/core/expr';
import type { EvalContext } from '../../src/core/evaluate';

const n = (text: string): Real => approx(new Num(text));
const num = (value: Value): string => toNum(realOf(value)).toString();
const errorOf = (action: () => unknown): string => {
  try {
    action();
  } catch (error) {
    if (error instanceof CalcError) {
      return error.display;
    }
    throw error;
  }
  return 'kein Fehler';
};

function press(keys: string, state = createInitialState()): CalcState {
  let next = state;
  for (const key of keys.trim().split(/\s+/)) {
    next = reduce(next, key as PrimaryKeyId);
  }
  return next;
}
const lines = (state: CalcState): string[] => screenText(buildScreen(state));

const context: EvalContext = {
  ans: integer(0),
  vars: { x: integer(0), y: integer(0), z: integer(0), t: integer(0), a: integer(0), b: integer(0), c: integer(0), d: integer(0) },
};

describe('Verteilungen', () => {
  it('Normalcdf mit Standardwerten und Rändern', () => {
    expect(num(normalCdf(n('-1e99'), n('1e99'), integer(0), integer(1)))).toBe('1');
    // Gerät (Sitzung D): 0.6826894808738 – Näherung A&S 26.2.17 mit 13 Stellen.
    expect(num(normalCdf(integer(-1), integer(1), integer(0), integer(1)))).toBe('0.6826894808738');
    expect(num(normalCdf(n('-1e99'), integer(0), integer(0), integer(1)))).toBe('0.5000000005248');
    expect(num(normalCdf(integer(5), integer(10), integer(0), integer(1)))).toBe('0.000000287105');
    expect(num(normalCdf(integer(90), integer(110), integer(100), integer(10)))).toBe('0.6826894808738');
    expect(errorOf(() => normalCdf(integer(0), integer(1), integer(0), integer(0)))).toBe(ERR_SIGMA);
    expect(errorOf(() => normalCdf(integer(2), integer(1), integer(0), integer(1)))).toBe(ERR_BOUNDS);
  });

  it('Binomial: Grenzen, ALL, Fehler', () => {
    const parameters = { trials: integer(5), p: n('0.6') };
    expect(num(binomialBounds(parameters, integer(3), integer(5)))).toBe('0.68256');
    expect(binomialAll(parameters, true).map(num).at(-1)).toBe('1');
    expect(binomialAll(parameters, false)).toHaveLength(6);
    expect(errorOf(() => binomialBounds({ trials: integer(5), p: n('1.5') }, integer(0), integer(1)))).toBe(ERR_PROBABILITY);
    expect(errorOf(() => binomialBounds({ trials: n('2.5'), p: n('0.5') }, integer(0), integer(1)))).toBe(ERR_NON_NEGATIVE_INTEGER);
    expect(errorOf(() => binomialBounds(parameters, integer(3), integer(1)))).toBe(ERR_BOUNDS);
  });

  it('Poisson', () => {
    expect(num(poissonPdf(integer(2), integer(3)))).toMatch(/^0\.180447044315/);
    expect(num(poissonCdf(integer(2), integer(3)))).toMatch(/^0\.857123460498/);
    expect(num(poissonPdf(integer(1), integer(0)))).toMatch(/^0\.367879441171/);
    expect(errorOf(() => poissonPdf(integer(0), integer(1)))).toBe(ERR_MEAN);
  });
});

describe('Statistik', () => {
  it('2-Var mit Häufigkeiten', () => {
    const result = twoVar([integer(1), integer(2)], [integer(3), integer(5)], [integer(2), integer(1)], '2-Var:L1,L2,L3');
    expect(result.values.map(([name, value]) => `${name}=${num(value)}`)).toEqual([
      'n=3',
      'Σx=4',
      'Σx²=6',
      'Σy=11',
      'Σy²=43',
      'Σxy=16',
    ]);
  });

  it('Fehler: leer, verschieden lang, negative Häufigkeit, komplex', () => {
    expect(errorOf(() => oneVar([], null, ''))).toBe('Statistics');
    expect(errorOf(() => twoVar([integer(1)], [], null, ''))).toBe('Dimension mismatch');
    expect(errorOf(() => oneVar([integer(1)], [integer(-1)], ''))).toBe('Frequency: Enter FREQ≥0');
    expect(errorOf(() => oneVar([integer(1)], [integer(1), integer(2)], ''))).toBe('Dimension mismatch');
    expect(errorOf(() => oneVar([{ kind: 'complex', re: integer(1), im: integer(1) }], null, ''))).toBe('Input must be Real');
    expect(errorOf(() => twoVar([], [], null, ''))).toBe('Statistics');
  });
});

describe('Listen', () => {
  const l1: Row = [{ kind: 'list', name: 'L1' }];
  const l2: Row = [{ kind: 'list', name: 'L2' }];

  it('Formeln: eigene Liste, ohne Liste, Zirkelverweis', () => {
    expect(errorOf(() => { checkFormula('L1', l1, NO_FORMULAS); })).toBe('Formula');
    expect(errorOf(() => { checkFormula('L1', [{ kind: 'digit', digit: '1' }], NO_FORMULAS); })).toBe('Formula');
    expect(errorOf(() => { checkFormula('L1', l2, { ...NO_FORMULAS, L2: l1 }); })).toBe('Memory limit reached');
    expect(() => { checkFormula('L3', l2, { ...NO_FORMULAS, L2: l1 }); }).not.toThrow();
  });

  it('Neuberechnung und Dimension mismatch', () => {
    const lists = { L1: ['e:1/1/1/0/0', 'e:2/1/1/0/0'], L2: ['e:5/1/1/0/0'], L3: [] };
    const sum: Row = [...l1, { kind: 'op', op: '+' }, ...l2];
    expect(errorOf(() => recalculate(lists, { ...NO_FORMULAS, L3: sum }, context))).toBe('Dimension mismatch');
    const chained = recalculate(lists, { ...NO_FORMULAS, L3: [...l1], L2: [] }, context);
    expect(chained.L3).toEqual(lists.L1);
    expect(errorOf(() => recalculate(EMPTY_LISTS, { L1: l2, L2: l1, L3: null }, context))).toBe('Memory limit reached');
  });

  it('Sortieren, Folge, Summe', () => {
    expect(sortList(['a:2.5', 'e:-1/1/1/0/0', 'e:7/1/1/0/0'], true)).toEqual(['e:7/1/1/0/0', 'a:2.5', 'e:-1/1/1/0/0']);
    const x: Row = [{ kind: 'var', name: 'x' }];
    expect(sequence(x, integer(5), integer(1), integer(-2), context).map((stored) => stored.slice(0, 5))).toEqual([
      'e:5/1',
      'e:3/1',
      'e:1/1',
    ]);
    expect(errorOf(() => sequence(x, integer(1), integer(100), integer(1), context))).toBe('List Dimension 1≤dim(list)≤50');
    expect(errorOf(() => sequence(x, integer(1), integer(0), integer(1), context))).toBe('List Dimension 1≤dim(list)≤50');
    expect(errorOf(() => sequence([], integer(1), integer(2), integer(1), context))).toBe('Syntax');
    expect(errorOf(() => sumList([]))).toBe('List Dimension 1≤dim(list)≤50');
  });
});

describe('Wurzelsummen (a+b√r)/d', () => {
  const half = exact(1n, 2n, 1n, 0, true);
  const root3 = exact(1n, 1n, 3n, 0, true);
  const show = (value: Value): string => rowText(displayRow(value, defaultForm(value), DEFAULT_MODES));

  it('Addition, Subtraktion, Multiplikation, Kehrwert, Potenz', () => {
    const sum = add(half, root3);
    expect(sum.kind).toBe('surd');
    expect(show(sum)).toBe('(1+2√(3))/2');
    expect(show(subtract(half, root3))).toBe('(1−2√(3))/2');
    expect(show(add(sum, negate(root3)))).toBe('1/2');
    const golden = add(integer(1), exact(1n, 1n, 5n, 0, true));
    expect(show(multiply(golden, golden))).toBe('6+2√(5)');
    expect(show(reciprocal(golden))).toBe('(⁻1+√(5))/4');
    expect(show(power(add(integer(1), exact(1n, 1n, 2n, 0, true)), integer(2)))).toBe('3+2√(2)');
    expect(show(power(golden, integer(-1)))).toBe('(⁻1+√(5))/4');
    expect(show(multiply(golden, exact(1n, 1n, 5n)))).toBe('5+√(5)');
    expect(show(divide(golden, integer(2), false))).toBe('(1+√(5))/2');
  });

  it('Zwei verschiedene Wurzeln bleiben exakt (Gerät, Sitzung E)', () => {
    const root2 = exact(1n, 1n, 2n, 0, true);
    expect(show(add(root3, root2))).toBe('√(3)+√(2)');
    expect(show(add(root2, root3))).toBe('√(3)+√(2)');
    expect(show(add(root2, multiply(integer(3), root3)))).toBe('3√(3)+√(2)');
    expect(show(add(multiply(integer(3), root2), root3))).toBe('√(3)+3√(2)');
    expect(show(subtract(root2, root3))).toBe('⁻√(3)+√(2)');
    expect(show(add(integer(3), root2))).toBe('3+√(2)');
    expect(show(add(root2, integer(3)))).toBe('3+√(2)');
    expect(show(multiply(add(half, root3), root2))).toBe('(2√(6)+√(2))/2');
    // (√3+√2)² = 5+2√6, 1/(√3+√2) = √3−√2
    expect(show(power(add(root3, root2), integer(2)))).toBe('5+2√(6)');
    expect(show(reciprocal(add(root3, root2)))).toBe('√(3)−√(2)');
    const value = add(root3, root2);
    expect(deserialize(serialize(value))).toEqual(value);
    // Ältere Speicherstände ohne q.
    expect(deserialize('s:1/2/3/2/1')).toEqual(add(half, root3));
  });

  it('Drei Glieder, π und Grenzfälle werden dezimal', () => {
    const root2 = exact(1n, 1n, 2n, 0, true);
    expect(add(add(integer(1), root2), root3).kind).toBe('approx');
    expect(add(add(root2, root3), exact(1n, 1n, 5n)).kind).toBe('approx');
    expect(multiply(add(integer(1), root2), add(root3, root2)).kind).toBe('approx');
    expect(add(add(half, root3), exact(1n, 1n, 1n, 1)).kind).toBe('approx');
    expect(squareRoot(add(half, root3)).kind).toBe('approx');
    expect(
      linearCombination(
        [
          [1n, 1n],
          [4n, 1n],
        ],
        1n,
      ).kind,
    ).toBe('exact');
    expect(linearCombination([[3n, 2n]], 4n)).toMatchObject({ kind: 'exact', n: 1n, d: 2n, r: 3n });
    expect(
      linearCombination(
        [
          [1n, 2n],
          [3n, 0n],
        ],
        4n,
      ),
    ).toMatchObject({ kind: 'exact', n: 1n, d: 2n, r: 1n });
    expect(linearCombination([], 4n)).toMatchObject({ kind: 'exact', n: 0n });
    expect(
      linearCombination(
        [
          [1n, 10n ** 16n],
          [2n, 1n],
        ],
        1n,
      ).kind,
    ).toBe('approx');
    expect(errorOf(() => linearCombination([[2n, 1n]], 0n))).toBe('Division by 0');
  });

  it('Exakte Werte bei 15°-Vielfachen (Gerät, Sitzung E)', () => {
    expect(show(trig('sin', integer(15), 'DEGREE'))).toBe('(√(6)−√(2))/4');
    expect(show(trig('cos', integer(75), 'DEGREE'))).toBe('(√(6)−√(2))/4');
    expect(show(trig('tan', integer(15), 'DEGREE'))).toBe('2−√(3)');
    expect(show(trig('sin', integer(105), 'DEGREE'))).toBe('(√(6)+√(2))/4');
    expect(show(trig('sin', integer(-15), 'DEGREE'))).toBe('(⁻√(6)+√(2))/4');
    expect(show(trig('sin', integer(18), 'DEGREE'))).toBe('0.309016994');
  });

  it('Zahlenwert, Vorzeichen, Speichern, Umschalten, CLASSIC, Funktionen', () => {
    const value = add(half, root3);
    expect(num(value)).toMatch(/^2\.232050807568877/);
    expect(isNegative(negate(value))).toBe(true);
    expect(isZero(value)).toBe(false);
    expect(asInteger(value)).toBeNull();
    expect(deserialize(serialize(value))).toEqual(value);
    expect(rationalize(value, 1000n)).toBeNull();
    expect(plain(value).kind).toBe('approx');
    const toggled = toggledForm(value, 'exact');
    expect(toggled?.form).toBe('decimal');
    expect(rowText(displayRow(value, 'exact', { ...DEFAULT_MODES, display: 'CLASSIC' }))).toBe('(1+2√(3))⁄2');
    expect(show(realAbs(negate(value)))).toBe('(1+2√(3))/2');
    expect(num(trig('sin', value, 'RADIAN'))).toMatch(/^0\.78922246678/);
    expect(show(valueMultiply(complex(integer(0), integer(1)), value))).toBe('(1+2√(3))/2i');
  });
});

describe('Zellformat (höchstens 8 Zeichen)', () => {
  it.each([
    ['0.0000422981', '4.230ᴇ⁻5'],
    ['0.00485367', '0.004854'],
    ['46.4', '46.4'],
    ['123456789', '1.2346ᴇ8'],
    ['-0.5', '⁻0.5'],
    ['99999.99999', '100000'],
    ['9.99999e-12', '1.00ᴇ⁻11'],
    ['0', '0'],
  ])('%s → %s', (input, output) => {
    expect(compactNumber(new Num(input))).toBe(output);
  });
});

describe('Bedienung der Werkzeuge', () => {
  it('Dateneditor: Pfeile, [2nd] ▲ ▼, delete, clear, quit', () => {
    let state = press('data data down down down enter 1 down 2 down 3 enter');
    state = press('2nd up', state);
    expect(state.dataCursor.row).toBe(0);
    state = press('2nd down', state);
    expect(state.dataCursor.row).toBe(3);
    state = press('up delete', state);
    expect(state.lists.L1).toHaveLength(2);
    state = press('clear 5 left', state);
    expect(state.dataCursor.col).toBe(2);
    state = press('right right up', state);
    expect(lines(state).at(-1)).toBe('L2(1)=');
    state = press('2nd mode', state);
    expect(state.screen).toBe('home');
    state = press('data toggle', state);
    expect(state.screen).toBe('data');
  });

  it('Dateneditor: Fehler in der Zelle kehren zum Editor zurück', () => {
    let state = press('data 1 div 0 enter');
    expect(state.error?.message).toBe('Division by 0');
    state = press('clear', state);
    expect(state.screen).toBe('data');
    state = press('enter 2nd mode', press('data 1 div 0 enter'));
    expect(state.screen).toBe('home');
  });

  it('Formeln löschen, Formel bearbeiten abbrechen', () => {
    let state = press('data data right 1 data 2');
    expect(state.formulaEdit).toBe('L1');
    state = press('2nd mode', state);
    expect(state.formulaEdit).toBeNull();
    state = press('right data right 1 data 1 add 1 enter', state);
    expect(state.formulas.L2).not.toBeNull();
    state = press('data right 3', state);
    expect(state.formulas.L2).toBeNull();
    state = press('data right 1 clear enter', state);
    expect(state.formulaEdit).toBeNull();
    state = press('data right 1 data 1 up down data right 5', state);
    expect(state.formulas.L1).toBeNull();
  });

  it('OPS: Sortieren', () => {
    // Gerät (Sitzung D): SORT LIST → →LIST (vorgewählt L1 → L2), Schaltfläche SORT.
    let state = press('data 3 down 1 down 2 enter data left 1');
    expect(lines(state)).toEqual(['SORT SM-LG     ↑', 'SORT LIST: L1 L2 L3', '→LIST: L1 L2 L3', '            SORT']);
    state = press('enter enter enter', state);
    expect(lines(state).slice(0, 3)).toEqual(['3       |1       |-------', '1       |2', '2       |3']);
    state = press('data left 2 enter left enter enter', state);
    expect(lines(state)[0]).toBe('3       |1       |-------');
    expect(state.lists.L1.map((v) => v.slice(0, 3))).toEqual(['e:3', 'e:2', 'e:1']);
    state = press('data 1', state);
    expect(state.lists.L1).toHaveLength(0);
  });

  it('2-VAR STATS und Poisson mit Liste', () => {
    let state = press('data 1 down 2 enter right 3 down 4 enter 2nd mode 2nd data 3 down down down enter');
    expect(lines(state)).toEqual(['2-Var:L1,L2,1', '1:n=2', '2:Σx=3', '3↓Σx²=5']);
    state = press('down down down down down 2nd mode', state);
    expect(state.screen).toBe('home');
    state = press('2nd data right 4 right enter 2 down down right enter enter', state);
    expect(state.screen).toBe('data');
    expect(lines(state)[0]).toMatch(/^1 {7}\|0\.27067/);
  });

  it('Ergebnisseite: SOLVE AGAIN, Speichern, Abbruch', () => {
    let state = press('2nd data right 5 enter 2 down 3 down enter');
    expect(lines(state)[1]).toMatch(/^VALUE=0\.857123/);
    state = press('right right enter right enter', state);
    expect(state.screen).toBe('home');
    expect(toNum(realOf({ kind: 'approx', v: new Num(state.vars.y.slice(2)) })).toString()).toMatch(/^0\.857/);
    state = press('2nd data right 5 enter 2 down 3 down enter down enter', state);
    expect(state.screen).toBe('form');
    state = press('2nd mode', state);
    expect(state.screen).toBe('home');
    state = press('2nd data right 1 down down down enter clear', state);
    expect(state.screen).toBe('home');
  });

  it('Maske: Fehler kehren zur Maske zurück, ◄ ► in Auswahl, [clear]', () => {
    let state = press('2nd data right 2 enter down down down enter');
    expect(state.error?.message).toBe('Syntax');
    state = press('clear', state);
    expect(state.screen).toBe('form');
    state = press('up up up left left clear', state);
    expect(state.screen).toBe('form');
    state = press('up right left clear', state);
    expect(state.screen).toBe('home');
    state = press('2nd data right 1 5', state);
    expect(lines(state)[1]).toBe('μ=5');
  });

  it('Tabelle: Blättern im Auto-Modus, Spaltenwechsel, [clear] zur Einrichtung', () => {
    let state = press('table 1 var x2 enter enter enter enter enter enter');
    expect(lines(state).slice(1, 4)).toEqual(['0       |0', '1       |1', '2       |4']);
    state = press('down down down up up up up right', state);
    expect(lines(state).slice(1, 2)).toEqual(['⁻1      |1']);
    expect(lines(state).at(-1)).toBe('f(x)=1');
    state = press('left 5', state);
    expect(lines(state).at(-1)).toBe('x=⁻1');
    state = press('clear', state);
    expect(state.screen).toBe('form');
    state = press('2nd mode', state);
    expect(state.screen).toBe('home');
  });

  it('Tabelle: Funktion mit Fehler, g ohne f, Editor wechseln', () => {
    let state = press('table 1 1 div var down 1 up');
    expect(lines(state)[0]).toBe('f(x)=1/x');
    state = press('enter enter enter enter enter enter', state);
    expect(lines(state)[1]).toBe('0       |Error   |1');
    expect(composeScreen(buildScreen(state), true).data.some((pixel) => pixel === 1)).toBe(true);
    state = press('2nd mode table 1 clear 2nd mode', state);
    expect(state.functions.f).not.toBeNull();
  });

  it('expr-eval: aus der Eingabezeile, aus dem Verlauf, Fehler, Abbruch', () => {
    let state = press('var add 1 2nd table');
    expect(lines(state)[0]).toBe('Expr=x+1');
    state = press('enter enter', state);
    expect(state.history.at(-1)?.outputText).toBe('1');
    state = press('5 enter up up 2nd table', state);
    expect(lines(state)[0]).toBe('Expr=5');
    state = press('enter', state);
    expect(state.history.at(-1)?.outputText).toBe('5');
    state = press('2nd table clear 1 div 0 enter', state);
    expect(state.error?.message).toBe('Division by 0');
    state = press('clear 2nd mode', state);
    expect(state.screen).toBe('home');
    state = press('2nd table clear var enter 1 div 0 enter', state);
    expect(state.error?.message).toBe('Division by 0');
    state = press('clear', state);
    expect(state.screen).toBe('expr');
    state = press('2nd mode 2nd table clear enter', state);
    expect(state.screen).toBe('expr');
  });

  it('Formel mit sto→ speichert das letzte Element', () => {
    const state = press('data 2 down 3 enter right data right 1 data 1 mul 2 enter');
    expect(state.lists.L2).toHaveLength(2);
  });
});
