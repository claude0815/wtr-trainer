import { describe, expect, it } from 'vitest';
import { appendKey, keyLogEntries, keySequenceText, MAX_LOGGED_KEYS } from '../../src/core/keylog';
import type { PrimaryKeyId } from '../../src/core/keys';
import { restoreState, serializeState } from '../../src/core/persist';
import { buildScreen, screenText } from '../../src/core/screen';
import { autoPowerOff, createInitialState, reduce, type CalcState } from '../../src/core/state';
import { CODE_MAP, KEY_MAP, keyFromEvent, keyboardHints } from '../../src/ui/keyboard';
import { DEFAULT_SETTINGS, clampZoom, clearAll, loadSettings, parseSettings, saveSettings, type Store } from '../../src/ui/settings';

const keys = (text: string): PrimaryKeyId[] => text.trim().split(/\s+/) as PrimaryKeyId[];

function press(text: string, state = createInitialState()): CalcState {
  return keys(text).reduce((current, key) => reduce(current, key), state);
}

describe('Tastenprotokoll (V-01, V-06)', () => {
  it('fasst 2nd mit der Zweitfunktion zusammen', () => {
    const entries = keyLogEntries(keys('2nd x2 2 5 enter'));
    expect(entries.map((entry) => entry.label)).toEqual(['√', '2', '5', 'enter']);
    expect(entries[0]?.second).toBe('sqrt');
  });

  it('2nd ohne Zweitfunktion, offenes 2nd, doppeltes 2nd', () => {
    expect(keyLogEntries(keys('2nd 7')).map((entry) => entry.label)).toEqual(['2nd', '7']);
    expect(keyLogEntries(keys('5 2nd')).at(-1)).toMatchObject({ label: '2nd', pending: true });
    expect(keyLogEntries(keys('2nd 2nd')).map((entry) => entry.label)).toEqual(['2nd', '2nd']);
  });

  it('Text für Arbeitsblätter', () => {
    expect(keySequenceText(keys('2nd x2 2 5 enter'))).toBe('[2nd][√] 25 [enter]');
    expect(keySequenceText(keys('1 dot 5 add 2 enter'))).toBe('1.5 [+] 2 [enter]');
    expect(keySequenceText(keys('sin 3 0 rparen 2nd'))).toBe('[sin sin⁻¹] 30 [)] [2nd]');
    expect(keySequenceText([])).toBe('');
  });

  it('begrenzt die Länge', () => {
    let log: PrimaryKeyId[] = [];
    for (let i = 0; i < MAX_LOGGED_KEYS + 5; i++) {
      log = appendKey(log, '1');
    }
    expect(log).toHaveLength(MAX_LOGGED_KEYS);
  });
});

describe('PC-Tastatur (T-30, T-31)', () => {
  const event = (key: string, code: string, modifiers: Partial<Record<'ctrlKey' | 'altKey' | 'metaKey', boolean>> = {}) => ({
    key,
    code,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    ...modifiers,
  });

  it('Buchstaben nach Lage, Zeichen nach Wert', () => {
    expect(keyFromEvent(event('q', 'KeyQ'))).toBe('2nd');
    // QWERTZ: physische Taste Y trägt „z“, Zuordnung nach Lage.
    expect(keyFromEvent(event('z', 'KeyY'))).toBe('data');
    expect(keyFromEvent(event('(', 'Digit8'))).toBe('lparen');
    expect(keyFromEvent(event(',', 'NumpadDecimal'))).toBe('dot');
    expect(keyFromEvent(event('Enter', 'NumpadEnter'))).toBe('enter');
    expect(keyFromEvent(event('c', 'KeyC', { ctrlKey: true }))).toBeNull();
    expect(keyFromEvent(event('F5', 'F5'))).toBeNull();
  });

  it('Übersicht enthält alle Zuordnungen', () => {
    const hints = keyboardHints();
    expect(hints.length).toBe(Object.keys(CODE_MAP).length - 1 + 3);
    expect(hints).toContainEqual({ pc: 'Q', calculator: '2nd' });
    expect(hints).toContainEqual({ pc: 'Entf', calculator: 'delete' });
    expect(Object.keys(KEY_MAP)).toContain('+');
  });
});

describe('Einstellungen und Speicher', () => {
  const memory = (): Store & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return {
      data,
      read: (key) => data.get(key) ?? null,
      write: (key, value) => {
        data.set(key, value);
      },
      remove: (key) => {
        data.delete(key);
      },
    };
  };

  it('liest gespeicherte Einstellungen und prüft sie', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('kaputt')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('{"layout":"lcd","zoom":9,"apd":false,"screenshotScale":5}')).toMatchObject({
      layout: 'lcd',
      zoom: 1.5,
      apd: false,
      screenshotScale: 8,
    });
    expect(clampZoom(0.1)).toBe(0.5);
    const store = memory();
    saveSettings(store, { ...DEFAULT_SETTINGS, highContrast: true });
    expect(loadSettings(store).highContrast).toBe(true);
    clearAll(store);
    expect(store.data.size).toBe(0);
  });

  it('Zustand speichern und wiederherstellen', () => {
    const state = press('data 1 down 2 enter 2nd mode 7 add 1 enter');
    const restored = restoreState(serializeState(state));
    expect(restored?.lists.L1).toEqual(state.lists.L1);
    expect(restored && screenText(buildScreen(restored))).toEqual(screenText(buildScreen(state)));
  });

  it('unbrauchbare Daten werden verworfen', () => {
    expect(restoreState('kein json')).toBeNull();
    expect(restoreState('{"format":"anders","version":1,"state":{}}')).toBeNull();
    expect(restoreState('{"format":"wtr-trainer-state","version":1,"state":[]}')).toBeNull();
    expect(restoreState('{"format":"wtr-trainer-state","version":1,"state":{"history":5}}')).toBeNull();
    expect(restoreState('{"format":"wtr-trainer-state","version":1,"state":{"screen":"form","form":null}}')).not.toBeNull();
    expect(restoreState('{"format":"wtr-trainer-state","version":1,"state":{"modes":{"angle":"X"},"input":[{"kind":"frac"}]}}')).toBeNull();
    // Fehlende Felder werden mit dem Anfangszustand ergänzt.
    expect(restoreState('{"format":"wtr-trainer-state","version":1,"state":{"contrast":2}}')?.contrast).toBe(2);
  });
});

describe('APD (C-142)', () => {
  it('schaltet aus, alles bleibt erhalten, [on] setzt fort', () => {
    const state = press('1 add 2 enter 3');
    const off = autoPowerOff(state);
    expect(off.power).toBe('off');
    expect(autoPowerOff(off)).toBe(off);
    const on = reduce(off, 'on');
    expect(on.screen).toBe('home');
    expect(on.input).toEqual(state.input);
    expect(on.history).toEqual(state.history);
  });
});
