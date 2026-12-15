import { describe, expect, it } from 'vitest';
import {
  ERR_DATA_TYPE,
  complex,
  conjugate,
  imaginaryPart,
  realAbs,
  realOf,
  realPart,
  valueAbs,
  valueDivide,
  valueMultiply,
  valuePower,
  valueReciprocal,
  valueSquareRoot,
  valueSubtract,
} from '../../src/core/complex';
import { PHYSICAL_CONSTANTS, constantValue } from '../../src/core/constants';
import { evaluateRow, type EvalContext } from '../../src/core/evaluate';
import { approx, deserialize, exact, forAns, integer, serialize, toNum, type Real, type Value } from '../../src/core/exact';
import { emptyTemplate, rowText, type Row } from '../../src/core/expr';
import {
  RANDOM_MODULUS,
  RANDOM_ZERO_SEED,
  expE,
  fPart,
  factorial,
  hyperbolic,
  iPart,
  intPart,
  inverseTrig,
  ln,
  log10,
  logBase,
  mod,
  nCr,
  nextRandom,
  pow10,
  randomInteger,
  round,
  seedFrom,
  trig,
} from '../../src/core/functions';
import { MENUS, menuTab } from '../../src/core/menus';
import { DEFAULT_MODES } from '../../src/core/modes';
import { CalcError, Num } from '../../src/core/numbers';
import { defaultForm, displayRow, toggledForm } from '../../src/core/result';
import { buildScreen, screenText } from '../../src/core/screen';
import { createInitialState, reduce, withRandomSeed, type CalcState } from '../../src/core/state';
import { tokenGlyphs, type Token } from '../../src/core/tokens';
import type { PrimaryKeyId } from '../../src/core/keys';
import { layoutRow } from '../../src/formulapr/layout';
import { composeScreen } from '../../src/lcd/compose';
import { LARGE_FONT, SMALL_FONT } from '../../src/lcd/fonts';

const num = (value: Real | Value): string => toNum(realOf(value)).toString();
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
const show = (value: Value): string => rowText(displayRow(value, defaultForm(value), DEFAULT_MODES));

function press(keys: string, state = createInitialState()): CalcState {
  let next = state;
  for (const key of keys.trim().split(/\s+/)) {
    next = reduce(next, key as PrimaryKeyId);
  }
  return next;
}

describe('Trigonometrie', () => {
  it('exakte Werte bei 30°- und 45°-Vielfachen', () => {
    expect(show(trig('sin', integer(150), 'DEGREE'))).toBe('1/2');
    expect(show(trig('sin', integer(225), 'DEGREE'))).toBe('⁻√(2)/2');
    expect(show(trig('cos', integer(-60), 'DEGREE'))).toBe('1/2');
    expect(show(trig('tan', integer(60), 'DEGREE'))).toBe('√(3)');
    expect(show(trig('tan', integer(30), 'DEGREE'))).toBe('√(3)/3');
    expect(show(trig('sin', integer(390), 'DEGREE'))).toBe('1/2');
  });

  it('Neugrad: 50 Neugrad = 45°', () => {
    expect(show(trig('sin', integer(50), 'GRADIAN'))).toBe('√(2)/2');
    expect(errorOf(() => trig('tan', integer(100), 'GRADIAN'))).toBe('Domain');
  });

  it('Bogenmaß mit π-Vielfachen', () => {
    expect(show(trig('cos', exact(2n, 3n, 1n, 1), 'RADIAN'))).toBe('⁻1/2');
    expect(show(trig('sin', exact(0n), 'RADIAN'))).toBe('0');
    expect(num(trig('sin', integer(1), 'RADIAN'))).toMatch(/^0\.841470984807896/);
  });

  it('Dezimale Argumente bei Sonderwinkeln ergeben Dezimalzahlen', () => {
    const value = trig('cos', approx(new Num('90.0')), 'DEGREE');
    expect(value.kind).toBe('approx');
    expect(num(value)).toBe('0');
    expect(errorOf(() => trig('tan', approx(new Num('270')), 'DEGREE'))).toBe('Domain');
    expect(num(trig('sin', approx(new Num('0.5')), 'RADIAN'))).toMatch(/^0\.479425538604203/);
  });

  it('Umkehrfunktionen exakt', () => {
    expect(show(inverseTrig('asin', exact(1n, 2n), 'DEGREE'))).toBe('30');
    expect(show(inverseTrig('acos', exact(-1n, 2n), 'DEGREE'))).toBe('120');
    expect(show(inverseTrig('atan', exact(-1n, 1n, 3n), 'RADIAN'))).toBe('⁻π/3');
    expect(show(inverseTrig('asin', integer(1), 'GRADIAN'))).toBe('100');
    expect(show(inverseTrig('atan', exact(1n, 3n, 3n), 'GRADIAN'))).toBe('100/3');
  });

  it('Umkehrfunktionen dezimal und Definitionsbereich', () => {
    expect(num(inverseTrig('acos', approx(new Num('0.3')), 'DEGREE'))).toMatch(/^72\.542396876/);
    expect(errorOf(() => inverseTrig('acos', integer(-2), 'DEGREE'))).toBe('Domain');
    expect(num(inverseTrig('atan', integer(7), 'RADIAN'))).toMatch(/^1\.428899272/);
  });
});

