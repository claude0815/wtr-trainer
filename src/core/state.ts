import { editWindow } from './editview';
import {
  deleteAtCaret,
  insertItems,
  insertTemplate,
  moveLeft,
  moveRight,
  moveToEnd,
  moveToStart,
  moveVertical,
  type Edit,
} from './editor';
import { evaluateRow, type EvalContext } from './evaluate';
import { deserialize, exact, forAns, integer, serialize, type Value } from './exact';
import {
  ROOT_CARET,
  SLOTS,
  emptyTemplate,
  isTemplate,
  rowAt,
  replaceRow,
  rowSize,
  rowText,
  slotOf,
  type Caret,
  type Item,
  type Row,
  type TemplateKind,
} from './expr';
import { RANDOM_MODULUS, RANDOM_ZERO_SEED, type RandomSource } from './functions';
import {
  MULTI_TAP_CYCLES,
  isMultiTapKey,
  secondFunctionOf,
  type KeyId,
  type MultiTapFunctionId,
  type MultiTapKeyId,
  type PrimaryKeyId,
} from './keys';
import { MENUS, menuTab, type MenuId, type MenuInsert } from './menus';
import { DEFAULT_MODES, MODE_ROWS, selectedOptionIndex, type Modes } from './modes';
import { CalcError, type StoredNumber } from './numbers';
import { defaultForm, displayRow, toggledForm, type OutputForm } from './result';
import {
  VARIABLE_NAMES,
  type BinaryOperator,
  type Digit,
  type Token,
  type VariableName,
} from './tokens';
import { CURSOR_WIDTH, findCaret, layoutRow } from '../formulapr/layout';
import {
  initialToolState,
  openDataEditor,
  openExprEval,
  reduceData,
  reduceExprEval,
  reduceForm,
  reduceFormResult,
  reduceFunctionEditor,
  reduceStatResults,
  reduceTable,
  runCommand,
  type ToolState,
} from './tools';

/**
 * Zustandsautomat des Rechners (SPEC C-01): `next = reduce(state, keyId)`.
 * Keine Abhängigkeit von DOM, Zeit oder Zufall.
 *
 * Phase 1: Rechnen, Verlauf, Variablen, Modi, Fehler, off/reset, Kontrast.
 * Phase 2: FORMULAPR-Vorlagen (Bruch, Potenz, Wurzeln, Kehrwert), exakte
 * Ergebnisse, ◄►≈ und f◄►d, CLASSIC-Eingabe.
 */

// Gerät (Sitzung E): 102 Ziffern passen in die Eingabezeile.
// UNVERIFIED: OQ-15 – Grenze bei Funktionen und Vorlagen (gezählt wird je Zeichen der Anzeige).
export const MAX_INPUT_CELLS = 102;
/**
 * Gerät (Sitzung E): Der Verlauf ist durch Speicher begrenzt, nicht durch eine
 * feste Anzahl – mit `ans+1` blieben 36 Einträge erreichbar, mit
 * `ans+1−1+1−1+1−1+1` nur 24.
 * UNVERIFIED: OQ-15 – Modell: Jeder Eintrag kostet einen Grundbetrag plus ein
 * Element je Taste der Eingabe und je Zeichen des Ergebnisses. Grundbetrag und
 * Speicher sind so gewählt, dass beide Messungen genau herauskommen.
 */
export const HISTORY_MEMORY = 900;
export const HISTORY_ENTRY_COST = 20;
// Festlegung der Lehrkraft: 8 Kontraststufen.
export const CONTRAST_LEVELS = 8;
// UNVERIFIED: OQ-12 – Startwert der Kontraststufe.
export const DEFAULT_CONTRAST = 4;

/** Zeilen eines Menüs unter der Titelzeile (4 Zeilen Anzeige). */
export const MENU_VISIBLE_ITEMS = 3;

export type ScreenId =
  | 'home'
  | 'mode'
  | 'recall'
  | 'clearvar'
  | 'error'
  | 'memoryCleared'
  /** Menü mit Registern (MATH/NUM, RANDOM, Complex, Konstanten). */
  | 'menu'
  /** Editor der gespeicherten Operation ([2nd][set op]). */
  | 'setop'
  /** Meldung, die mit einer beliebigen Taste schließt („Operation set!“). */
  | 'message'
  /** Phase 4: Dateneditor, Eingabemaske, Ergebnisseite, Statistik-Ergebnisse, Funktionseditor, Tabelle, expr-eval. */
  | 'data'
  | 'form'
  | 'formResult'
  | 'statResults'
  | 'funcEdit'
  | 'table'
  | 'expr';

/** Handbuch, Gerät (Sitzung C): Meldung bei [2nd][op] ohne gespeicherte Operation. */
export const ERR_OPERATION_UNDEFINED = '[2nd][set op]: Operation is not defined.';

/** Handbuch-Abbildung nach dem Speichern einer Operation. */
export const OPERATION_SET_LINES = ['Operation set!', '', '[2nd][op] pastes', 'to Home Screen.'] as const;

export interface HistoryEntry {
  /** Eingabe, wie sie im Verlauf steht. */
  readonly input: Row;
  /** Eingabe zum Wiederholen mit [enter] (bei Umschalt-Einträgen `null`). */
  readonly source: Row | null;
  readonly value: StoredNumber;
  readonly form: OutputForm;
  /** Ergebnis, wie es bei der Berechnung angezeigt wurde. */
  readonly output: Row;
  /** Textform des Ergebnisses (Tests, Screenreader). */
  readonly outputText: string;
  /** Iterationszähler einer gespeicherten Operation (Handbuch-Abbildung „n=1“). */
  readonly counter?: number;
}

export interface MenuState {
  readonly id: MenuId;
  readonly tab: number;
  /** Bildschirm, in dessen Eingabe die Auswahl eingefügt wird. */
  readonly returnTo: ScreenId;
}

