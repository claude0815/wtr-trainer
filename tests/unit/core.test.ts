import { describe, expect, it } from 'vitest';
import { realOf } from '../../src/core/complex';
import { evaluateRow } from '../../src/core/evaluate';
import { integer, toNum } from '../../src/core/exact';
import { formatNumber } from '../../src/core/format';
import type { PrimaryKeyId } from '../../src/core/keys';
import { DEFAULT_MODES, MODE_ROWS, selectedOptionIndex, type Modes } from '../../src/core/modes';
import { CalcError, Num, checkRange, fromStored, toStored } from '../../src/core/numbers';
import { parse } from '../../src/core/parser';
import { buildScreen, screenText, wrapText } from '../../src/core/screen';
import {
  CONTRAST_LEVELS,
  HISTORY_MEMORY,
  historyCost,
  MAX_INPUT_CELLS,
  createInitialState,
  menuItemCount,
  reduce,
  type CalcState,
} from '../../src/core/state';
import { numberTextToTokens, startsOperand, tokensGlyphs, type Token } from '../../src/core/tokens';
import { editWindow } from '../../src/core/editview';

const Z = integer(0);
const ZERO_CONTEXT = { ans: Z, vars: { x: Z, y: Z, z: Z, t: Z, a: Z, b: Z, c: Z, d: Z } };

function press(state: CalcState, keys: string): CalcState {
  return keys
    .trim()
    .split(/\s+/)
    .reduce((current, key) => reduce(current, key as PrimaryKeyId), state);
}

function run(keys: string): CalcState {
  return press(createInitialState(), keys);
}

function tokens(text: string): Token[] {
  const map: Record<string, Token> = {
    '+': { kind: 'op', op: '+' },
    '-': { kind: 'op', op: '-' },
    '*': { kind: 'op', op: '*' },
    '/': { kind: 'op', op: '/' },
    '(': { kind: 'lparen' },
    ')': { kind: 'rparen' },
    '~': { kind: 'neg' },
    E: { kind: 'ee' },
    '.': { kind: 'dot' },
    '>': { kind: 'store' },
    A: { kind: 'ans' },
    x: { kind: 'var', name: 'x' },
  };
  return Array.from(text).map((ch) => map[ch] ?? { kind: 'digit', digit: ch as '0' });
}

function format(value: string, modes: Partial<Modes> = {}): string {
  return formatNumber(new Num(value), { ...DEFAULT_MODES, ...modes });
}

describe('Zahlenformat', () => {
  it('FLOAT NORMAL: 10 Ziffern inklusive führender Nullen (Gerät)', () => {
    expect(format('123456.78')).toBe('123456.78');
    expect(format('-2')).toBe('⁻2');
    expect(format('0')).toBe('0');
    expect(format('0.0001')).toBe('0.0001');
    expect(format('0.0001428571428571')).toBe('0.000142857');
    expect(format('0.01298701298701')).toBe('0.012987013');
    expect(format('0.8555555555556')).toBe('0.855555556');
    expect(format('1e-9')).toBe('0.000000001');
    expect(format('1e-10')).toBe('1ᴇ⁻10');
    expect(format('9.9999999999')).toBe('10');
    expect(format('0.99999999996')).toBe('1');
    expect(format('9999999999.4')).toBe('9999999999');
    expect(format('12345678901')).toBe('1.23456789ᴇ10');
    expect(format('9999999999.6')).toBe('1ᴇ10');
  });

  it('FIX', () => {
    expect(format('3.14159', { decimals: 2 })).toBe('3.14');
    expect(format('2', { decimals: 3 })).toBe('2.000');
    expect(format('0', { decimals: 2 })).toBe('0.00');
    expect(format('0', { decimals: 0 })).toBe('0');
    expect(format('-0.001', { decimals: 2 })).toBe('0.00');
    expect(format('12345678901', { decimals: 2 })).toBe('1.23ᴇ10');
  });

  it('FIX: höchstens 10 Ziffern (Gerät, Sitzung E)', () => {
    expect(format('12345.678', { decimals: 9 })).toBe('12345.67800');
    expect(format('0.3333333333333', { decimals: 9 })).toBe('0.333333333');
    expect(format('1234567890.4', { decimals: 2 })).toBe('1234567890');
    // Durch das Runden entsteht eine weitere Vorkommastelle.
    expect(format('99999.999999', { decimals: 9 })).toBe('100000.0000');
  });

  it('SCI', () => {
    expect(format('123456.78', { notation: 'SCI' })).toBe('1.2345678ᴇ5');
    expect(format('0.25', { notation: 'SCI' })).toBe('2.5ᴇ⁻1');
    expect(format('0', { notation: 'SCI' })).toBe('0ᴇ0');
    expect(format('99.96', { notation: 'SCI', decimals: 2 })).toBe('1.00ᴇ2');
    expect(format('-1234', { notation: 'SCI', decimals: 1 })).toBe('⁻1.2ᴇ3');
  });

  it('ENG', () => {
    expect(format('196000', { notation: 'ENG' })).toBe('196ᴇ3');
    expect(format('15', { notation: 'ENG' })).toBe('15ᴇ0');
    expect(format('0.0025', { notation: 'ENG' })).toBe('2.5ᴇ⁻3');
    expect(format('0', { notation: 'ENG', decimals: 1 })).toBe('0.0ᴇ0');
    expect(format('999.96', { notation: 'ENG', decimals: 1 })).toBe('1.0ᴇ3');
    expect(format('12345', { notation: 'ENG', decimals: 2 })).toBe('12.35ᴇ3');
  });
});

