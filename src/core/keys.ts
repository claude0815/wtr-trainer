/**
 * Tasten-IDs, Primär- und Zweitbelegung, Multi-Tap-Zyklen (SPEC 3.1–3.4).
 *
 * Einzige Quelle für Tasten-IDs. Verwendet von Core, Tests, Tastenprotokoll
 * und Computertastatur. Diese Datei kennt keine Oberfläche (C-01).
 */

/** Physische Tasten des Geräts (Primärbelegung), Reihenfolge wie im Tastenfeld. */
export const PRIMARY_KEY_IDS = [
  '2nd', 'mode', 'delete', 'left', 'up',
  'lnlog', 'math', 'data', 'down', 'right',
  'epow', 'ee', 'fact', 'table', 'clear',
  'pi', 'sin', 'cos', 'tan', 'div',
  'pow', 'frac', 'lparen', 'rparen', 'mul',
  'x2', '7', '8', '9', 'sub',
  'var', '4', '5', '6', 'add',
  'sto', '1', '2', '3', 'toggle',
  'on', '0', 'dot', 'neg', 'enter',
] as const;

export type PrimaryKeyId = (typeof PRIMARY_KEY_IDS)[number];

/** Zweitfunktionen (`[2nd]` + Taste), IDs laut SPEC 3.2. */
export const SECOND_KEY_IDS = [
  'quit', 'insert', 'statdistr', 'random', 'expreval', 'complex',
  'nroot', 'recip', 'constants', 'op', 'setop', 'sqrt',
  'contrastDown', 'contrastUp', 'clearvar', 'recall', 'fd',
  'offreset', 'comma', 'ans',
] as const;

export type SecondKeyId = (typeof SECOND_KEY_IDS)[number];

export type KeyId = PrimaryKeyId | SecondKeyId;

/**
 * Optische Gruppe (SPEC 3.1): `accent` = 2nd, `digit` = helle Zifferntasten,
 * `dark` = alle übrigen Tasten, `arrow` = Teil des Steuerkreuzes.
 */
export type KeyGroup = 'accent' | 'digit' | 'dark' | 'arrow';

export interface SecondFunction {
  readonly id: SecondKeyId;
  /** Beschriftung wörtlich wie auf dem Gerät (Klartext). */
  readonly label: string;
}

export interface KeyDef {
  readonly id: PrimaryKeyId;
  /** Aufdruck als Klartext (für Tastenprotokoll, Tests, Hilfetexte). */
  readonly label: string;
  /** Reihe 1–9 laut Tabelle 3.1. */
  readonly row: number;
  /** Spalte 1–5 laut Tabelle 3.1. */
  readonly col: number;
  readonly group: KeyGroup;
  readonly second?: SecondFunction;
}

type KeySpec = readonly [label: string, group: KeyGroup, second?: readonly [SecondKeyId, string]];

/** Tabelle 3.1 und 3.2, zeilenweise. Am Gerätefoto geprüft. */
const KEY_SPECS: Readonly<Record<PrimaryKeyId, KeySpec>> = {
  // Reihe 1
  '2nd': ['2nd', 'accent'],
  mode: ['mode', 'dark', ['quit', 'quit']],
  delete: ['delete', 'dark', ['insert', 'insert']],
  left: ['◄', 'arrow'],
  up: ['▲', 'arrow'],
  // Reihe 2
  lnlog: ['ln log', 'dark'],
  math: ['math', 'dark'],
  data: ['data', 'dark', ['statdistr', 'stat/distr']],
  down: ['▼', 'arrow'],
  right: ['►', 'arrow'],
  // Reihe 3
  epow: ['e□ 10□', 'dark'],
  ee: ['EE', 'dark'],
  fact: ['! nCr', 'dark', ['random', 'random']],
  table: ['table', 'dark', ['expreval', 'expr-eval']],
  clear: ['clear', 'dark'],
  // Reihe 4
  pi: ['π e i', 'dark', ['complex', 'complex']],
  sin: ['sin sin⁻¹', 'dark'],
  cos: ['cos cos⁻¹', 'dark'],
  tan: ['tan tan⁻¹', 'dark'],
  div: ['÷', 'dark'],
  // Reihe 5
  pow: ['x□', 'dark', ['nroot', '□√']],
  frac: ['n/d', 'dark', ['recip', '1/□']],
  lparen: ['(', 'dark', ['constants', 'constants']],
  rparen: [')', 'dark', ['op', 'op']],
  mul: ['×', 'dark', ['setop', 'set op']],
  // Reihe 6
  x2: ['x²', 'dark', ['sqrt', '√']],
  '7': ['7', 'digit'],
  '8': ['8', 'digit'],
  '9': ['9', 'digit'],
  // Gerät: [2nd][−] stellt die Anzeige heller, [2nd][+] dunkler.
  sub: ['−', 'dark', ['contrastDown', '◄◐']],
  // Reihe 7
  var: ['x yzt abcd', 'dark', ['clearvar', 'clear var']],
  '4': ['4', 'digit'],
  '5': ['5', 'digit'],
  '6': ['6', 'digit'],
  add: ['+', 'dark', ['contrastUp', '◐►']],
  // Reihe 8
  sto: ['sto→', 'dark', ['recall', 'recall']],
  '1': ['1', 'digit'],
  '2': ['2', 'digit'],
  '3': ['3', 'digit'],
  toggle: ['◄►≈', 'dark', ['fd', 'f◄►d']],
  // Reihe 9
  on: ['on', 'dark', ['offreset', 'off/reset']],
  '0': ['0', 'digit'],
  dot: ['.', 'digit', ['comma', ',']],
  neg: ['(−)', 'digit', ['ans', 'answer']],
  enter: ['enter', 'dark'],
};