/** Eingabezeile des Hauptbildschirms, solange der op-Editor offen ist. */
export interface EditStash {
  readonly input: Row;
  readonly caret: Caret;
  readonly scroll: number;
  readonly insertMode: boolean;
}

export interface HistorySelection {
  readonly entry: number;
  readonly part: 'input' | 'output';
}

export interface MultiTapState {
  readonly key: MultiTapKeyId;
  readonly index: number;
  /** Lage des eingefügten Elements. */
  readonly at: Caret;
}

export interface CalcState extends ToolState {
  readonly power: 'on' | 'off';
  readonly screen: ScreenId;
  readonly second: boolean;
  readonly modes: Modes;
  /** Eingabezeile als Baum (Tokens und FORMULAPR-Vorlagen). */
  readonly input: Row;
  readonly caret: Caret;
  /** Erste sichtbare Pixelspalte der Eingabezeile (horizontales Blättern, C-21). */
  readonly scroll: number;
  readonly insertMode: boolean;
  readonly history: readonly HistoryEntry[];
  /** Ab diesem Verlaufseintrag wird angezeigt ([clear] bei leerer Zeile). */
  readonly visibleFrom: number;
  readonly selection: HistorySelection | null;
  /** Gerät (Sitzung E): Direkt nach [enter] leuchten ▲ und ▼, bis die nächste Taste kommt. */
  readonly freshResult: boolean;
  readonly ans: StoredNumber;
  readonly vars: Readonly<Record<VariableName, StoredNumber>>;
  readonly multiTap: MultiTapState | null;
  readonly modeCursor: { readonly row: number; readonly col: number };
  readonly menuCursor: number;
  readonly menuScroll: number;
  readonly error: { readonly message: string; readonly position: number } | null;
  readonly contrast: number;
  /** Nach [2nd][off/reset]: beim nächsten Einschalten Meldung anzeigen. */
  readonly resetPending: boolean;
  readonly menu: MenuState | null;
  /** Gespeicherte Operation (C-90), z. B. „*2+3“. */
  readonly operation: Row | null;
  readonly stash: EditStash | null;
  /** Zeilen der Meldung auf dem Bildschirm `message`. */
  readonly message: readonly string[] | null;
  /** Zustand des Zufallsgenerators (C-72). */
  readonly randomSeed: number;
}

const ZERO = serialize(integer(0));
const ZERO_VARS = Object.fromEntries(VARIABLE_NAMES.map((name) => [name, ZERO])) as Record<VariableName, StoredNumber>;

export function createInitialState(): CalcState {
  return {
    power: 'on',
    screen: 'home',
    second: false,
    modes: DEFAULT_MODES,
    input: [],
    caret: ROOT_CARET,
    scroll: 0,
    insertMode: false,
    history: [],
    visibleFrom: 0,
    selection: null,
    freshResult: false,
    ans: ZERO,
    vars: ZERO_VARS,
    multiTap: null,
    modeCursor: { row: 0, col: 0 },
    menuCursor: 0,
    menuScroll: 0,
    error: null,
    contrast: DEFAULT_CONTRAST,
    resetPending: false,
    menu: null,
    operation: null,
    stash: null,
    message: null,
    // Fester Startwert für Tests; die Oberfläche ersetzt ihn (withRandomSeed).
    randomSeed: RANDOM_ZERO_SEED,
    ...initialToolState(),
  };
}

/**
 * Aktionen nach Auflösung von `[2nd]`; `none` = Taste ohne Wirkung.
 * `dataTop`/`dataBottom`: [2nd] ▲ / [2nd] ▼ im Dateneditor (Handbuch: Anfang/Ende der Liste).
 */
export type Action = KeyId | 'cursorStart' | 'cursorEnd' | 'dataTop' | 'dataBottom' | 'none';

const DIGIT_KEYS: ReadonlySet<string> = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
const OPERATOR_KEYS: Readonly<Partial<Record<PrimaryKeyId, BinaryOperator>>> = {
  add: '+',
  sub: '-',
  mul: '*',
  div: '/',
};

export function reduce(state: CalcState, key: PrimaryKeyId): CalcState {
  if (state.power === 'off') {
    return key === 'on' ? powerOn(state) : state;
  }
  if (key === '2nd') {
    return { ...state, second: !state.second };
  }

  const action =
    state.second && state.screen === 'data' && (key === 'up' || key === 'down')
      ? key === 'up'
        ? 'dataTop'
        : 'dataBottom'
      : resolveAction(state.second, key);
  let next: CalcState = state.second ? { ...state, second: false } : state;
  if (next.freshResult) {
    next = { ...next, freshResult: false };
  }

  // T-10/T-12: Jede andere Taste beendet den Multi-Tap-Zyklus.
  if (next.multiTap && !(next.multiTap.key === key && action === key)) {
    next = { ...next, multiTap: null };
    if (action === 'right') {
      // Gerät (Sitzung E): ► beendet nur den Zyklus, ohne den Cursor zu bewegen ([sin] ► [sin] → sin(sin().
      return next;
    }
  }

  switch (action) {
    case 'none':
      return next;
    case 'offreset':
      return reset(next);
    case 'on':
      return next;
    case 'contrastDown':
      return { ...next, contrast: Math.max(0, next.contrast - 1) };
    case 'contrastUp':
      return { ...next, contrast: Math.min(CONTRAST_LEVELS - 1, next.contrast + 1) };
    default:
      break;
  }

  switch (next.screen) {
    case 'memoryCleared':
      // UNVERIFIED: OQ-08 – jede Taste schließt die Meldung, ohne weitere Wirkung.
      return { ...next, screen: 'home' };
    case 'error':
      return reduceError(next, action);
    case 'mode':
      return reduceMode(next, action);
    case 'recall':
    case 'clearvar':
      return reduceMenu(next, action);
    case 'menu':
      return reduceTabbedMenu(next, action);
    case 'message':
      // Handbuch: weiter mit einer beliebigen Taste. Gerät (Sitzung C) und Handbuch-Beispiele
      // („enter“, dann „4 [2nd][op]“ → 4*2+3): Die Taste wirkt danach auf dem Hauptbildschirm.
      return normalizeScroll(reduceHome({ ...restoreStash(next), screen: 'home', message: null }, action, key));
    case 'setop':
      return normalizeScroll(reduceSetOp(next, action, key));
    case 'home':
      return normalizeScroll(reduceHome(next, action, key));
    case 'data':
      return normalizeScroll(reduceData(next, action, key));
    case 'form':
      return normalizeScroll(reduceForm(next, action, key));
    case 'formResult':
      return reduceFormResult(next, action);
    case 'statResults':
      return reduceStatResults(next, action);
    case 'funcEdit':
      return normalizeScroll(reduceFunctionEditor(next, action, key));
    case 'table':
      return normalizeScroll(reduceTable(next, action, key));
    case 'expr':
      return normalizeScroll(reduceExprEval(next, action, key));
  }
}

