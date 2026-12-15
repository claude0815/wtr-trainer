import { realOf } from './complex';
import {
  binomialAll,
  binomialBounds,
  binomialCdf,
  binomialPdf,
  normalCdf,
  poissonCdf,
  poissonPdf,
} from './distributions';
import { ERR_NO_STAT, evaluateRow } from './evaluate';
import { approx, deserialize, integer, serialize, toNum, type Real, type Value } from './exact';
import { ROOT_CARET, isTemplate, slotOf, SLOTS, type Row } from './expr';
import { formFields, formTitle, modeOf, newForm, type FieldId, type FormId, type FormState } from './forms';
import {
  EMPTY_LISTS,
  ERR_LIST_DIMENSION,
  MAX_LIST_LENGTH,
  NO_FORMULAS,
  checkFormula,
  recalculate,
  sequence,
  sortList,
  sumList,
  type ListName,
} from './lists';
import type { ToolCommand } from './menus';
import { CalcError, ERR_SYNTAX, type StoredNumber } from './numbers';
import { defaultForm, displayRow, toggledForm } from './result';
import {
  applyEdit,
  context,
  editOf,
  evaluateInput,
  insert,
  normalizeScroll,
  reduceEditing,
  restoreStash,
  scrollFor,
  type Action,
  type CalcState,
  type ScreenId,
} from './state';
import { oneVar, twoVar } from './stats';
import { LIST_NAMES, VARIABLE_NAMES, type StatVarName, type VariableName } from './tokens';
import { moveVertical } from './editor';
import type { PrimaryKeyId } from './keys';

/**
 * Werkzeuge (Phase 4, SPEC 4.11, 4.12): Dateneditor mit Listen und Formeln,
 * Eingabemasken für Statistik, Verteilungen, OPS und Tabelle, Ergebnisseiten,
 * Funktionstabelle und Auswerten von Ausdrücken (expr-eval).
 */

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------

export interface DataCursor {
  /** Spalte 0–2 (L1–L3). */
  readonly col: number;
  /** Zeile; `Länge der Liste` = Zeile „-------“ am Ende. */
  readonly row: number;
  /** Erste sichtbare Zeile. */
  readonly top: number;
}

export interface StoredStat {
  readonly title: string;
  readonly values: readonly (readonly [StatVarName, StoredNumber])[];
}

/** Ergebnisseite „VALUE=…“ bzw. „SUM OF LIST=…“ mit Auswahl STORE. */
export interface FormResult {
  readonly title: string;
  readonly label: string;
  readonly value: StoredNumber;
  /** 0 = No, 1–8 = x … d. */
  readonly store: number;
  /** 0 = Zeile STORE, 1 = Zeile mit den Schaltflächen. */
  readonly row: number;
  readonly action: number;
  readonly actions: readonly string[];
  /** Wohin DONE führt. */
  readonly returnTo: 'home' | 'data';
}

export interface TableView {
  /** Ask-x: eingegebene x-Werte (höchstens drei Zeilen, Handbuch). */
  readonly xs: readonly (StoredNumber | null)[];
  readonly row: number;
  readonly col: number;
  /** Auto: Verschiebung der ersten Zeile in Schritten. */
  readonly offset: number;
}

export interface ExprEval {
  readonly expr: Row;
  /** Abgefragte Variablen in der Reihenfolge des Ausdrucks. */
  readonly vars: readonly VariableName[];
  /** −1 = Eingabe „Expr=“, sonst Index der abgefragten Variablen. */
  readonly index: number;
}

export interface ToolState {
  readonly lists: Readonly<Record<ListName, readonly StoredNumber[]>>;
  readonly formulas: Readonly<Record<ListName, Row | null>>;
  readonly dataCursor: DataCursor;
  /** Bearbeitungszeile zeigt den Zellwert; die erste Eingabe ersetzt ihn. */
  readonly dataFresh: boolean;
  readonly formulaEdit: ListName | null;
  readonly statResult: StoredStat | null;
  readonly form: FormState | null;
  readonly formMemory: Readonly<Partial<Record<FormId, FormState>>>;
  readonly formResult: FormResult | null;
  readonly functions: Readonly<Record<'f' | 'g', Row | null>>;
  readonly funcEdit: 'f' | 'g' | null;
  readonly tableView: TableView | null;
  readonly exprEval: ExprEval | null;
  readonly lastExpr: Row | null;
  /** Bildschirm, zu dem [clear] im Fehlerbildschirm zurückkehrt. */
  readonly errorReturn: ScreenId | null;
}

export function initialToolState(): ToolState {
  return {
    lists: EMPTY_LISTS,
    formulas: NO_FORMULAS,
    dataCursor: { col: 0, row: 0, top: 0 },
    dataFresh: true,
    formulaEdit: null,
    statResult: null,
    form: null,
    formMemory: {},
    formResult: null,
    functions: { f: null, g: null },
    funcEdit: null,
    tableView: null,
    exprEval: null,
    lastExpr: null,
    errorReturn: null,
  };
}