describe('Hyperbelfunktionen', () => {
  it('Werte und Definitionsbereiche', () => {
    expect(num(hyperbolic('cosh', integer(1)))).toMatch(/^1\.543080634815243/);
    expect(num(hyperbolic('cosh', integer(0)))).toBe('1');
    expect(num(hyperbolic('tanh', integer(1)))).toMatch(/^0\.761594155955764/);
    expect(num(hyperbolic('sinh', integer(0)))).toBe('0');
    expect(num(hyperbolic('acosh', integer(1)))).toBe('0');
    expect(num(hyperbolic('acosh', integer(2)))).toMatch(/^1\.316957896924816/);
    expect(errorOf(() => hyperbolic('acosh', exact(1n, 2n)))).toBe('Domain');
    expect(num(hyperbolic('atanh', exact(1n, 2n)))).toMatch(/^0\.549306144334054/);
    expect(errorOf(() => hyperbolic('atanh', integer(1)))).toBe('Domain');
  });
});

describe('Logarithmen und Exponentialfunktionen', () => {
  it('exakte Zehnerpotenzen', () => {
    expect(num(log10(exact(1n, 100n)))).toBe('-2');
    expect(num(log10(integer(1000)))).toBe('3');
    expect(num(log10(integer(2)))).toMatch(/^0\.301029995663981/);
    expect(num(log10(exact(3n, 7n)))).toMatch(/^-0\.367976785/);
  });

  it('ln und Definitionsbereich', () => {
    expect(num(ln(integer(1)))).toBe('0');
    expect(errorOf(() => ln(integer(-1)))).toBe('Domain');
    expect(errorOf(() => log10(integer(0)))).toBe('Domain');
  });

  it('logBASE', () => {
    expect(num(logBase(integer(8), integer(2)))).toBe('3');
    expect(num(logBase(exact(1n, 9n), integer(3)))).toBe('-2');
    expect(num(logBase(integer(10), integer(3)))).toMatch(/^2\.095903274289384/);
    // Gerät (Sitzung C): Basis 1 → Division by 0.
    expect(errorOf(() => logBase(integer(5), integer(1)))).toBe('Division by 0');
    expect(errorOf(() => logBase(integer(5), approx(new Num('1.0'))))).toBe('Division by 0');
    expect(errorOf(() => logBase(integer(5), integer(-2)))).toBe('Domain');
  });

  it('e^x und 10^x', () => {
    expect(num(expE(integer(0)))).toBe('1');
    expect(num(expE(integer(1)))).toMatch(/^2\.718281828459045/);
    expect(errorOf(() => expE(integer(300)))).toBe('Overflow');
    expect(num(expE(integer(-300)))).toBe('0');
    expect(show(pow10(integer(-3)))).toBe('1/1000');
  });
});

