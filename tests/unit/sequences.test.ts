import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { isPrimaryKeyId, type PrimaryKeyId } from '../../src/core/keys';
import type { Modes } from '../../src/core/modes';
import { deserializeReal as deserialize, toNum } from '../../src/core/exact';
import { Num } from '../../src/core/numbers';
import { buildScreen, screenText, type StatusModel } from '../../src/core/screen';
import { createInitialState, reduce, type CalcState } from '../../src/core/state';

/**
 * Tastenfolgen-Tests (SPEC 9.1). Jede Datei in tests/sequences/ ist eine Liste
 * von Fällen. Fälle einer späteren Phase werden als „todo“ geführt.
 */

export const CURRENT_PHASE = 4;

interface SequenceCase {
  readonly id: string;
  readonly title: string;
  readonly setup?: 'reset' | 'keep';
  readonly keys: string | readonly string[];
  readonly expect: {
    readonly result?: string;
    readonly screen?: readonly string[];
    readonly indicators?: readonly string[];
    readonly error?: string;
    readonly vars?: Readonly<Record<string, string | number>>;
    readonly ans?: string | number;
    readonly modes?: Partial<Modes>;
    readonly view?: CalcState['screen'] | 'off';
    /** Cursorposition in der Eingabezeile (Token-Index). */
    readonly cursor?: number;
    readonly contrast?: number;
  };
  readonly verified: 'handbuch' | 'geraet' | 'offen';
  readonly phase?: number;
  readonly note?: string;
}

const DIRECTORY = join(import.meta.dirname, '..', 'sequences');

function keyList(keys: SequenceCase['keys']): PrimaryKeyId[] {
  const list = typeof keys === 'string' ? keys.trim().split(/\s+/) : keys.map(String);
  return list.map((key) => {
    if (!isPrimaryKeyId(key)) {
      throw new Error(`Unbekannte Taste „${key}“`);
    }
    return key;
  });
}

function indicatorsOf(status: StatusModel): string[] {
  return [
    status.second ? '2ND' : null,
    status.fix ? 'FIX' : null,
    status.notation,
    status.angle,
    status.up ? 'UP' : null,
    status.down ? 'DOWN' : null,
    status.multiTap ? 'MULTITAP' : null,
  ].filter((value): value is string => value !== null);
}

function check(state: CalcState, expected: SequenceCase['expect']): void {
  const screen = buildScreen(state);
  if (expected.view !== undefined) {
    expect(state.power === 'off' ? 'off' : state.screen).toBe(expected.view);
  }
  if (expected.error !== undefined) {
    expect(state.screen).toBe('error');
    expect(state.error?.message).toBe(expected.error);
  } else {
    expect(state.error, 'unerwarteter Fehler').toBeNull();
  }
  if (expected.result !== undefined) {
    expect(state.history.at(-1)?.outputText).toBe(expected.result);
  }
  if (expected.screen !== undefined) {
    const lines = screenText(screen);
    expect(lines.slice(0, expected.screen.length)).toEqual(expected.screen);
  }
  if (expected.indicators !== undefined) {
    expect(screen.kind).not.toBe('off');
    if (screen.kind !== 'off') {
      expect(indicatorsOf(screen.status).sort()).toEqual([...expected.indicators].sort());
    }
  }
  for (const [name, value] of Object.entries(expected.vars ?? {})) {
    const stored = toNum(deserialize(state.vars[name as keyof CalcState['vars']]));
    expect(stored.equals(new Num(value)), `${name} = ${stored.toString()}`).toBe(true);
  }
  if (expected.ans !== undefined) {
    expect(toNum(deserialize(state.ans)).equals(new Num(expected.ans)), `ans = ${state.ans}`).toBe(true);
  }
  if (expected.cursor !== undefined) {
    expect(state.caret).toEqual({ path: [], pos: expected.cursor });
  }
  if (expected.contrast !== undefined) {
    expect(state.contrast).toBe(expected.contrast);
  }
  if (expected.modes !== undefined) {
    expect(state.modes).toMatchObject(expected.modes);
  }
}

const files = readdirSync(DIRECTORY).filter((name) => name.endsWith('.yaml'));

describe.each(files)('Tastenfolgen %s', (file) => {
  const cases = parse(readFileSync(join(DIRECTORY, file), 'utf8')) as SequenceCase[];
  let state = createInitialState();

  for (const testCase of cases) {
    const name = `${testCase.id} ${testCase.title} [${testCase.verified}]`;
    if ((testCase.phase ?? 1) > CURRENT_PHASE) {
      it.todo(`${name} (Phase ${testCase.phase})`);
      continue;
    }
    it(name, () => {
      if (testCase.setup !== 'keep') {
        state = createInitialState();
      }
      for (const key of keyList(testCase.keys)) {
        state = reduce(state, key);
      }
      check(state, testCase.expect);
    });
  }
});

describe('Tastenfolgen-Dateien', () => {
  it('haben eindeutige IDs und gültige Felder', () => {
    const ids = new Set<string>();
    for (const file of files) {
      const cases = parse(readFileSync(join(DIRECTORY, file), 'utf8')) as SequenceCase[];
      for (const testCase of cases) {
        expect(ids.has(testCase.id), testCase.id).toBe(false);
        ids.add(testCase.id);
        expect(['handbuch', 'geraet', 'offen']).toContain(testCase.verified);
        expect(() => keyList(testCase.keys)).not.toThrow();
      }
    }
    expect(ids.size).toBeGreaterThan(0);
  });
});