/** Sichtbare Datenzeilen im Dateneditor (Handbuch-Abbildungen: vier). */
export const DATA_ROWS = 4;
/** Zeilen der Funktionstabelle (Handbuch: höchstens drei). */
export const TABLE_ROWS = 3;

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------

/** Wechselt in einen Werkzeug-Bildschirm; die Eingabezeile des Hauptbildschirms wird aufbewahrt. */
function enterTool(state: CalcState, screen: ScreenId, input: Row = []): CalcState {
  const stash = state.stash ?? {
    input: state.input,
    caret: state.caret,
    scroll: state.scroll,
    insertMode: state.insertMode,
  };
  return {
    ...state,
    screen,
    stash,
    selection: null,
    input,
    caret: { path: [], pos: input.length },
    scroll: 0,
    insertMode: false,
  };
}

function leaveToHome(state: CalcState): CalcState {
  return normalizeScroll({
    ...restoreStash(state),
    screen: 'home',
    form: null,
    formResult: null,
    funcEdit: null,
    exprEval: null,
    formulaEdit: null,
  });
}

function fail(state: CalcState, error: unknown, returnTo: ScreenId): CalcState {
  if (error instanceof CalcError) {
    return {
      ...state,
      screen: 'error',
      error: { message: error.display, position: Math.min(error.position, state.input.length) },
      errorReturn: returnTo,
    };
  }
  throw error;
}

function evaluateValue(state: CalcState, row: Row): Value {
  if (row.length === 0) {
    throw new CalcError(ERR_SYNTAX);
  }
  return evaluateRow(row, toolContext(state)).value;
}

/** Auswertungskontext (mit Statistik und Funktionen, siehe `context`). */
export function toolContext(state: CalcState): ReturnType<typeof context> {
  return context(state);
}

function listValues(state: CalcState, name: ListName): Value[] {
  return state.lists[name].map((stored) => deserialize(stored));
}

const listName = (index: number): ListName => LIST_NAMES[index] ?? 'L1';

/** Variablen einer Zeile in der Reihenfolge des ersten Auftretens. */
export function variablesIn(row: Row): VariableName[] {
  const found: VariableName[] = [];
  const visit = (items: Row): void => {
    for (const item of items) {
      if (isTemplate(item)) {
        for (const slot of SLOTS[item.kind]) {
          visit(slotOf(item, slot));
        }
      } else if (item.kind === 'var' && !found.includes(item.name)) {
        found.push(item.name);
      }
    }
  };
  visit(row);
  return found;
}

/** Wert als Eingabezeile (exakt, wie er angezeigt wird). */
function valueRow(state: CalcState, value: Value): Row {
  return displayRow(value, defaultForm(value), state.modes);
}

// ---------------------------------------------------------------------------
// Dateneditor (C-100 – C-102)
// ---------------------------------------------------------------------------

function cellRow(state: CalcState, cursor: DataCursor): Row {
  const stored = state.lists[listName(cursor.col)][cursor.row];
  return stored === undefined ? [] : valueRow(state, deserialize(stored));
}

function withDataCursor(state: CalcState, cursor: DataCursor): CalcState {
  let top = cursor.top;
  if (cursor.row < top) {
    top = cursor.row;
  } else if (cursor.row >= top + DATA_ROWS) {
    top = cursor.row - DATA_ROWS + 1;
  }
  const next = { ...cursor, top };
  const input = cellRow(state, next);
  return { ...state, dataCursor: next, dataFresh: true, input, caret: { path: [], pos: input.length }, scroll: 0 };
}

export function openDataEditor(state: CalcState): CalcState {
  return withDataCursor(enterTool(state, 'data'), state.dataCursor);
}

/** Speichert die Bearbeitungszeile in der Zelle (bei Änderung). */
function commitCell(state: CalcState): CalcState {
  const name = listName(state.dataCursor.col);
  if (state.dataFresh || state.input.length === 0) {
    return state;
  }
  const result = evaluateRow(state.input, toolContext(state));
  let next: CalcState = state;
  if (result.store) {
    next = { ...next, vars: { ...next.vars, [result.store]: serialize(result.value) } };
  }
  if (state.formulas[name]) {
    // Handbuch: Zellen einer Formelliste werden berechnet; nur sto→ wirkt.
    return next;
  }
  const values = [...state.lists[name]];
  const row = state.dataCursor.row;
  if (row >= MAX_LIST_LENGTH) {
    return next;
  }
  values[row] = serialize(result.value);
  const lists = recalculate({ ...state.lists, [name]: values }, state.formulas, toolContext(next));
  return { ...next, lists };
}