describe('Wahrscheinlichkeit', () => {
  it('Fakultät', () => {
    expect(num(factorial(integer(0)))).toBe('1');
    expect(toNum(factorial(integer(69))).toExponential(15)).toBe('1.711224524281413e+98');
    expect(errorOf(() => factorial(exact(1n, 2n)))).toBe('Domain');
    expect(errorOf(() => factorial(integer(-1)))).toBe('Domain');
  });

  it('nCr', () => {
    expect(num(nCr(integer(5), integer(0)))).toBe('1');
    expect(num(nCr(integer(3), integer(5)))).toBe('0');
    expect(errorOf(() => nCr(integer(5), approx(new Num('2.5'))))).toBe('Domain');
  });

  it('Zufallsgenerator wie in der Handbuch-Abbildung', () => {
    const source = { seed: seedFrom(integer(5)) };
    expect(num(nextRandom(source))).toBe(new Num(200070).dividedBy(RANDOM_MODULUS).toString());
    expect(num(randomInteger(source, integer(5), integer(3)))).toBe('5');
    expect(seedFrom(integer(0))).toBe(RANDOM_ZERO_SEED);
    expect(errorOf(() => seedFrom(exact(1n, 2n)))).toBe('Domain');
    expect(errorOf(() => randomInteger(source, exact(1n, 2n), integer(3)))).toBe('Domain');
  });
});

describe('NUM-Menü', () => {
  it('iPart, fPart, int mit Brüchen und Dezimalzahlen', () => {
    expect(show(iPart(exact(-7n, 2n)))).toBe('⁻3');
    expect(show(fPart(exact(-7n, 2n, 1n, 0, true)))).toBe('⁻1/2');
    expect(show(intPart(exact(-7n, 2n)))).toBe('⁻4');
    expect(num(iPart(approx(new Num('-4.9'))))).toBe('-4');
    expect(num(fPart(exact(1n, 1n, 2n)))).toMatch(/^0\.414213562373095/);
    expect(num(intPart(exact(1n, 1n, 1n, 1)))).toBe('3');
  });

  it('mod', () => {
    // Gerät (Sitzung C): nur ganze Zahlen, Dividend ≥ 0, Divisor ≥ 1.
    expect(num(mod(integer(17), integer(12)))).toBe('5');
    expect(num(mod(approx(new Num('17')), integer(16)))).toBe('1');
    expect(num(mod(integer(0), integer(3)))).toBe('0');
    expect(errorOf(() => mod(integer(-7), integer(3)))).toBe('Domain');
    expect(errorOf(() => mod(exact(7n, 2n), integer(1)))).toBe('Domain');
    expect(errorOf(() => mod(approx(new Num('7.5')), integer(2)))).toBe('Domain');
    expect(errorOf(() => mod(integer(7), integer(-3)))).toBe('Domain');
    expect(errorOf(() => mod(integer(5), integer(0)))).toBe('Domain');
  });

  it('round', () => {
    expect(num(round(exact(2n, 3n), integer(3)))).toBe('0.667');
    expect(num(round(approx(new Num('-2.5')), integer(0)))).toBe('-3');
    expect(errorOf(() => round(integer(1), integer(10)))).toBe('Domain');
  });
});