describe('Zahlen und Bereich', () => {
  it('rundet auf 13 Stellen und prüft den Bereich', () => {
    // Gerät: 16 Stellen, abgeschnitten.
    expect(checkRange(new Num('1.2345678901234567')).toString()).toBe('1.234567890123456');
    expect(() => checkRange(new Num('1e100'))).toThrow(CalcError);
    expect(checkRange(new Num('1e-100')).isZero()).toBe(true);
    expect(() => checkRange(new Num(Infinity))).toThrow(CalcError);
    expect(fromStored(toStored(new Num('2.5'))).equals(2.5)).toBe(true);
  });
});

describe('Parser und Auswertung', () => {
  const value = (text: string): string => toNum(realOf(evaluateRow(tokens(text), ZERO_CONTEXT).value)).toString();
  const errorOf = (text: string): CalcError | undefined => {
    try {
      evaluateRow(tokens(text), ZERO_CONTEXT);
      return undefined;
    } catch (error) {
      return error as CalcError;
    }
  };

  it('rechnet nach der Rangfolge der Operationen', () => {
    expect(value('2+3*4')).toBe('14');
    expect(value('10-4-3')).toBe('3');
    expect(value('8/4/2')).toBe('1');
    expect(value('~~3')).toBe('3');
    expect(value('2~3')).toBe('-6');
    expect(value('.5+5.')).toBe('5.5');
    expect(value('1E~2')).toBe('0.01');
    expect(value('(2)x')).toBe('0');
  });

  it('meldet Syntaxfehler mit Position', () => {
    expect(errorOf('')?.display).toBe('Syntax');
    expect(errorOf('()')?.position).toBe(1);
    expect(errorOf('.')?.display).toBe('Syntax');
    expect(errorOf('1E')?.display).toBe('Syntax');
    expect(errorOf('5>')?.position).toBe(2);
    expect(errorOf('5>x+1')?.position).toBe(3);
    expect(errorOf('(1+2E')?.display).toBe('Syntax');
    expect(errorOf('*2')?.position).toBe(0);
    expect(errorOf('2/0')?.display).toBe('Division by 0');
  });

  it('liefert das Speicherziel', () => {
    expect(evaluateRow(tokens('A+1>x'), ZERO_CONTEXT)).toMatchObject({ store: 'x' });
    expect(parse(tokens('5>x')).type).toBe('store');
  });

  it('erkennt Anfänge von Operanden', () => {
    expect(startsOperand(undefined)).toBe(false);
    expect(startsOperand({ kind: 'op', op: '+' })).toBe(false);
    expect(startsOperand({ kind: 'neg' })).toBe(true);
  });

  it('wandelt angezeigte Zahlen in Tokens', () => {
    expect(tokensGlyphs(numberTextToTokens('⁻1.5ᴇ⁻3'))).toEqual(['⁻', '1', '.', '5', 'ᴇ', '⁻', '3']);
    expect(() => numberTextToTokens('1/2')).toThrow();
  });
});

describe('Modi', () => {
  it('liefert die gewählte Option je Zeile', () => {
    expect(MODE_ROWS).toHaveLength(5);
    expect(selectedOptionIndex(2, { ...DEFAULT_MODES, decimals: 3 })).toBe(4);
    expect(selectedOptionIndex(9, DEFAULT_MODES)).toBe(0);
  });
});