function moveData(state: CalcState, col: number, row: number): CalcState {
  const name = listName(col);
  const length = state.lists[name].length;
  const limit = Math.min(length, MAX_LIST_LENGTH - 1);
  return withDataCursor(state, { col, row: Math.max(0, Math.min(row, limit)), top: state.dataCursor.top });
}

/** Tasten, die eine neue Eingabe beginnen (ersetzen den angezeigten Zellwert). */
function startsEntry(action: Action): boolean {
  return !['left', 'right', 'up', 'down', 'cursorStart', 'cursorEnd', 'delete', 'insert', 'sto', 'none'].includes(action);
}

export function reduceData(state: CalcState, action: Action, key: PrimaryKeyId): CalcState {
  if (state.formulaEdit) {
    return reduceFormulaEdit(state, action, key);
  }
  const { col, row } = state.dataCursor;
  try {
    switch (action) {
      case 'up':
        return moveData(commitCell(state), col, row - 1);
      case 'enter':
        // Handbuch (Beispiel Sydney): [enter] auf einer markierten Zelle beginnt die
        // Bearbeitung ihres Werts; nach einer Eingabe speichert [enter] und geht weiter.
        if (state.dataFresh) {
          return { ...state, dataFresh: false };
        }
        return moveData(commitCell(state), col, row + 1);
      case 'down':
        return moveData(commitCell(state), col, row + 1);
      case 'left':
        return moveData(commitCell(state), (col + 2) % 3, row);
      case 'right':
        return moveData(commitCell(state), (col + 1) % 3, row);
      case 'dataTop':
        return moveData(commitCell(state), col, 0);
      case 'dataBottom':
        return moveData(commitCell(state), col, MAX_LIST_LENGTH);
      case 'clear':
        return { ...state, input: [], caret: ROOT_CARET, dataFresh: false };
      case 'delete': {
        if (!state.dataFresh) {
          break;
        }
        // Handbuch: [delete] löscht eine Zelle; die folgenden rücken nach.
        const name = listName(col);
        if (row >= state.lists[name].length || state.formulas[name]) {
          return state;
        }
        const values = state.lists[name].filter((_, i) => i !== row);
        const lists = recalculate({ ...state.lists, [name]: values }, state.formulas, toolContext(state));
        return withDataCursor({ ...state, lists }, state.dataCursor);
      }
      case 'data':
        return openToolMenu(state, 'data');
      case 'quit':
        return leaveToHome(state);
      case 'toggle':
        // Gerät (Sitzung D): [◄►≈] auf einer Zelle wechselt 1/4 ↔ 0.25.
        return toggleCell(state);
      default:
        break;
    }
  } catch (error) {
    return fail(state, error, 'data');
  }
  const base =
    state.dataFresh && startsEntry(action) ? { ...state, input: [], caret: ROOT_CARET, dataFresh: false } : state;
  const edited = reduceEditing(base, action, key);
  return edited ? { ...edited, dataFresh: false } : state;
}

function toggleCell(state: CalcState): CalcState {
  const name = listName(state.dataCursor.col);
  const stored = state.lists[name][state.dataCursor.row];
  if (stored === undefined) {
    return state;
  }
  const value = deserialize(stored);
  const switched = toggledForm(value, defaultForm(value));
  if (!switched) {
    return state;
  }
  const next =
    switched.form === 'decimal' && switched.value.kind !== 'complex' ? approx(toNum(switched.value)) : switched.value;
  const values = state.lists[name].map((entry, i) => (i === state.dataCursor.row ? serialize(next) : entry));
  return withDataCursor({ ...state, lists: { ...state.lists, [name]: values } }, state.dataCursor);
}

function startFormulaEdit(state: CalcState): CalcState {
  const name = listName(state.dataCursor.col);
  const formula = state.formulas[name] ?? [];
  return {
    ...state,
    screen: 'data',
    formulaEdit: name,
    input: formula,
    caret: { path: [], pos: formula.length },
    scroll: 0,
    dataFresh: false,
  };
}

function reduceFormulaEdit(state: CalcState, action: Action, key: PrimaryKeyId): CalcState {
  const name = state.formulaEdit;
  if (!name) {
    return state;
  }
  switch (action) {
    case 'enter': {
      if (state.input.length === 0) {
        return withDataCursor({ ...state, formulaEdit: null }, state.dataCursor);
      }
      try {
        checkFormula(name, state.input, state.formulas);
        const formulas = { ...state.formulas, [name]: state.input };
        const lists = recalculate(state.lists, formulas, toolContext(state));
        return withDataCursor({ ...state, formulas, lists, formulaEdit: null }, state.dataCursor);
      } catch (error) {
        return fail(state, error, 'data');
      }
    }
    case 'clear':
      return { ...state, input: [], caret: ROOT_CARET };
    case 'quit':
      return withDataCursor({ ...state, formulaEdit: null }, state.dataCursor);
    case 'data':
      return openToolMenu(state, 'listnames');
    case 'up':
    case 'down': {
      const moved = moveVertical(editOf(state), action);
      return moved ? applyEdit(state, moved) : state;
    }
    default:
      return reduceEditing(state, action, key) ?? state;
  }
}