function resolveAction(second: boolean, key: PrimaryKeyId): Action {
  if (!second) {
    return key;
  }
  // C-25: [2nd] ◄ / [2nd] ► springen an Anfang bzw. Ende der Eingabe.
  if (key === 'left') {
    return 'cursorStart';
  }
  if (key === 'right') {
    return 'cursorEnd';
  }
  // UNVERIFIED: OQ-16 – [2nd] ▲ / [2nd] ▼ wirken wie ▲ / ▼ (Handbuch nennt [2nd] ▲ nur im Nenner).
  if (key === 'up' || key === 'down') {
    return key;
  }
  // Gerät (Sitzung E): [2nd][enter] rechnet wie [enter].
  if (key === 'enter') {
    return key;
  }
  // Gerät ([2nd][7], [2nd][sin]): Eine Taste ohne Zweitfunktion bewirkt nichts, 2ND erlischt.
  return secondFunctionOf(key) ?? 'none';
}

function powerOn(state: CalcState): CalcState {
  return {
    ...state,
    power: 'on',
    screen: state.resetPending ? 'memoryCleared' : state.screen,
    resetPending: false,
  };
}

/**
 * C-142 APD: Nach etwa 3 Minuten ohne Tastendruck schaltet das Gerät ab; alles
 * bleibt erhalten, [on] setzt fort. Die Oberfläche misst die Zeit.
 */
export const APD_TIMEOUT_MS = 3 * 60 * 1000;

export function autoPowerOff(state: CalcState): CalcState {
  return state.power === 'off' ? state : { ...state, power: 'off', second: false, multiTap: null };
}

/** C-141: [2nd][off/reset] schaltet aus und setzt zurück. */
function reset(state: CalcState): CalcState {
  return {
    ...createInitialState(),
    // UNVERIFIED: OQ-12 – Kontrast bleibt beim Zurücksetzen erhalten.
    contrast: state.contrast,
    power: 'off',
    resetPending: true,
  };
}

// ---------------------------------------------------------------------------
// Hauptbildschirm
// ---------------------------------------------------------------------------

const classic = (state: CalcState): boolean => state.modes.display === 'CLASSIC';

export function editOf(state: CalcState): Edit {
  return { input: state.input, caret: state.caret, insertMode: state.insertMode };
}

export function applyEdit(state: CalcState, edit: Edit | null): CalcState {
  if (!edit) {
    return state;
  }
  return { ...state, input: edit.input, caret: edit.caret, insertMode: edit.insertMode };
}

/**
 * Tasten, die die Eingabezeile bearbeiten (Hauptbildschirm und op-Editor).
 * `null`: Taste gehört nicht dazu.
 */
export function reduceEditing(state: CalcState, action: Action, key: PrimaryKeyId): CalcState | null {
  if (DIGIT_KEYS.has(action)) {
    return insert(endSelection(state), [{ kind: 'digit', digit: action as Digit }]);
  }
  const operator = OPERATOR_KEYS[action as PrimaryKeyId];
  if (operator) {
    return insertWithAutoAns(endSelection(state), { kind: 'op', op: operator });
  }
  if (action === key && isMultiTapKey(key)) {
    return multiTap(endSelection(state), key);
  }

  const current = endSelection(state);
  switch (action) {
    case 'dot':
      return insert(current, [{ kind: 'dot' }]);
    case 'ee':
      return insert(current, [{ kind: 'ee' }]);
    case 'neg':
      return insert(current, [{ kind: 'neg' }]);
    case 'lparen':
      return insert(current, [{ kind: 'lparen' }]);
    case 'rparen':
      return insert(current, [{ kind: 'rparen' }]);
    case 'comma':
      return insert(current, [{ kind: 'comma' }]);
    case 'ans':
      return insert(current, [{ kind: 'ans' }]);
    case 'sto':
      // Handbuch-Abbildung „ans→y“: auch sto→ am Anfang der Eingabe setzt ans davor.
      return insertWithAutoAns(current, { kind: 'store' });
    case 'x2':
      // Gerät: x² am Zeilenanfang setzt ans davor (5 [enter] [x²] [enter] → 25).
      return insertWithAutoAns(current, { kind: 'square' });
    case 'frac':
      return classic(current)
        ? insertWithAutoAns(current, { kind: 'fracbar' })
        : applyEdit(current, insertTemplate(editOf(current), 'frac', { pullPrevious: true }, MAX_INPUT_CELLS));
    case 'recip':
      return insertReciprocal(current);
    case 'pow':
      return insertPower(current);
    case 'sqrt':
      return classic(current)
        ? insert(current, [{ kind: 'sqrtfn' }])
        : applyEdit(current, insertTemplate(editOf(current), 'sqrt', {}, MAX_INPUT_CELLS));
    case 'nroot':
      // Handbuch: 6 [2nd][ⁿ√] 64 → ⁶√64 (vorher eingegebene Zahl wird Wurzelexponent).
      return classic(current)
        ? insertWithAutoAns(current, { kind: 'rootfn' })
        : applyEdit(current, insertTemplate(editOf(current), 'root', { pullPrevious: true }, MAX_INPUT_CELLS));
    case 'fd':
      // Handbuch-Abbildung „ans▸f◂▸d“.
      return insertWithAutoAns(current, { kind: 'fd' });
    case 'math':
    case 'random':
    case 'complex':
    case 'constants':
      return openMenu(current, action);
    case 'delete':
      return applyEdit(current, deleteAtCaret(editOf(current)));
    case 'insert':
      return { ...current, insertMode: !state.insertMode };
    // Gerät (123 ◄ ◄ [2nd][insert] 9 ► 8 → 1928): Eine Cursorbewegung beendet den Einfügemodus.
    // UNVERIFIED: OQ-19 – gilt auch für [2nd] ◄ / [2nd] ►.
    case 'left':
      return state.selection ? state : applyEdit(state, moveLeft(editOf(state)));
    case 'right':
      return state.selection ? state : applyEdit(state, moveRight(editOf(state)));
    case 'cursorStart':
      return applyEdit(current, moveToStart(editOf(current)));
    case 'cursorEnd':
      return applyEdit(current, moveToEnd(editOf(current)));
    default:
      return null;
  }
}