describe('Komplexe Zahlen', () => {
  const i = complex(integer(0), integer(1));
  const z = complex(integer(3), integer(4));

  it('Grundrechenarten', () => {
    expect(show(valueMultiply(i, i))).toBe('⁻1');
    expect(show(valueSubtract(z, i))).toBe('3+3i');
    expect(show(valueDivide(integer(1), complex(integer(1), integer(1)), false))).toBe('1/2−1/2i');
    expect(show(valueDivide(integer(1), complex(integer(1), integer(1)), true))).toBe('0.5−0.5i');
    expect(show(valueReciprocal(i))).toBe('⁻i');
    expect(show(valueDivide(z, integer(2), false))).toBe('3/2+2i');
  });

  it('Potenzen, Betrag, Konjugation', () => {
    expect(show(valuePower(complex(integer(1), integer(1)), integer(3)))).toBe('⁻2+2i');
    expect(show(valuePower(i, integer(-1)))).toBe('⁻i');
    expect(errorOf(() => valuePower(i, exact(1n, 2n)))).toBe(ERR_DATA_TYPE);
    expect(show(valueAbs(complex(integer(1), integer(1))))).toBe('√(2)');
    expect(show(conjugate(z))).toBe('3−4i');
    expect(show(realPart(z))).toBe('3');
    expect(show(imaginaryPart(z))).toBe('4');
    expect(show(imaginaryPart(integer(5)))).toBe('0');
    expect(show(realAbs(approx(new Num('-2.5'))))).toBe('2.5');
  });

  it('Wurzel negativer Zahlen nur im Modus a+bi', () => {
    expect(show(valueSquareRoot(integer(-8), true))).toBe('2√(2)i');
    expect(errorOf(() => valueSquareRoot(integer(-8), false))).toBe('Domain');
    expect(errorOf(() => valueSquareRoot(i, true))).toBe(ERR_DATA_TYPE);
  });

  it('Darstellung, Umschalten und Speichern', () => {
    const value = complex(approx(new Num('0.25')), approx(new Num('-1')));
    expect(show(value)).toBe('0.25−i');
    const toggled = toggledForm(value, 'decimal');
    expect(toggled && rowText(displayRow(toggled.value, toggled.form, DEFAULT_MODES))).toBe('1/4−i');
    expect(toggledForm(z, 'decimal')).toBeNull();
    expect(deserialize(serialize(forAns(value)))).toEqual(forAns(value));
    expect(show(complex(integer(0), integer(-6)))).toBe('⁻6i');
  });
});

describe('Konstanten und Menüs', () => {
  it('20 Konstanten mit Werten aus dem Handbuch', () => {
    expect(PHYSICAL_CONSTANTS).toHaveLength(20);
    expect(constantValue('atm')).toBe('101325');
    expect(MENUS.constants.map((tab) => tab.title)).toEqual(['NAMES', 'UNITS']);
    expect(menuTab('math', 5).title).toBe('MATH');
  });

  it('Menüzeilen passen in 16 Zeichen, alle Zeichen haben eine Glyphe', () => {
    for (const tabs of Object.values(MENUS)) {
      for (const tab of tabs) {
        tab.items.forEach((item, index) => {
          const cells = `${index + 1}:`.length + item.label.length;
          expect(cells, item.label.join('')).toBeLessThanOrEqual(16);
          for (const glyph of item.label) {
            const known = glyph.startsWith('sub:') ? SMALL_FONT.has(glyph.slice(4)) : LARGE_FONT.has(glyph);
            expect(known, glyph).toBe(true);
          }
        });
      }
    }
  });

  it('Konstanten mit Index werden tiefgestellt gezeichnet', () => {
    const token: Token = { kind: 'const', id: 'NA' };
    expect(tokenGlyphs(token)).toEqual(['N', 'sub:A']);
    const box = layoutRow([token], 'large');
    expect(box.descent).toBeGreaterThan(0);
    const state = press('2nd lparen 4');
    expect(screenText(buildScreen(state))[0]).toBe('NA');
  });
});