/** Werkzeug-Menü öffnen; die Auswahl kehrt zum aktuellen Bildschirm zurück. */
function openToolMenu(state: CalcState, id: 'data' | 'listnames'): CalcState {
  return { ...state, screen: 'menu', menu: { id, tab: 0, returnTo: 'data' }, menuCursor: 0, menuScroll: 0 };
}

// ---------------------------------------------------------------------------
// Menübefehle
// ---------------------------------------------------------------------------

function clearLists(state: CalcState, names: readonly ListName[]): CalcState {
  const lists = { ...state.lists };
  for (const name of names) {
    lists[name] = [];
  }
  return withDataCursor({ ...state, lists, screen: 'data' }, { ...state.dataCursor, row: 0, top: 0 });
}

function clearFormulas(state: CalcState, names: readonly ListName[]): CalcState {
  const formulas = { ...state.formulas };
  for (const name of names) {
    formulas[name] = null;
  }
  return withDataCursor({ ...state, formulas, screen: 'data' }, state.dataCursor);
}

export function openForm(state: CalcState, id: FormId): CalcState {
  const remembered = state.formMemory[id];
  const form = remembered ? { ...remembered, cursor: 0, scroll: 0 } : newForm(id);
  return loadField({ ...enterTool(state, 'form'), form, formResult: null });
}

/** Führt einen Menübefehl aus (Werkzeug-Menüs). */
export function runCommand(state: CalcState, command: ToolCommand): CalcState {
  switch (command) {
    case 'clearL1':
      return clearLists(state, ['L1']);
    case 'clearL2':
      return clearLists(state, ['L2']);
    case 'clearL3':
      return clearLists(state, ['L3']);
    case 'clearAll':
      return clearLists(state, LIST_NAMES);
    case 'formula':
      return startFormulaEdit(state);
    case 'clearFormulaL1':
      return clearFormulas(state, ['L1']);
    case 'clearFormulaL2':
      return clearFormulas(state, ['L2']);
    case 'clearFormulaL3':
      return clearFormulas(state, ['L3']);
    case 'clearFormulaAll':
      return clearFormulas(state, LIST_NAMES);
    case 'sortAsc':
    case 'sortDesc':
    case 'sequence':
    case 'sumList':
    case 'oneVar':
    case 'twoVar':
    case 'normalcdf':
    case 'binompdf':
    case 'binomcdf':
    case 'poissonpdf':
    case 'poissoncdf':
      return openForm(state, command);
    case 'statVars':
      return openStatResults(state);
    case 'funcEdit':
      return openFunctionEditor(state, 'f');
  }
}

// ---------------------------------------------------------------------------
// Eingabemasken
// ---------------------------------------------------------------------------

function currentField(form: FormState): ReturnType<typeof formFields>[number] | undefined {
  return formFields(form)[form.cursor];
}

/** Lädt das Zahlenfeld unter dem Cursor in die Eingabezeile. */
function loadField(state: CalcState): CalcState {
  const form = state.form;
  const field = form ? currentField(form) : undefined;
  const value = field?.kind === 'number' ? (form?.values[field.id] ?? []) : [];
  // Handbuch („Start=0“, dann „15“ → „Start=15“): Die erste Eingabe ersetzt den Wert.
  return { ...state, input: value, caret: { path: [], pos: value.length }, scroll: 0, insertMode: false, dataFresh: true };
}

/** Schreibt die Eingabezeile in das Zahlenfeld zurück. */
function saveField(state: CalcState): CalcState {
  const form = state.form;
  const field = form ? currentField(form) : undefined;
  if (!form || field?.kind !== 'number') {
    return state;
  }
  return { ...state, form: { ...form, values: { ...form.values, [field.id]: state.input } } };
}

const FORM_ROWS = 3;

function moveForm(state: CalcState, delta: number): CalcState {
  const saved = saveField(state);
  const form = saved.form;
  if (!form) {
    return state;
  }
  // Handbuch-Abbildungen: CALC steht in einer eigenen Zeile unter den Feldern.
  const count = formFields(form).length;
  const cursor = Math.max(0, Math.min(count, form.cursor + delta));
  let scroll = form.scroll;
  if (cursor < scroll) {
    scroll = cursor;
  } else if (cursor >= scroll + FORM_ROWS) {
    scroll = cursor - FORM_ROWS + 1;
  }
  return loadField({ ...saved, form: { ...form, cursor, scroll } });
}