function reduceHome(state: CalcState, action: Action, key: PrimaryKeyId): CalcState {
  const edited = reduceEditing(state, action, key);
  if (edited) {
    return edited;
  }
  const current = endSelection(state);
  switch (action) {
    case 'toggle':
      return toggleResult(current);
    case 'enter':
      return state.selection ? pasteSelection(state, state.selection) : evaluateLine(state);
    case 'clear':
      return clearLine(state);
    case 'up':
    case 'down': {
      const moved = state.selection ? null : moveVertical(editOf(state), action);
      if (moved) {
        return applyEdit(state, moved);
      }
      return action === 'up' ? historyUp(state) : historyDown(state);
    }
    case 'mode':
      return { ...current, screen: 'mode', modeCursor: { row: 0, col: selectedOptionIndex(0, state.modes) } };
    case 'recall':
      return { ...current, screen: 'recall', menuCursor: 0, menuScroll: 0 };
    case 'clearvar':
      return { ...current, screen: 'clearvar', menuCursor: 0, menuScroll: 0 };
    case 'setop':
      return openSetOp(current);
    case 'op':
      return applyOperation(current);
    case 'data':
      return openDataEditor(current);
    case 'statdistr':
      return openMenu(current, 'stat');
    case 'table':
      return openMenu(current, 'functable');
    case 'expreval':
      return openExprEval(state);
    case 'quit':
      return current;
    default:
      // Funktionen späterer Phasen (Daten, Tabelle, Statistik, Ausdrücke).
      return state;
  }
}

function endSelection(state: CalcState): CalcState {
  return state.selection ? { ...state, selection: null } : state;
}

export function insert(state: CalcState, items: readonly Item[]): CalcState {
  return applyEdit(state, insertItems(editOf(state), items, MAX_INPUT_CELLS));
}

/**
 * C-26: Beginnt eine Eingabe mit einem Operator, wird ans vorangestellt –
 * nicht im op-Editor (Handbuch-Abbildung „op=*2+3“).
 */
function autoAns(state: CalcState): boolean {
  return state.input.length === 0 && state.screen !== 'setop';
}

function insertWithAutoAns(state: CalcState, token: Token): CalcState {
  if (autoAns(state)) {
    return insert(state, [{ kind: 'ans' }, token]);
  }
  return insert(state, [token]);
}

function insertPower(state: CalcState): CalcState {
  if (classic(state)) {
    return insertWithAutoAns(state, { kind: 'caret' });
  }
  // Gerät: x□ am Zeilenanfang setzt ans als Basis davor (ans³); √ dagegen nicht (Sitzung E).
  const base = autoAns(state) ? insert(state, [{ kind: 'ans' }]) : state;
  return applyEdit(base, insertTemplate(editOf(base), 'pow', {}, MAX_INPUT_CELLS));
}

/** SPEC 3.2, Gerät: [2nd][1/□] ergibt eine Bruchvorlage mit Zähler 1, Cursor im Nenner ([2nd][1/□] 2 → 1/2). */
function insertReciprocal(state: CalcState): CalcState {
  if (classic(state)) {
    // UNVERIFIED: OQ-06 – Darstellung im CLASSIC-Modus.
    return insertWithAutoAns(state, { kind: 'recip' });
  }
  // Gerät: 77 [2nd][1/□] → 1/77.
  return applyEdit(
    state,
    insertTemplate(editOf(state), 'frac', { reciprocal: true, pullPrevious: true }, MAX_INPUT_CELLS),
  );
}

/**
 * Handbuch-Abbildung: 3 [enter], [2nd][1/□] [enter] → „1/ans“. Zusammen mit dem
 * Gerät ([2nd][1/□] 2 → 1/2) heißt das: Ein leerer Nenner der Kehrwert-Vorlage
 * wird beim Auswerten mit ans gefüllt. UNVERIFIED: OQ-06.
 */
function fillReciprocal(input: Row): Row {
  const only = input.length === 1 ? input[0] : undefined;
  if (only?.kind === 'frac' && only.reciprocal && only.den.length === 0) {
    return [{ ...only, den: [{ kind: 'ans' }] }];
  }
  return input;
}

// ---------------------------------------------------------------------------
// Tasten mit Mehrfachbelegung (SPEC 3.4, T-10 – T-12)
// ---------------------------------------------------------------------------