describe('Auswertung', () => {
  const context: EvalContext = {
    ans: integer(0),
    vars: { x: integer(2), y: integer(0), z: integer(0), t: integer(0), a: integer(0), b: integer(0), c: integer(0), d: integer(0) },
    random: { seed: 5 },
  };
  const row = (...tokens: Token[]): Row => tokens;
  const digit = (d: string): Token => ({ kind: 'digit', digit: d as '0' });

  it('CLASSIC sum( mit Variable und Grenzen', () => {
    const input = row(
      { kind: 'fn', fn: 'sum' },
      { kind: 'var', name: 'x' },
      { kind: 'square' },
      { kind: 'comma' },
      { kind: 'var', name: 'x' },
      { kind: 'comma' },
      digit('1'),
      { kind: 'comma' },
      digit('3'),
      { kind: 'rparen' },
    );
    expect(num(evaluateRow(input, context).value)).toBe('14');
  });

  it('sum( ohne Variable an zweiter Stelle → Argument', () => {
    const input = row({ kind: 'fn', fn: 'sum' }, digit('1'), { kind: 'comma' }, digit('2'), { kind: 'comma' }, digit('1'), { kind: 'comma' }, digit('3'));
    expect(errorOf(() => evaluateRow(input, context))).toBe('Argument');
  });

  it('Komma außerhalb einer Funktion → Syntax', () => {
    expect(errorOf(() => evaluateRow(row(digit('1'), { kind: 'comma' }, digit('2')), context))).toBe('Syntax');
    expect(errorOf(() => evaluateRow(row({ kind: 'fn', fn: 'sin' }, { kind: 'rparen' }), context))).toBe('Syntax');
  });

  it('Konstanten e, π, rand und Speichern in rand', () => {
    expect(num(evaluateRow(row({ kind: 'euler' }), context).value)).toBe('2.718281828459');
    const stored = evaluateRow(row(digit('7'), { kind: 'store' }, { kind: 'rand' }), context);
    expect(stored.seed).toBe(7);
    expect(errorOf(() => evaluateRow(row(digit('7'), { kind: 'store' }, digit('2')), context))).toBe('Syntax');
  });

  it('Fakultät nach einer Potenz und nCr-Rangfolge', () => {
    // CLASSIC: ! bindet stärker als ^ (Rangstufe 3 vor 4); hinter der Potenzvorlage wirkt es auf die Potenz.
    const caret = row(digit('2'), { kind: 'caret' }, digit('2'), { kind: 'factorial' });
    expect(num(evaluateRow(caret, context, 'left').value)).toBe('4');
    const template: Row = [digit('2'), { kind: 'pow', exp: [digit('2')] }, { kind: 'factorial' }];
    expect(num(evaluateRow(template, context).value)).toBe('24');
    const ncr = row(digit('2'), { kind: 'op', op: '*' }, digit('5'), { kind: 'ncr' }, digit('2'));
    expect(num(evaluateRow(ncr, context).value)).toBe('20');
  });

  it('Funktionen mit komplexem Argument → Invalid data type', () => {
    const input = row({ kind: 'fn', fn: 'sin' }, { kind: 'imag' }, { kind: 'rparen' });
    expect(errorOf(() => evaluateRow(input, context))).toBe(ERR_DATA_TYPE);
  });

  it('Vorlagen e^, 10^, log□, Betrag, Σ, Π', () => {
    const logbase = { ...emptyTemplate('logbase'), base: [digit('2')], arg: [digit('8')] } as Row[number];
    expect(num(evaluateRow([logbase], context).value)).toBe('3');
    const exp = { ...emptyTemplate('exp'), exp: [digit('0')] } as Row[number];
    expect(num(evaluateRow([exp], context).value)).toBe('1');
    const prod = { ...emptyTemplate('prod'), lower: [digit('1')], upper: [digit('4')], body: [{ kind: 'var', name: 'x' }] } as Row[number];
    expect(num(evaluateRow([prod], context).value)).toBe('24');
    expect(rowText([prod])).toBe('Π(x=1,4)(x)');
  });
});