export function reduceForm(state: CalcState, action: Action, key: PrimaryKeyId): CalcState {
  const form = state.form;
  if (!form) {
    return leaveToHome(state);
  }
  const fields = formFields(form);
  const field = fields[form.cursor];
  switch (action) {
    case 'up':
      return moveForm(state, -1);
    case 'down':
      return moveForm(state, 1);
    case 'enter':
      return field ? moveForm(state, 1) : calculate(saveField(state));
    case 'quit':
      return leaveToHome({ ...state, formMemory: { ...state.formMemory, [form.id]: saveField(state).form } });
    case 'clear':
      if (field?.kind === 'number') {
        return { ...state, input: [], caret: ROOT_CARET };
      }
      return leaveToHome(state);
    default:
      break;
  }
  if (field?.kind === 'choice') {
    if (action === 'left' || action === 'right') {
      const selected = form.choices[field.id] ?? 0;
      const next = Math.max(0, Math.min(field.options.length - 1, selected + (action === 'left' ? -1 : 1)));
      return { ...state, form: { ...form, choices: { ...form.choices, [field.id]: next } } };
    }
    return state;
  }
  if (field?.kind === 'number') {
    const base = state.dataFresh && startsEntry(action) ? { ...state, input: [], caret: ROOT_CARET } : state;
    const edited = reduceEditing(base, action, key);
    return edited ? { ...edited, dataFresh: false } : state;
  }
  return state;
}

function choiceList(form: FormState, id: FieldId): ListName {
  return listName(form.choices[id] ?? 0);
}

function numberValue(state: CalcState, form: FormState, id: FieldId): Real {
  return realOf(evaluateValue(state, form.values[id] ?? []));
}

function valueResult(state: CalcState, title: string, label: string, value: Value, actions: readonly string[], returnTo: 'home' | 'data'): CalcState {
  return {
    ...state,
    screen: 'formResult',
    formResult: { title, label, value: serialize(value), store: 0, row: 0, action: 0, actions, returnTo },
  };
}

function saveList(state: CalcState, name: ListName, values: readonly Value[]): CalcState {
  if (values.length > MAX_LIST_LENGTH) {
    throw new CalcError(ERR_LIST_DIMENSION);
  }
  const lists = recalculate(
    { ...state.lists, [name]: values.map((value) => serialize(value)) },
    state.formulas,
    toolContext(state),
  );
  const shown = { ...state, lists, screen: 'data' as const, formulaEdit: null };
  return withDataCursor(shown, { col: 0, row: 0, top: 0 });
}

/** CALC: rechnet die Maske aus. */
function calculate(state: CalcState): CalcState {
  const form = state.form;
  if (!form) {
    return state;
  }
  const memory = { ...state.formMemory, [form.id]: form };
  const remembered = { ...state, formMemory: memory };
  const title = formTitle(form);
  try {
    switch (form.id) {
      case 'oneVar': {
        const data = choiceList(form, 'data');
        const freqIndex = form.choices.freq ?? 0;
        const freq = freqIndex === 0 ? null : listValues(state, listName(freqIndex - 1));
        const result = oneVar(listValues(state, data), freq, `1-Var:${data},${freqIndex === 0 ? '1' : listName(freqIndex - 1)}`);
        return openStatResults(storeStat(remembered, result));
      }
      case 'twoVar': {
        const x = choiceList(form, 'xdata');
        const y = choiceList(form, 'ydata');
        const freqIndex = form.choices.freq ?? 0;
        const freq = freqIndex === 0 ? null : listValues(state, listName(freqIndex - 1));
        const result = twoVar(
          listValues(state, x),
          listValues(state, y),
          freq,
          `2-Var:${x},${y},${freqIndex === 0 ? '1' : listName(freqIndex - 1)}`,
        );
        return openStatResults(storeStat(remembered, result));
      }
      case 'normalcdf': {
        const value = normalCdf(
          numberValue(state, form, 'lower'),
          numberValue(state, form, 'upper'),
          numberValue(state, form, 'mu'),
          numberValue(state, form, 'sigma'),
        );
        return valueResult(remembered, title, 'VALUE', value, ['SOLVE AGAIN', 'QUIT'], 'home');
      }
      case 'binompdf':
      case 'binomcdf': {
        const parameters = { trials: numberValue(state, form, 'trials'), p: numberValue(state, form, 'p') };
        const cumulative = form.id === 'binomcdf';
        switch (modeOf(form)) {
          case 'LIST': {
            const xs = listValues(state, choiceList(form, 'xlist')).map((x) => realOf(x));
            const values = xs.map((x) => (cumulative ? binomialCdf(parameters, x) : binomialPdf(parameters, x)));
            return saveList(remembered, choiceList(form, 'saveTo'), values);
          }
          case 'ALL':
            return saveList(remembered, choiceList(form, 'saveTo'), binomialAll(parameters, cumulative));
          case 'BOUNDS': {
            const value = binomialBounds(parameters, numberValue(state, form, 'lower'), numberValue(state, form, 'upper'));
            return valueResult(remembered, title, 'VALUE', value, ['SOLVE AGAIN', 'QUIT'], 'home');
          }
          default: {
            const x = numberValue(state, form, 'x');
            const value = cumulative ? binomialCdf(parameters, x) : binomialPdf(parameters, x);
            return valueResult(remembered, title, 'VALUE', value, ['SOLVE AGAIN', 'QUIT'], 'home');
          }
        }
      }
      case 'poissonpdf':
      case 'poissoncdf': {
        const mu = numberValue(state, form, 'mu');
        const compute = (x: Real): Real => (form.id === 'poissoncdf' ? poissonCdf(mu, x) : poissonPdf(mu, x));
        if (modeOf(form) === 'LIST') {
          const xs = listValues(state, choiceList(form, 'xlist')).map((x) => realOf(x));
          return saveList(remembered, choiceList(form, 'saveTo'), xs.map(compute));
        }
        const value = compute(numberValue(state, form, 'x'));
        return valueResult(remembered, title, 'VALUE', value, ['SOLVE AGAIN', 'QUIT'], 'home');
      }
      case 'sumList': {
        const value = sumList(state.lists[choiceList(form, 'list')]);
        return valueResult(remembered, 'SUM LIST', 'SUM OF LIST', value, ['DONE'], 'data');
      }
      case 'sequence': {
        const name = choiceList(form, 'list');
        const values = sequence(
          form.values.expr ?? [],
          evaluateValue(state, form.values.start ?? []),
          evaluateValue(state, form.values.end ?? []),
          evaluateValue(state, form.values.step ?? []),
          toolContext(state),
        );
        const lists = recalculate({ ...state.lists, [name]: values }, state.formulas, toolContext(state));
        const col = LIST_NAMES.indexOf(name);
        return withDataCursor({ ...remembered, lists, screen: 'data' }, { col, row: 0, top: 0 });
      }
      case 'sortAsc':
      case 'sortDesc': {
        // Gerät (Sitzung D): sortiert SORT LIST in die Liste →LIST.
        const target = choiceList(form, 'saveTo');
        const sorted = sortList(state.lists[choiceList(form, 'list')], form.id === 'sortDesc');
        const lists = recalculate({ ...state.lists, [target]: sorted }, state.formulas, toolContext(state));
        return withDataCursor({ ...remembered, lists, screen: 'data' }, { col: LIST_NAMES.indexOf(target), row: 0, top: 0 });
      }
      case 'tableSetup': {
        evaluateValue(state, form.values.start ?? []);
        evaluateValue(state, form.values.step ?? []);
        return openTable(remembered);
      }
    }
  } catch (error) {
    return fail(state, error, 'form');
  }
}