/** Element, das ein Eintrag eines Multi-Tap-Zyklus einfügt. */
function multiTapItem(state: CalcState, id: MultiTapFunctionId): Token | TemplateKind {
  switch (id) {
    case 'x':
    case 'y':
    case 'z':
    case 't':
    case 'a':
    case 'b':
    case 'c':
    case 'd':
      return { kind: 'var', name: id };
    case 'logBase':
      // Handbuch: im FORMULAPR-Modus Vorlage, sonst „logBASE(Wert,Basis)“.
      return classic(state) ? { kind: 'fn', fn: 'logBase' } : 'logbase';
    case 'exp':
    case 'pow10':
      return classic(state) ? { kind: 'fn', fn: id } : id;
    case 'factorial':
      return { kind: 'factorial' };
    case 'nCr':
      return { kind: 'ncr' };
    case 'pi':
      return { kind: 'pi' };
    case 'e':
      return { kind: 'euler' };
    case 'i':
      return { kind: 'imag' };
    default:
      return { kind: 'fn', fn: id };
  }
}

/** Operatoren aus Multi-Tap-Zyklen, vor die am Zeilenanfang ans gesetzt wird (C-26). */
const NEEDS_LEFT_OPERAND: ReadonlySet<string> = new Set(['factorial', 'ncr']);

/**
 * Erster Druck fügt den ersten Eintrag ein, jeder weitere ersetzt ihn durch den
 * nächsten (T-10). Handbuch: sin → sin⁻¹ → sinh → sinh⁻¹, ln → log → logBASE,
 * e□ → 10□, ! → nCr, π → e → i, x → y → … → d.
 */
function multiTap(state: CalcState, key: MultiTapKeyId): CalcState {
  const cycle: readonly MultiTapFunctionId[] = MULTI_TAP_CYCLES[key];
  if (state.multiTap?.key === key) {
    // Gerät (Sitzung C): Nach dem letzten Eintrag folgt wieder der erste.
    const index = (state.multiTap.index + 1) % cycle.length;
    const replaced = replaceMultiTap(state, state.multiTap.at, multiTapItem(state, cycle[index] as MultiTapFunctionId));
    return replaced ? { ...replaced, multiTap: { ...state.multiTap, index } } : state;
  }
  const item = multiTapItem(state, cycle[0] as MultiTapFunctionId);
  let at = state.caret;
  let next: CalcState;
  if (typeof item === 'string') {
    next = applyEdit(state, insertTemplate(editOf(state), item, {}, MAX_INPUT_CELLS));
  } else if (NEEDS_LEFT_OPERAND.has(item.kind) && autoAns(state)) {
    next = insert(state, [{ kind: 'ans' }, item]);
    at = { path: at.path, pos: at.pos + 1 };
  } else {
    next = insert(state, [item]);
  }
  if (next === state) {
    return state;
  }
  return { ...next, multiTap: { key, index: 0, at } };
}

/** Ersetzt das Element an `at`; der Cursor steht danach bzw. im ersten Platzhalter. */
function replaceMultiTap(state: CalcState, at: Caret, item: Token | TemplateKind): CalcState | null {
  const row = [...rowAt(state.input, at.path)];
  const replacement: Item = typeof item === 'string' ? emptyTemplate(item) : item;
  row[at.pos] = replacement;
  const input = replaceRow(state.input, at.path, row);
  if (rowSize(input) > MAX_INPUT_CELLS) {
    return null;
  }
  const caret: Caret = isTemplate(replacement)
    ? { path: [...at.path, { index: at.pos, slot: SLOTS[replacement.kind][0] ?? 'arg' }], pos: 0 }
    : { path: at.path, pos: at.pos + 1 };
  return { ...state, input, caret };
}

// ---------------------------------------------------------------------------
// Menüs mit Registern (C-71)
// ---------------------------------------------------------------------------

function openMenu(state: CalcState, id: MenuId): CalcState {
  const returnTo = state.screen === 'menu' ? 'home' : state.screen;
  return { ...state, screen: 'menu', menu: { id, tab: 0, returnTo }, menuCursor: 0, menuScroll: 0 };
}

function closeMenu(state: CalcState): CalcState {
  return { ...state, screen: state.menu?.returnTo ?? 'home', menu: null, menuCursor: 0, menuScroll: 0 };
}

function reduceTabbedMenu(state: CalcState, action: Action): CalcState {
  const menu = state.menu;
  if (!menu) {
    return { ...state, screen: 'home' };
  }
  const tabs = MENUS[menu.id];
  const items = menuTab(menu.id, menu.tab).items;
  switch (action) {
    case 'left':
    case 'right': {
      if (tabs.length < 2) {
        return state;
      }
      const tab = (menu.tab + (action === 'left' ? tabs.length - 1 : 1)) % tabs.length;
      return { ...state, menu: { ...menu, tab }, menuCursor: 0, menuScroll: 0 };
    }
    case 'up':
    case 'down': {
      const count = items.length;
      const cursor = (state.menuCursor + (action === 'up' ? count - 1 : 1)) % count;
      return { ...state, menuCursor: cursor, menuScroll: scrollFor(cursor, state.menuScroll) };
    }
    case 'enter':
      return selectTabbedItem(state, state.menuCursor);
    case 'clear':
    case 'quit':
      return closeMenu(state);
    default:
      if (DIGIT_KEYS.has(action)) {
        const index = Number(action) - 1;
        return index >= 0 && index < items.length ? selectTabbedItem(state, index) : state;
      }
      return state;
  }
}

function selectTabbedItem(state: CalcState, index: number): CalcState {
  const menu = state.menu;
  const item = menu ? menuTab(menu.id, menu.tab).items[index] : undefined;
  const target = closeMenu(state);
  if (item?.command) {
    return normalizeScroll(runCommand(target, item.command));
  }
  return item?.insert ? normalizeScroll(insertMenuItem(target, item.insert)) : target;
}

function insertMenuItem(state: CalcState, choice: MenuInsert): CalcState {
  if (choice.template && !classic(state)) {
    return applyEdit(state, insertTemplate(editOf(state), choice.template, {}, MAX_INPUT_CELLS));
  }
  return insert(state, [choice.token]);
}