describe('Zustandsautomat', () => {
  it('ignoriert im ausgeschalteten Zustand alles außer on', () => {
    const off = run('2nd on');
    expect(off.power).toBe('off');
    expect(press(off, '5 enter')).toBe(off);
    expect(press(off, 'on').screen).toBe('memoryCleared');
    expect(press(off, 'on 7').screen).toBe('home');
  });

  it('ignoriert 2nd + Taste ohne Zweitfunktion, 2ND erlischt (Gerät)', () => {
    const state = run('2nd 7');
    expect(state.second).toBe(false);
    expect(state.input).toHaveLength(0);
    expect(run('1 2nd up').selection).toBeNull();
    expect(run('1 enter 2nd up').selection).toEqual({ entry: 0, part: 'output' });
  });

  it('begrenzt den Kontrast', () => {
    const low = run(Array.from({ length: 20 }, () => '2nd sub').join(' '));
    expect(low.contrast).toBe(0);
    const high = run(Array.from({ length: 20 }, () => '2nd add').join(' '));
    expect(high.contrast).toBe(CONTRAST_LEVELS - 1);
  });

  it('begrenzt die Eingabelänge (Limit-Cursor)', () => {
    const full = run(Array.from({ length: MAX_INPUT_CELLS + 5 }, () => '1').join(' '));
    // Gerät (Sitzung E): 102 Ziffern.
    expect(full.input).toHaveLength(102);
    const screen = buildScreen(full);
    expect(screen.kind === 'math' && screen.cursor?.kind).toBe('limit');
    // Gerät (Sitzung E): Einfügen aus dem Verlauf füllt die Zeile nur bis zur Grenze, ohne Meldung.
    const history = press(run('1 2 3 enter'), Array.from({ length: MAX_INPUT_CELLS - 1 }, () => '1').join(' '));
    const pasted = press(history, 'up up enter');
    expect(pasted.error).toBeNull();
    expect(pasted.input).toHaveLength(MAX_INPUT_CELLS);
  });

  it('hält den Verlauf im Speicher begrenzt (Gerät: 36 kurze, 24 lange Einträge)', () => {
    const repeat = (count: number): string => Array.from({ length: count }, () => 'enter').join(' ');
    const short = run(`1 enter add 1 enter ${repeat(38)}`);
    expect(short.history).toHaveLength(36);
    expect(short.history[0]?.outputText).toBe('5');
    const long = run(`1 enter add 1 sub 1 add 1 sub 1 add 1 sub 1 add 1 enter ${repeat(38)}`);
    expect(long.history).toHaveLength(24);
    expect(long.history[0]?.outputText).toBe('17');
    const used = long.history.reduce((sum, entry) => sum + historyCost(entry), 0);
    expect(used).toBeLessThanOrEqual(HISTORY_MEMORY);
  });

  it('blättert im Verlauf bis zum ersten Eintrag', () => {
    const state = run('1 enter 2 enter up up up up up up');
    expect(state.selection).toEqual({ entry: 0, part: 'input' });
    expect(press(state, 'down').selection).toEqual({ entry: 0, part: 'output' });
    expect(run('down').selection).toBeNull();
    expect(run('up').selection).toBeNull();
    expect(press(state, 'left').selection).toEqual(state.selection);
    expect(press(state, 'right').selection).toEqual(state.selection);
    expect(press(state, '2nd mode').selection).toBeNull();
    expect(press(state, 'clear').selection).toBeNull();
  });

  it('zeigt beim Blättern ausgeblendete Einträge wieder an', () => {
    const state = run('1 enter clear up');
    expect(state.visibleFrom).toBe(0);
    expect(screenText(buildScreen(state))[0]).toBe('1              1');
  });

  it('springt beim Blättern nach oben, wenn die Auswahl außerhalb liegt', () => {
    const state = run('1 enter 2 enter 3 enter 4 enter 5 enter up up up up up up up up up up');
    expect(screenText(buildScreen(state))[0]).toBe('1              1');
  });

  it('wechselt mit [2nd][insert] den Einfügemodus', () => {
    expect(run('2nd delete').insertMode).toBe(true);
    expect(run('2nd delete 2nd delete').insertMode).toBe(false);
    expect(run('delete').input).toHaveLength(0);
    const screen = buildScreen(run('2nd delete'));
    expect(screen.kind === 'math' && screen.cursor?.kind).toBe('insert');
  });

  it('bewegt den Cursor im Mode-Bildschirm', () => {
    let state = run('mode left');
    expect(state.modeCursor).toEqual({ row: 0, col: 0 });
    state = press(state, 'right right right right');
    expect(state.modeCursor).toEqual({ row: 0, col: 2 });
    state = press(state, 'up');
    expect(state.modeCursor.row).toBe(0);
    state = press(state, 'down down down down down down');
    expect(state.modeCursor.row).toBe(4);
    state = press(state, 'right enter');
    expect(state.modes.display).toBe('CLASSIC');
    expect(press(state, '5').screen).toBe('mode');
    expect(press(state, '2nd mode').screen).toBe('home');
  });

  it('bedient Menüs mit Pfeilen und Ziffern', () => {
    expect(menuItemCount('home')).toBe(0);
    let state = run('2nd sto up');
    expect(state.menuCursor).toBe(7);
    expect(state.menuScroll).toBe(5);
    expect(screenText(buildScreen(state))).toEqual(['RECALL VAR', '6↑b=0', '7:c=0', '8:d=0']);
    state = press(state, 'down');
    expect(state.menuCursor).toBe(0);
    expect(state.menuScroll).toBe(0);
    expect(press(state, '9').screen).toBe('recall');
    expect(press(state, 'add').screen).toBe('recall');
    expect(press(state, '2nd mode').screen).toBe('home');
    expect(press(state, '8').input).toHaveLength(1);
    expect(run('2nd var 2').screen).toBe('home');
  });

  it('ignoriert auf dem Fehlerbildschirm andere Tasten', () => {
    const error = run('1 div 0 enter');
    expect(press(error, '5 add enter').screen).toBe('error');
  });

  it('übernimmt nach einem Fehler in der wiederholten Eingabe die Eingabe', () => {
    // ans = 2.5 → 1/(ans−2) = 2 → Wiederholung: 1/(2−2) → Division by 0
    const state = run('2 dot 5 enter 1 div lparen 2nd neg sub 2 rparen enter clear enter');
    expect(state.screen).toBe('error');
    expect(screenText(buildScreen(press(state, 'clear')))[0]).toBe('1/(ans−2)');
  });

  it('zeigt Statuspfeile im Menü nicht an', () => {
    const screen = buildScreen(run('2nd sto down down down'));
    expect(screen.kind === 'cells' && screen.status.up).toBe(false);
  });

  it('kürzt lange Verlaufseinträge', () => {
    const state = run(Array.from({ length: 20 }, () => '1').join(' ') + ' enter');
    expect(screenText(buildScreen(state))[0]).toBe('111111111111111▶');
  });

  it('beendet Multi-Tap mit jeder anderen Taste', () => {
    const state = run('var var 2nd var');
    expect(state.multiTap).toBeNull();
    expect(state.screen).toBe('clearvar');
  });
});