// ---------------------------------------------------------------------------
// Ergebnisseiten
// ---------------------------------------------------------------------------

function storeStat(state: CalcState, result: ReturnType<typeof oneVar>): CalcState {
  return {
    ...state,
    statResult: { title: result.title, values: result.values.map(([name, value]) => [name, serialize(value)] as const) },
  };
}

/** Handbuch-Abbildung „1-Var:L1,1 / 1:n=4 / 2:Σx=210 / 3:Σx²=11100“. */
export function openStatResults(state: CalcState): CalcState {
  if (!state.statResult) {
    // Handbuch: Hinweis, wenn noch keine Statistik berechnet wurde.
    return fail(state, new CalcError(ERR_NO_STAT), 'home');
  }
  return { ...enterTool(state, 'statResults'), menuCursor: 0, menuScroll: 0 };
}

export function reduceStatResults(state: CalcState, action: Action): CalcState {
  const values = state.statResult?.values ?? [];
  const count = values.length;
  const select = (index: number): CalcState => {
    const entry = values[index];
    if (!entry) {
      return state;
    }
    // Handbuch: Auswahl fügt die Variable in den Hauptbildschirm ein („Σx“).
    return normalizeScroll(insert(leaveToHome(state), [{ kind: 'statvar', name: entry[0] }]));
  };
  switch (action) {
    case 'up':
    case 'down': {
      const cursor = (state.menuCursor + (action === 'up' ? count - 1 : 1)) % Math.max(count, 1);
      return { ...state, menuCursor: cursor, menuScroll: scrollFor(cursor, state.menuScroll) };
    }
    case 'enter':
      return select(state.menuCursor);
    case 'clear':
    case 'quit':
      return leaveToHome(state);
    default:
      if (/^[1-9]$/.test(action)) {
        return select(Number(action) - 1);
      }
      return state;
  }
}