// ---------------------------------------------------------------------------
// Gespeicherte Operationen (C-90 – C-92)
// ---------------------------------------------------------------------------

function openSetOp(state: CalcState): CalcState {
  const operation = state.operation ?? [];
  return {
    ...state,
    screen: 'setop',
    stash: { input: state.input, caret: state.caret, scroll: state.scroll, insertMode: state.insertMode },
    input: operation,
    caret: { path: [], pos: operation.length },
    scroll: 0,
    insertMode: false,
  };
}

export function restoreStash(state: CalcState): CalcState {
  const stash = state.stash;
  if (!stash) {
    return state;
  }
  return { ...state, ...stash, stash: null };
}

function reduceSetOp(state: CalcState, action: Action, key: PrimaryKeyId): CalcState {
  const edited = reduceEditing(state, action, key);
  if (edited) {
    return edited;
  }
  switch (action) {
    case 'enter': {
      if (state.input.length === 0) {
        // UNVERIFIED: OQ-49 – leere Operation speichern löscht sie, ohne Meldung.
        return { ...restoreStash(state), screen: 'home', operation: null };
      }
      return { ...state, operation: state.input, screen: 'message', message: OPERATION_SET_LINES };
    }
    case 'clear':
      // Handbuch: Eine gespeicherte Operation wird mit [clear] gelöscht.
      return { ...state, input: [], caret: ROOT_CARET, scroll: 0, insertMode: false };
    case 'up':
    case 'down': {
      const moved = moveVertical(editOf(state), action);
      return moved ? applyEdit(state, moved) : state;
    }
    case 'quit':
      // Gerät (Sitzung C): [2nd][quit] verlässt den Editor ohne zu speichern.
      return { ...restoreStash(state), screen: 'home' };
    default:
      return state;
  }
}

/**
 * [2nd][op] (Handbuch-Abbildungen „4*2+3  n=1 11“, „11*2+3  n=2 25“): wendet die
 * Operation auf die Eingabe an, bei leerer Eingabe auf das letzte Ergebnis; folgt
 * sie direkt auf ein op-Ergebnis, zählt der Iterationszähler weiter.
 */
function applyOperation(state: CalcState): CalcState {
  const operation = state.operation;
  if (!operation) {
    return { ...state, screen: 'error', error: { message: ERR_OPERATION_UNDEFINED, position: 0 } };
  }
  if (state.input.length > 0) {
    const input = [...state.input, ...operation];
    return evaluateInput(state, input, false, { display: input, counter: 1 });
  }
  const last = state.history.at(-1);
  const counter = last?.counter !== undefined ? last.counter + 1 : 1;
  // UNVERIFIED: OQ-49 – ohne Verlauf wird ans (anfangs 0) verwendet.
  const base = last ? last.output : displayRow(deserialize(state.ans), 'decimal', state.modes);
  return evaluateInput(state, [{ kind: 'ans' }, ...operation], false, { display: [...base, ...operation], counter });
}

/** C-30: [clear] löscht die Eingabezeile, bei leerer Zeile den Bildschirm. */
function clearLine(state: CalcState): CalcState {
  if (state.input.length > 0) {
    return { ...state, input: [], caret: ROOT_CARET, scroll: 0, insertMode: false, selection: null };
  }
  // UNVERIFIED: OQ-09 – Bildschirm leer, Verlauf bleibt mit ▲ erreichbar.
  return { ...state, visibleFrom: state.history.length, selection: null, insertMode: false };
}

export function context(state: CalcState): EvalContext & { random: RandomSource } {
  return {
    ans: deserialize(state.ans),
    vars: Object.fromEntries(VARIABLE_NAMES.map((name) => [name, deserialize(state.vars[name])])) as Record<
      VariableName,
      Value
    >,
    angle: state.modes.angle,
    complexMode: state.modes.complex === 'a+bi',
    random: { seed: state.randomSeed },
    // Phase 4: Statistik-Ergebnisse (StatVars) und Funktionen f, g der Tabelle.
    statVars: Object.fromEntries(
      (state.statResult?.values ?? []).map(([name, stored]) => [name, deserialize(stored)]),
    ),
    functions: state.functions,
  };
}

function evaluateLine(state: CalcState): CalcState {
  if (state.input.length === 0) {
    // Handbuch (EE-Beispiel): [enter] bei leerer Eingabezeile wiederholt die letzte Eingabe.
    const last = state.history.at(-1);
    return last?.source ? evaluateInput(state, last.source, false) : state;
  }
  return evaluateInput(state, fillReciprocal(state.input), false);
}

/** Elemente einer Zeile (Vorlage = 1 + Inhalt ihrer Plätze). */
function itemCount(row: Row): number {
  return row.reduce(
    (sum, item) => sum + 1 + (isTemplate(item) ? SLOTS[item.kind].reduce((inner, slot) => inner + itemCount(slotOf(item, slot)), 0) : 0),
    0,
  );
}

/** Speicherbedarf eines Verlaufseintrags (Modell, siehe HISTORY_MEMORY). */
export function historyCost(entry: HistoryEntry): number {
  return HISTORY_ENTRY_COST + itemCount(entry.input) + itemCount(entry.output);
}

/** Wie viele der ältesten Einträge fallen heraus, damit der Speicher reicht? */
function overflowCount(history: readonly HistoryEntry[]): number {
  let used = history.reduce((sum, entry) => sum + historyCost(entry), 0);
  let dropped = 0;
  while (used > HISTORY_MEMORY && dropped < history.length - 1) {
    used -= historyCost(history[dropped] as HistoryEntry);
    dropped++;
  }
  return dropped;
}

function addEntry(state: CalcState, entry: HistoryEntry, value: Value): CalcState {
  const all = [...state.history, entry];
  const dropped = overflowCount(all);
  return {
    ...state,
    history: all.slice(dropped),
    freshResult: true,
    visibleFrom: Math.max(0, state.visibleFrom - dropped),
    ans: serialize(forAns(value)),
    input: [],
    caret: ROOT_CARET,
    scroll: 0,
    insertMode: false,
  };
}