describe('Bedienung', () => {
  it('Menü mit ◄ ► wechseln, ▲ ▼ blättern, [clear] verlässt es', () => {
    let state = press('math right right');
    expect(screenText(buildScreen(state))[1]).toBe('1:sum(');
    state = press('left down down down', state);
    expect(state.menuCursor).toBe(3);
    expect(screenText(buildScreen(state))[3]).toBe('4↓fPart(');
    state = press('up up up up', state);
    expect(state.menuCursor).toBe(5);
    state = press('clear', state);
    expect(state.screen).toBe('home');
    expect(press('2nd fact right').menu?.tab).toBe(0);
    expect(press('math 9').screen).toBe('menu');
    expect(press('math mode').screen).toBe('menu');
  });

  it('Menü aus dem op-Editor fügt in die Operation ein', () => {
    const state = press('2nd mul add math right 1 2nd x2 4');
    expect(state.screen).toBe('setop');
    expect(screenText(buildScreen(state))[0]).toBe('op=+|√(4)|');
    expect(press('2nd mode', state).screen).toBe('home');
    expect(press('up', state).screen).toBe('setop');
    expect(press('2nd mul 2nd mul', createInitialState()).screen).toBe('setop');
  });

  it('Leere Operation speichern löscht sie', () => {
    let state = press('2nd mul add 1 enter 2nd mul clear enter');
    expect(state.operation).toBeNull();
    state = press('2nd rparen', state);
    expect(screenText(buildScreen(state))).toEqual(['Error', '[2nd][set op]:', 'Operation', 'is not defined.']);
  });

  it('op ohne Verlauf verwendet ans', () => {
    const state = press('2nd mul add 1 enter clear 2nd rparen');
    expect(state.history.at(-1)?.outputText).toBe('1');
    expect(state.history.at(-1)?.counter).toBe(1);
  });

  it('CLASSIC: Mehrfachdruck fügt Funktionen statt Vorlagen ein', () => {
    const classic = press('mode down down down down right enter clear');
    expect(screenText(buildScreen(press('epow epow', classic)))[0]).toBe('10^(');
    expect(screenText(buildScreen(press('math 1', classic)))[0]).toBe('sum(');
    expect(screenText(buildScreen(press('pi 2nd x2 2 enter', classic)))[0]).toBe('π√(2       √(2)π');
  });

  it('! am Zeilenanfang setzt ans davor, nCr ersetzt es', () => {
    const state = press('3 enter fact fact');
    expect(screenText(buildScreen(state))[1]).toBe('ans nCr');
  });

  it('Mehrfachdruck ersetzt eine Vorlage durch ein Token und zurück', () => {
    const state = press('lnlog lnlog lnlog lnlog lnlog lnlog');
    expect(screenText(buildScreen(state))[0]).toBe('log_□(□)');
    expect(state.caret.path).toHaveLength(1);
  });

  it('Σ-Vorlage wird gezeichnet', () => {
    const state = press('math 1 1 right 4 right var mul 2');
    const bitmap = composeScreen(buildScreen(state), true);
    expect(Array.from(bitmap.data).some((pixel) => pixel === 1)).toBe(true);
    const sum = state.input[0];
    expect(sum && layoutRow([sum], 'large').descent).toBeGreaterThan(4);
  });

  it('Startwert von außen (Gerät: nach dem Reset jedes Mal eine andere Zahl)', () => {
    const first = press('2nd fact 1 enter', withRandomSeed(createInitialState(), 1));
    const second = press('2nd fact 1 enter', withRandomSeed(createInitialState(), 2));
    expect(first.history.at(-1)?.outputText).not.toBe(second.history.at(-1)?.outputText);
    expect(withRandomSeed(createInitialState(), RANDOM_MODULUS).randomSeed).toBe(RANDOM_ZERO_SEED);
    expect(withRandomSeed(createInitialState(), -7.9).randomSeed).toBe(7);
  });

  it('Zufallszahl mit rand', () => {
    const state = press('2nd fact 1 enter');
    expect(state.randomSeed).not.toBe(RANDOM_ZERO_SEED);
    expect(state.history.at(-1)?.outputText).toMatch(/^0\.\d+$/);
  });
});