export function reduceFormResult(state: CalcState, action: Action): CalcState {
  const result = state.formResult;
  if (!result) {
    return leaveToHome(state);
  }
  switch (action) {
    case 'up':
    case 'down':
      return { ...state, formResult: { ...result, row: result.row === 0 ? 1 : 0 } };
    case 'left':
    case 'right': {
      const delta = action === 'left' ? -1 : 1;
      if (result.row === 0) {
        const store = Math.max(0, Math.min(VARIABLE_NAMES.length, result.store + delta));
        return { ...state, formResult: { ...result, store } };
      }
      const actionIndex = Math.max(0, Math.min(result.actions.length - 1, result.action + delta));
      return { ...state, formResult: { ...result, action: actionIndex } };
    }
    case 'enter': {
      if (result.row === 0) {
        return { ...state, vars: storeResult(state, result), formResult: { ...result, row: 1 } };
      }
      const chosen = result.actions[result.action];
      const stored = { ...state, vars: storeResult(state, result), formResult: null };
      if (chosen === 'SOLVE AGAIN') {
        return loadField({ ...stored, screen: 'form' });
      }
      if (result.returnTo === 'data') {
        return withDataCursor({ ...stored, screen: 'data' }, state.dataCursor);
      }
      return leaveToHome(stored);
    }
    case 'clear':
    case 'quit':
      return leaveToHome({ ...state, formResult: null });
    default:
      return state;
  }
}

function storeResult(state: CalcState, result: FormResult): CalcState['vars'] {
  const name = VARIABLE_NAMES[result.store - 1];
  return name ? { ...state.vars, [name]: result.value } : state.vars;
}

// ---------------------------------------------------------------------------
// Funktionstabelle (C-110 – C-112)
// ---------------------------------------------------------------------------

export function openFunctionEditor(state: CalcState, fn: 'f' | 'g'): CalcState {
  const body = state.functions[fn] ?? [];
  return { ...enterTool(state, 'funcEdit', body), funcEdit: fn };
}

export function reduceFunctionEditor(state: CalcState, action: Action, key: PrimaryKeyId): CalcState {
  const fn = state.funcEdit ?? 'f';
  const save = (): CalcState => ({
    ...state,
    functions: { ...state.functions, [fn]: state.input.length > 0 ? state.input : null },
  });
  switch (action) {
    case 'enter': {
      const saved = save();
      if (fn === 'f') {
        const body = saved.functions.g ?? [];
        return { ...saved, funcEdit: 'g', input: body, caret: { path: [], pos: body.length }, scroll: 0 };
      }
      return openForm({ ...saved, funcEdit: null }, 'tableSetup');
    }
    case 'down':
    case 'up': {
      const moved = moveVertical(editOf(state), action);
      if (moved) {
        return applyEdit(state, moved);
      }
      const other = action === 'down' ? 'g' : 'f';
      if (other === fn) {
        return state;
      }
      const saved = save();
      const body = saved.functions[other] ?? [];
      return { ...saved, funcEdit: other, input: body, caret: { path: [], pos: body.length }, scroll: 0 };
    }
    case 'clear':
      return { ...state, input: [], caret: ROOT_CARET };
    case 'quit':
      return leaveToHome(state);
    default:
      return reduceEditing(state, action, key) ?? state;
  }
}

function openTable(state: CalcState): CalcState {
  return { ...state, screen: 'table', form: null, tableView: { xs: [null, null, null], row: 0, col: 0, offset: 0 }, input: [], caret: ROOT_CARET };
}

function tableSetup(state: CalcState): { start: Value; step: Value; auto: boolean } {
  const form = state.formMemory.tableSetup ?? newForm('tableSetup');
  return {
    start: evaluateValue(state, form.values.start ?? []),
    step: evaluateValue(state, form.values.step ?? []),
    auto: (form.choices.auto ?? 0) === 0,
  };
}

/** x-Werte der sichtbaren Tabellenzeilen. */
export function tableXs(state: CalcState): (Value | null)[] {
  const view = state.tableView;
  if (!view) {
    return [];
  }
  const setup = tableSetup(state);
  if (!setup.auto) {
    return view.xs.map((stored) => (stored === null ? null : deserialize(stored)));
  }
  const start = toNum(realOf(setup.start));
  const step = toNum(realOf(setup.step));
  return Array.from({ length: TABLE_ROWS }, (_, i) => {
    const x = start.plus(step.times(view.offset + i));
    return x.isInteger() && x.abs().lessThan(1e15) ? integer(BigInt(x.toFixed(0))) : deserialize(`a:${x.toString()}`);
  });
}

/** Funktionswert für eine Tabellenzelle; `null` bei Fehler. */
export function tableValue(state: CalcState, fn: 'f' | 'g', x: Value): Value | null {
  const body = state.functions[fn];
  if (!body) {
    return null;
  }
  try {
    const value = evaluateRow(body, { ...toolContext(state), vars: { ...toolContext(state).vars, x } }).value;
    // Handbuch: Tabellenergebnisse sind reell.
    return realOf(value);
  } catch {
    return null;
  }
}