function makeEntry(
  input: Row,
  source: Row | null,
  value: Value,
  form: OutputForm,
  modes: Modes,
  counter?: number,
): HistoryEntry {
  const output = displayRow(value, form, modes);
  const entry: HistoryEntry = { input, source, value: serialize(value), form, output, outputText: rowText(output) };
  return counter === undefined ? entry : { ...entry, counter };
}

/** Anzeige und Zähler einer gespeicherten Operation. */
interface OperationRun {
  readonly display: Row;
  readonly counter: number;
}

/**
 * Wertet eine Eingabe aus. `toggle`: Ergebnis gleich in der anderen
 * Darstellung (◄►≈ bei nicht leerer Eingabezeile, UNVERIFIED: OQ-35).
 */
export function evaluateInput(state: CalcState, input: Row, toggle: boolean, run?: OperationRun): CalcState {
  try {
    const evalContext = context(state);
    const result = evaluateRow(input, evalContext, classic(state) ? 'left' : 'right');
    let value = result.value;
    let form = defaultForm(value);
    if (result.convert || toggle) {
      const switched = toggledForm(value, form);
      if (switched) {
        value = switched.value;
        form = switched.form;
      }
    }
    const shown = run?.display ?? input;
    const entry = makeEntry(shown, shown, value, form, state.modes, run?.counter);
    const next = { ...addEntry(state, entry, value), randomSeed: result.seed ?? evalContext.random.seed };
    return result.store ? { ...next, vars: { ...next.vars, [result.store]: serialize(value) } } : next;
  } catch (error) {
    if (error instanceof CalcError) {
      // Fehler in einer wiederholten Eingabe: Die Eingabe kommt zum Korrigieren in die Zeile.
      return {
        ...state,
        input,
        caret: ROOT_CARET,
        screen: 'error',
        error: { message: error.display, position: error.position },
      };
    }
    throw error;
  }
}

/**
 * [◄►≈] (C-50, Handbuch-Abbildung „2π◂▸ 6.283185307“): schaltet das letzte
 * Ergebnis um und legt dafür einen Verlaufseintrag an.
 */
function toggleResult(state: CalcState): CalcState {
  if (state.input.length > 0) {
    return evaluateInput(state, state.input, true);
  }
  const last = state.history.at(-1);
  // Gerät: Ein zweites [◄►≈] direkt danach bewirkt nichts.
  if (!last?.source) {
    return state;
  }
  const switched = toggledForm(deserialize(last.value), last.form);
  if (!switched) {
    return state;
  }
  const input: Row = [...last.output, { kind: 'togglemark' }];
  return addEntry(state, makeEntry(input, null, switched.value, switched.form, state.modes), switched.value);
}

// ---------------------------------------------------------------------------
// Verlauf (C-23)
// ---------------------------------------------------------------------------

/** Handbuch: ▲ führt vom Eingabefeld in den Verlauf, zuerst zum Ergebnis, dann zur Eingabe. */
function historyUp(state: CalcState): CalcState {
  const last = state.history.length - 1;
  if (last < 0) {
    return state;
  }
  let selection: HistorySelection;
  if (!state.selection) {
    selection = { entry: last, part: 'output' };
  } else if (state.selection.part === 'output') {
    selection = { entry: state.selection.entry, part: 'input' };
  } else if (state.selection.entry > 0) {
    selection = { entry: state.selection.entry - 1, part: 'output' };
  } else {
    return state;
  }
  return { ...state, selection, visibleFrom: Math.min(state.visibleFrom, selection.entry) };
}

function historyDown(state: CalcState): CalcState {
  const current = state.selection;
  if (!current) {
    return state;
  }
  if (current.part === 'input') {
    return { ...state, selection: { entry: current.entry, part: 'output' } };
  }
  if (current.entry < state.history.length - 1) {
    return { ...state, selection: { entry: current.entry + 1, part: 'input' } };
  }
  return { ...state, selection: null };
}

/** Handbuch: [enter] auf einer Ein- oder Ausgabe fügt sie an der Cursorposition ein. */
function pasteSelection(state: CalcState, selection: HistorySelection): CalcState {
  const entry = state.history[selection.entry];
  if (!entry) {
    return endSelection(state);
  }
  // Gerät: Ein Ergebnis wird so eingefügt, wie es angezeigt wird (2÷3 → 0.666666667).
  const items = selection.part === 'input' ? (entry.source ?? entry.output) : entry.output;
  return pasteItems(endSelection(state), items);
}

/**
 * Einfügen eines ganzen Ausdrucks. Gerät (Sitzung E): Es wird nur eingefügt,
 * was noch in die Zeile passt (höchstens 102 Ziffern), ohne Meldung.
 * UNVERIFIED: OQ-15 – wann „Expression is too long“ erscheint.
 */
function pasteItems(state: CalcState, items: Row): CalcState {
  for (let count = items.length; count > 0; count--) {
    const edit = insertItems(editOf(state), items.slice(0, count), MAX_INPUT_CELLS);
    if (edit) {
      return applyEdit(state, edit);
    }
  }
  return state;
}

/** Pixelbreite der Eingabezeile und Lage des Cursors (für horizontales Blättern). */
export function editMetrics(input: Row, caret: Caret): { total: number; left: number; right: number } {
  const box = layoutRow(input, 'large', [], caret);
  const slot = findCaret(box, caret.path, caret.pos);
  const left = slot?.x ?? box.width;
  return { total: box.width + 6, left, right: left + CURSOR_WIDTH[slot?.size ?? 'large'] + 1 };
}

/** Hält den Cursor in der sichtbaren Eingabezeile (C-21). */
export function normalizeScroll(state: CalcState): CalcState {
  const metrics = editMetrics(state.input, state.caret);
  const { scroll } = editWindow(metrics.total, metrics.left, metrics.right, state.scroll);
  return scroll === state.scroll ? state : { ...state, scroll };
}