describe('Ausschnitt der Eingabezeile', () => {
  it('zeigt kurze Eingaben vollständig', () => {
    expect(editWindow(96, 90, 96, 0)).toEqual({ scroll: 0, width: 96, moreLeft: false, moreRight: false });
  });

  it('blättert mit Markierungen links und rechts', () => {
    expect(editWindow(114, 108, 114, 0)).toEqual({ scroll: 24, width: 90, moreLeft: true, moreRight: false });
    expect(editWindow(114, 0, 6, 24)).toEqual({ scroll: 0, width: 90, moreLeft: false, moreRight: true });
    expect(editWindow(240, 120, 126, 60)).toEqual({ scroll: 60, width: 84, moreLeft: true, moreRight: true });
    expect(editWindow(240, 180, 186, 60)).toEqual({ scroll: 102, width: 84, moreLeft: true, moreRight: true });
  });
});

describe('Bildschirm', () => {
  it('bricht Texte um', () => {
    expect(wrapText('Expression is too long')).toEqual(['Expression is', 'too long']);
    expect(wrapText('')).toEqual([]);
  });

  it('zeigt den Fehler als Text', () => {
    expect(screenText(buildScreen(run('1 div 0 enter')))).toEqual(['Error', 'Division by 0', '', '']);
  });

  it('zeigt im ausgeschalteten Zustand nichts', () => {
    expect(screenText(buildScreen(run('2nd on')))).toEqual([]);
  });
});
