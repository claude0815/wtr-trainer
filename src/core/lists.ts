import { realOf, valueAdd, valueSubtract } from './complex';
import { approx, deserialize, integer, serialize, toNum, type Value } from './exact';
import { defaultForm, toggledForm } from './result';
import { evaluateRow, type EvalContext } from './evaluate';
import { isTemplate, SLOTS, slotOf, type Row } from './expr';
import { CalcError, ERR_SYNTAX, type StoredNumber } from './numbers';
import { LIST_NAMES, type ListName } from './tokens';

/**
 * Listen L1, L2, L3 des Dateneditors (SPEC C-100 – C-102, Handbuch „Dateneditor
 * und Listenformeln“).
 *
 * Gesichert (Handbuch): je bis zu 50 Elemente; Formeln wie „L2=9/5*L1+32“ werden
 * elementweise berechnet und bei Änderungen neu berechnet; eine Formel darf ihre
 * eigene Liste nicht enthalten (Fehler „Formula“); Formel ohne Listennamen →
 * „Formula“; verschieden lange Listen → „Dimension mismatch“; Zirkelverweis →
 * „Memory limit reached“; Folge mit Schrittweite 0 → „Step size must not be 0.“;
 * Folgen mit 0 oder über 50 Elementen → „List Dimension 1≤dim(list)≤50“.
 */

export { LIST_NAMES, type ListName } from './tokens';
export const MAX_LIST_LENGTH = 50;

export const ERR_FORMULA = 'Formula';
export const ERR_DIMENSION_MISMATCH = 'Dimension mismatch';
export const ERR_MEMORY = 'Memory limit reached';
export const ERR_STEP = 'Step size must not be 0.';
export const ERR_LIST_DIMENSION = 'List Dimension 1≤dim(list)≤50';

export type Lists = Readonly<Record<ListName, readonly StoredNumber[]>>;
export type Formulas = Readonly<Record<ListName, Row | null>>;

export const EMPTY_LISTS: Lists = { L1: [], L2: [], L3: [] };
export const NO_FORMULAS: Formulas = { L1: null, L2: null, L3: null };

/** Listen, auf die eine Zeile verweist (auch in Vorlagen). */
export function referencedLists(row: Row): Set<ListName> {
  const found = new Set<ListName>();
  const visit = (items: Row): void => {
    for (const item of items) {
      if (isTemplate(item)) {
        for (const slot of SLOTS[item.kind]) {
          visit(slotOf(item, slot));
        }
      } else if (item.kind === 'list') {
        found.add(item.name);
      }
    }
  };
  visit(row);
  return found;
}

/** Prüft eine neue Formel für `target` (eigene Liste, Zirkelverweis). */
export function checkFormula(target: ListName, formula: Row, formulas: Formulas): void {
  const refs = referencedLists(formula);
  if (refs.size === 0 || refs.has(target)) {
    throw new CalcError(ERR_FORMULA);
  }
  const next: Formulas = { ...formulas, [target]: formula };
  // Zirkelverweis über andere Listen (L1 ← L2 ← L1).
  const visiting = new Set<ListName>();
  const visit = (name: ListName): void => {
    if (visiting.has(name)) {
      throw new CalcError(ERR_MEMORY);
    }
    const own = next[name];
    if (!own) {
      return;
    }
    visiting.add(name);
    for (const ref of referencedLists(own)) {
      visit(ref);
    }
    visiting.delete(name);
  };
  visit(target);
}

/** Wertet eine Formel elementweise aus. */
export function evaluateFormula(formula: Row, lists: Lists, context: EvalContext): StoredNumber[] {
  const refs = [...referencedLists(formula)];
  const lengths = new Set(refs.map((name) => lists[name].length));
  if (lengths.size > 1) {
    throw new CalcError(ERR_DIMENSION_MISMATCH);
  }
  const length = lengths.values().next().value ?? 0;
  const values: StoredNumber[] = [];
  for (let i = 0; i < length; i++) {
    const element = (name: ListName): Value => deserialize(lists[name][i] ?? serialize(integer(0)));
    const result = evaluateRow(formula, { ...context, listElement: element });
    values.push(serialize(result.convert ? converted(result.value) : result.value));
  }
  return values;
}

/**
 * ▸f◂▸d in einer Formel (Handbuch-Abbildung „L2=L1▸f◂▸d“ → 0.25, 0.5 …): Brüche werden
 * als Dezimalzahl gespeichert, Dezimalzahlen als Bruch.
 */
function converted(value: Value): Value {
  const switched = toggledForm(value, defaultForm(value));
  if (!switched) {
    return value;
  }
  return switched.form === 'decimal' && switched.value.kind !== 'complex'
    ? approx(toNum(switched.value))
    : switched.value;
}

/** Berechnet alle Formellisten neu (abhängige zuerst). */
export function recalculate(lists: Lists, formulas: Formulas, context: EvalContext): Lists {
  let result: Lists = lists;
  const done = new Set<ListName>(LIST_NAMES.filter((name) => formulas[name] === null));
  for (let pass = 0; pass < LIST_NAMES.length && done.size < LIST_NAMES.length; pass++) {
    for (const name of LIST_NAMES) {
      const formula = formulas[name];
      if (done.has(name) || !formula) {
        continue;
      }
      if ([...referencedLists(formula)].every((ref) => done.has(ref))) {
        result = { ...result, [name]: evaluateFormula(formula, result, context) };
        done.add(name);
      }
    }
  }
  if (done.size < LIST_NAMES.length) {
    throw new CalcError(ERR_MEMORY);
  }
  return result;
}

/** Sortieren (OPS). Nur reelle Zahlen. */
export function sortList(values: readonly StoredNumber[], descending: boolean): StoredNumber[] {
  const numbers = values.map((stored) => ({ stored, key: toNum(realOf(deserialize(stored))) }));
  numbers.sort((a, b) => (descending ? b.key.comparedTo(a.key) : a.key.comparedTo(b.key)));
  return numbers.map((entry) => entry.stored);
}

/**
 * Folge (Handbuch-Abbildung „EXPR IN x:πx, START x:1, END x:4, STEP SIZE:1“ → π, 2π, 3π, 4π).
 */
export function sequence(expr: Row, start: Value, end: Value, step: Value, context: EvalContext): StoredNumber[] {
  if (expr.length === 0) {
    throw new CalcError(ERR_SYNTAX);
  }
  const stepNumber = toNum(realOf(step));
  if (stepNumber.isZero()) {
    throw new CalcError(ERR_STEP);
  }
  const span = toNum(realOf(valueSubtract(end, start)));
  const count = span.dividedBy(stepNumber).floor().toNumber() + 1;
  if (!Number.isFinite(count) || count < 1 || count > MAX_LIST_LENGTH) {
    throw new CalcError(ERR_LIST_DIMENSION);
  }
  const values: StoredNumber[] = [];
  let x = start;
  for (let i = 0; i < count; i++) {
    const inner: EvalContext = { ...context, vars: { ...context.vars, x } };
    values.push(serialize(evaluateRow(expr, inner).value));
    x = valueAdd(x, step);
  }
  return values;
}

/** Summe einer Liste (Handbuch-Abbildung „SUM OF LIST=5/2“). */
export function sumList(values: readonly StoredNumber[]): Value {
  if (values.length === 0) {
    throw new CalcError(ERR_LIST_DIMENSION);
  }
  return values.reduce<Value>((sum, stored) => valueAdd(sum, deserialize(stored)), integer(0));
}