// ---------------------------------------------------------------------------
// Fehlerbildschirm (C-130)
// ---------------------------------------------------------------------------

function reduceError(state: CalcState, action: Action): CalcState {
  if (action === 'clear') {
    // Handbuch: Cursor an oder in der Nähe der Fehlerstelle. Gerät (Sitzung E):
    // Syntax `1+×2` → auf dem ×; Rechenfehler an der Stelle, die die Rechnung
    // auslöst (Parser.trigger). Fehler in Werkzeugen kehren zu deren Bildschirm zurück.
    const position = Math.min(state.error?.position ?? 0, state.input.length);
    return normalizeScroll({
      ...state,
      screen: state.errorReturn ?? 'home',
      errorReturn: null,
      error: null,
      caret: { path: [], pos: position },
      selection: null,
    });
  }
  if (action === 'quit') {
    if (state.errorReturn) {
      // Aus einem Werkzeug: zurück zum Hauptbildschirm mit dessen Eingabezeile.
      return normalizeScroll({
        ...restoreStash(state),
        screen: 'home',
        error: null,
        errorReturn: null,
        form: null,
        formResult: null,
        funcEdit: null,
        exprEval: null,
        formulaEdit: null,
        tableView: null,
      });
    }
    // Gerät: Die Eingabezeile ist danach leer.
    return { ...state, screen: 'home', error: null, input: [], caret: ROOT_CARET, scroll: 0, selection: null };
  }
  // UNVERIFIED: OQ-22 – alle anderen Tasten bleiben ohne Wirkung.
  return state;
}

// ---------------------------------------------------------------------------
// Mode-Bildschirm (C-10)
// ---------------------------------------------------------------------------

function reduceMode(state: CalcState, action: Action): CalcState {
  const { row, col } = state.modeCursor;
  const options = MODE_ROWS[row] ?? [];
  switch (action) {
    case 'left':
      return { ...state, modeCursor: { row, col: Math.max(0, col - 1) } };
    case 'right':
      return { ...state, modeCursor: { row, col: Math.min(options.length - 1, col + 1) } };
    case 'up':
    case 'down': {
      // UNVERIFIED: OQ-25 – kein Umlauf; Cursor springt auf die gewählte Option der Zeile.
      const nextRow = Math.min(MODE_ROWS.length - 1, Math.max(0, row + (action === 'up' ? -1 : 1)));
      return { ...state, modeCursor: { row: nextRow, col: selectedOptionIndex(nextRow, state.modes) } };
    }
    case 'enter': {
      const option = options[col];
      return option ? { ...state, modes: option.apply(state.modes) } : state;
    }
    case 'clear':
    case 'quit':
      return { ...state, screen: 'home' };
    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Menüs RECALL VAR und CLEAR VAR (C-81, C-33)
// ---------------------------------------------------------------------------

export function menuItemCount(screen: ScreenId): number {
  return screen === 'recall' ? VARIABLE_NAMES.length : screen === 'clearvar' ? 2 : 0;
}

function reduceMenu(state: CalcState, action: Action): CalcState {
  const count = menuItemCount(state.screen);
  switch (action) {
    case 'up':
    case 'down': {
      // Gerät (RECALL VAR): Menüs laufen am Ende um.
      const cursor = (state.menuCursor + (action === 'up' ? count - 1 : 1)) % count;
      return { ...state, menuCursor: cursor, menuScroll: scrollFor(cursor, state.menuScroll) };
    }
    case 'enter':
      return selectMenuItem(state, state.menuCursor);
    case 'clear':
    case 'quit':
      return { ...state, screen: 'home' };
    default:
      if (DIGIT_KEYS.has(action)) {
        const index = Number(action) - 1;
        return index >= 0 && index < count ? selectMenuItem(state, index) : state;
      }
      return state;
  }
}

export function scrollFor(cursor: number, scroll: number): number {
  if (cursor < scroll) {
    return cursor;
  }
  if (cursor >= scroll + MENU_VISIBLE_ITEMS) {
    return cursor - MENU_VISIBLE_ITEMS + 1;
  }
  return scroll;
}

function selectMenuItem(state: CalcState, index: number): CalcState {
  const home: CalcState = { ...state, screen: 'home', menuCursor: 0, menuScroll: 0 };
  if (state.screen === 'clearvar') {
    // Handbuch: 1:Yes setzt x, y, z, t, a, b, c und d auf 0.
    return index === 0 ? { ...home, vars: ZERO_VARS } : home;
  }
  const name = VARIABLE_NAMES[index];
  if (!name) {
    return home;
  }
  // Handbuch-Abbildung „150*196000“: der Wert wird als normale Zahl eingefügt, auch in ENG.
  // UNVERIFIED: OQ-21 – mit 10 Ziffern wie im Verlauf (dort am Gerät bestätigt)?
  const modes: Modes = { ...state.modes, notation: 'NORMAL', decimals: 'FLOAT', display: 'CLASSIC' };
  return normalizeScroll(pasteItems(home, displayRow(deserialize(state.vars[name]), 'decimal', modes)));
}

/**
 * Startwert des Zufallsgenerators von außen setzen. Gerät (Sitzung C): Nach dem
 * Zurücksetzen liefert rand jedes Mal eine andere Zahl. Der Core bleibt ohne
 * Zufall (C-01); die Oberfläche setzt beim Start und nach jedem Reset einen Startwert.
 */
export function withRandomSeed(state: CalcState, seed: number): CalcState {
  const value = Math.floor(Math.abs(seed)) % RANDOM_MODULUS;
  return { ...state, randomSeed: value === 0 ? RANDOM_ZERO_SEED : value };
}

/** Für Tests: ganze Zahl als gespeicherter Wert. */
export function storedInteger(n: number): StoredNumber {
  return serialize(exact(BigInt(n)));
}