/** Anzahl Spalten und Reihen des Tastenfelds (SPEC 3.1). */
export const KEYPAD_COLUMNS = 5;
export const KEYPAD_ROWS = 9;

/** Alle Tasten in der Reihenfolge des Tastenfelds (zeilenweise, links nach rechts). */
export const KEYS: readonly KeyDef[] = PRIMARY_KEY_IDS.map((id, index): KeyDef => {
  const [label, group, second] = KEY_SPECS[id];
  const base = {
    id,
    label,
    row: Math.floor(index / KEYPAD_COLUMNS) + 1,
    col: (index % KEYPAD_COLUMNS) + 1,
    group,
  };
  return second ? { ...base, second: { id: second[0], label: second[1] } } : base;
});

const KEY_BY_ID = Object.fromEntries(KEYS.map((key) => [key.id, key])) as Readonly<
  Record<PrimaryKeyId, KeyDef>
>;

const PRIMARY_BY_SECOND = Object.fromEntries(
  KEYS.flatMap((key) => (key.second ? [[key.second.id, key.id] as const] : [])),
) as Readonly<Record<SecondKeyId, PrimaryKeyId>>;

export function isPrimaryKeyId(value: string): value is PrimaryKeyId {
  return Object.hasOwn(KEY_BY_ID, value);
}

export function isSecondKeyId(value: string): value is SecondKeyId {
  return Object.hasOwn(PRIMARY_BY_SECOND, value);
}

export function getKey(id: PrimaryKeyId): KeyDef {
  return KEY_BY_ID[id];
}

/** Zweitfunktion einer Taste oder `undefined`, wenn die Taste keine hat (SPEC 3.2). */
export function secondFunctionOf(id: PrimaryKeyId): SecondKeyId | undefined {
  return KEY_BY_ID[id].second?.id;
}

/** Physische Taste, auf der eine Zweitfunktion liegt. */
export function primaryKeyOf(id: SecondKeyId): PrimaryKeyId {
  return PRIMARY_BY_SECOND[id];
}

/** Die vier Pfeiltasten bilden ein gemeinsames Steuerkreuz (Reihen 1–2, Spalten 4–5). */
export const ARROW_KEY_IDS = ['left', 'up', 'down', 'right'] as const satisfies readonly PrimaryKeyId[];
export type ArrowKeyId = (typeof ARROW_KEY_IDS)[number];

export function isArrowKey(id: PrimaryKeyId): id is ArrowKeyId {
  return (ARROW_KEY_IDS as readonly string[]).includes(id);
}

/**
 * Funktionen, die über Multi-Tap-Tasten erreicht werden (SPEC 3.4).
 * Die IDs bezeichnen das eingefügte Element, nicht die physische Taste.
 */
export type MultiTapFunctionId =
  | 'x' | 'y' | 'z' | 't' | 'a' | 'b' | 'c' | 'd'
  | 'sin' | 'asin' | 'sinh' | 'asinh'
  | 'cos' | 'acos' | 'cosh' | 'acosh'
  | 'tan' | 'atan' | 'tanh' | 'atanh'
  | 'ln' | 'log' | 'logBase'
  | 'exp' | 'pow10'
  | 'factorial' | 'nCr'
  | 'pi' | 'e' | 'i';

/**
 * Zyklen der Multi-Tap-Tasten (SPEC 3.4).
 *
 * Gesichert (Handbuch): Variablen x…d; sin → sin⁻¹ → sinh → sinh⁻¹ (Beispiele
 * „ZZ1)“ = tan⁻¹(1), „XXX5)“ = sinh(5), „XXXX“ = sinh⁻¹); ln → log → logBASE
 * („D“, „DD“, „DDD“); e□ → 10□ („C“, „CC“); ! → nCr („52 p p 5“); π → e → i
 * („5−6ggg“ = 5−6i).
 * Gerät (Sitzung C): Nach dem letzten Eintrag folgt wieder der erste ([ln log] 4× → ln().
 */
export const MULTI_TAP_CYCLES = {
  var: ['x', 'y', 'z', 't', 'a', 'b', 'c', 'd'],
  sin: ['sin', 'asin', 'sinh', 'asinh'],
  cos: ['cos', 'acos', 'cosh', 'acosh'],
  tan: ['tan', 'atan', 'tanh', 'atanh'],
  lnlog: ['ln', 'log', 'logBase'],
  epow: ['exp', 'pow10'],
  fact: ['factorial', 'nCr'],
  pi: ['pi', 'e', 'i'],
} as const satisfies Partial<Record<PrimaryKeyId, readonly MultiTapFunctionId[]>>;

export type MultiTapKeyId = keyof typeof MULTI_TAP_CYCLES;

export function isMultiTapKey(id: PrimaryKeyId): id is MultiTapKeyId {
  return Object.hasOwn(MULTI_TAP_CYCLES, id);
}

/** Text für Tastenprotokoll und Arbeitsblätter, z. B. `[2nd][√]` oder `[sin]`. */
export function keyCaption(id: KeyId): string {
  if (isSecondKeyId(id)) {
    const primary = getKey(primaryKeyOf(id));
    return `[2nd][${primary.second?.label ?? id}]`;
  }
  return `[${getKey(id).label}]`;
}