export function reduceTable(state: CalcState, action: Action, key: PrimaryKeyId): CalcState {
  const view = state.tableView;
  if (!view) {
    return leaveToHome(state);
  }
  const auto = (state.formMemory.tableSetup?.choices.auto ?? 0) === 0;
  const columns = state.functions.g ? 3 : 2;
  switch (action) {
    case 'up':
      if (view.row > 0) {
        return { ...state, tableView: { ...view, row: view.row - 1 }, input: [], caret: ROOT_CARET };
      }
      return auto ? { ...state, tableView: { ...view, offset: view.offset - 1 } } : state;
    case 'down':
    case 'enter': {
      if (action === 'enter' && !auto && view.col === 0 && state.input.length > 0) {
        try {
          const x = realOf(evaluateValue(state, state.input));
          const xs = view.xs.map((value, i) => (i === view.row ? serialize(x) : value));
          // Handbuch-Abbildung (2, 7, 8 eingegeben): danach steht der Cursor eine Zeile tiefer.
          const nextRow = Math.min(TABLE_ROWS - 1, view.row + 1);
          return { ...state, tableView: { ...view, xs, row: nextRow }, input: [], caret: ROOT_CARET };
        } catch (error) {
          return fail(state, error, 'table');
        }
      }
      if (view.row < TABLE_ROWS - 1) {
        return { ...state, tableView: { ...view, row: view.row + 1 }, input: [], caret: ROOT_CARET };
      }
      return auto ? { ...state, tableView: { ...view, offset: view.offset + 1 } } : state;
    }
    case 'left':
      return { ...state, tableView: { ...view, col: Math.max(0, view.col - 1) } };
    case 'right':
      return { ...state, tableView: { ...view, col: Math.min(columns - 1, view.col + 1) } };
    case 'clear':
      // Handbuch: [clear] in der Tabelle zeigt wieder die Einrichtung.
      return openForm({ ...state, tableView: null }, 'tableSetup');
    case 'quit':
      return leaveToHome({ ...state, tableView: null });
    default:
      if (!auto && view.col === 0) {
        return reduceEditing(state, action, key) ?? state;
      }
      return state;
  }
}

// ---------------------------------------------------------------------------
// Ausdrücke auswerten (C-113)
// ---------------------------------------------------------------------------

/**
 * Handbuch: [2nd][expr-eval] übernimmt den Term der Eingabezeile bzw. den markierten
 * Verlaufseintrag; fragt die Variablen nacheinander ab (vorbelegt mit dem gespeicherten
 * Wert), speichert sie und zeigt das Ergebnis im Hauptbildschirm.
 */
export function openExprEval(state: CalcState): CalcState {
  const selected = state.selection ? state.history[state.selection.entry] : undefined;
  const expr =
    state.input.length > 0
      ? state.input
      : selected
        ? (selected.source ?? selected.input)
        : (state.lastExpr ?? []);
  const fromHome = state.input.length > 0 ? { ...state, input: [], caret: ROOT_CARET } : state;
  return { ...enterTool(fromHome, 'expr', expr), exprEval: { expr, vars: [], index: -1 } };
}

export function reduceExprEval(state: CalcState, action: Action, key: PrimaryKeyId): CalcState {
  const run = state.exprEval;
  if (!run) {
    return leaveToHome(state);
  }
  switch (action) {
    case 'enter': {
      try {
        if (run.index < 0) {
          if (state.input.length === 0) {
            return state;
          }
          const expr = state.input;
          const vars = variablesIn(expr);
          return askVariable({ ...state, exprEval: { expr, vars, index: 0 }, lastExpr: expr });
        }
        const name = run.vars[run.index];
        if (!name) {
          return finishExpr(state);
        }
        const value = evaluateValue(state, state.input);
        const next = { ...state, vars: { ...state.vars, [name]: serialize(value) } };
        return askVariable({ ...next, exprEval: { ...run, index: run.index + 1 } });
      } catch (error) {
        return fail(state, error, 'expr');
      }
    }
    case 'clear':
      return { ...state, input: [], caret: ROOT_CARET };
    case 'quit':
      return leaveToHome(state);
    case 'up':
    case 'down': {
      const moved = moveVertical(editOf(state), action);
      return moved ? applyEdit(state, moved) : state;
    }
    default:
      return reduceEditing(state, action, key) ?? state;
  }
}

function askVariable(state: CalcState): CalcState {
  const run = state.exprEval;
  const name = run ? run.vars[run.index] : undefined;
  if (!run || !name) {
    return finishExpr(state);
  }
  const current = valueRow(state, deserialize(state.vars[name]));
  return { ...state, input: current, caret: { path: [], pos: current.length }, scroll: 0 };
}

function finishExpr(state: CalcState): CalcState {
  const expr = state.exprEval?.expr ?? [];
  const home = leaveToHome({ ...state, exprEval: null });
  return normalizeScroll(evaluateInput({ ...home, input: [], caret: ROOT_CARET }, expr, false));
}

export function storedListLength(state: CalcState, name: ListName): number {
  return state.lists[name].length;
}

export function isFormulaList(state: CalcState, name: ListName): boolean {
  return state.formulas[name] !== null;
}

export { listName };
