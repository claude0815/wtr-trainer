import {
  ERR_DATA_TYPE,
  conjugate,
  imaginaryPart,
  realOf,
  realPart,
  valueAbs,
  valueAdd,
  valueDivide,
  valueMultiply,
  valueNegate,
  valuePower,
  valueReciprocal,
  valueSquareRoot,
  valueSubtract,
  complex,
} from './complex';
import { constantValue } from './constants';
import { approx, exact, integer, nthRoot, toNum, type Real, type Value } from './exact';
import type { Row } from './expr';
import {
  eulerValue,
  expE,
  factorial,
  fPart,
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
  type RandomSource,
} from './functions';
import type { AngleMode } from './modes';
import { CalcError, ERR_ARGUMENT, Num } from './numbers';
import { parse, type Constant, type Node, type PowerOrder } from './parser';
import type { ListName, StatVarName, VariableName } from './tokens';

export interface EvalContext {
  readonly ans: Value;
  readonly vars: Readonly<Record<VariableName, Value>>;
  readonly angle?: AngleMode;
  /** Modus a+bi: Wurzeln negativer Zahlen sind erlaubt. */
  readonly complexMode?: boolean;
  /** Zustand des Zufallsgenerators; wird beim Auswerten weitergeschaltet. */
  readonly random?: RandomSource;
  /** Element i der Listen in einer Listenformel. */
  readonly listElement?: (name: ListName) => Value;
  /** Zuletzt berechnete Statistik (StatVars). */
  readonly statVars?: Partial<Record<StatVarName, Value>>;
  /** Funktionen der Funktionstabelle. */
  readonly functions?: Readonly<Record<'f' | 'g', Row | null>>;
  /** Verschachtelungstiefe beim Aufruf von f( und g(. */
  readonly depth?: number;
}

/** Handbuch: Funktion nicht festgelegt. */
export const ERR_INVALID_FUNCTION = 'Invalid function';
/** Handbuch: Zirkelverweis (z. B. f und g rufen sich gegenseitig auf). */
export const ERR_MEMORY_LIMIT = 'Memory limit reached';
/** Handbuch: StatVars vor der Berechnung. */
export const ERR_NO_STAT = 'Calculate 1-Var or 2-Var Stat';
const MAX_FUNCTION_DEPTH = 8;

export interface EvalResult {
  readonly value: Value;
  /** Variable, in die das Ergebnis gespeichert werden soll (`sto→`). */
  readonly store?: VariableName;
  /** `n→rand`: neuer Startwert des Zufallsgenerators. */
  readonly seed?: number;
  /** Eingabe endet mit ▸f◂▸d: Darstellung Bruch ↔ Dezimal umschalten. */
  readonly convert: boolean;
}

/** Wertet eine Eingabezeile aus. Fehler werden als CalcError geworfen. */
export function evaluateRow(row: Row, context: EvalContext, order: PowerOrder = 'right'): EvalResult {
  let node = parse(row, order);
  let store: VariableName | 'rand' | undefined;
  if (node.type === 'store') {
    store = node.name;
    node = node.expr;
  }
  const convert = node.type === 'convert';
  const value = evaluate(node, context);
  if (store === 'rand') {
    return { value, seed: seedFrom(realOf(value, 0)), convert };
  }
  return store ? { value, store, convert } : { value, convert };
}

function constant(name: Constant): Value {
  switch (name) {
    case 'pi':
      // Handbuch-Abbildung „2*π → 2π“: π bleibt exakt.
      return exact(1n, 1n, 1n, 1, true);
    case 'euler':
      return eulerValue();
    case 'imag':
      return complex(integer(0), integer(1));
    default:
      return approx(new Num(constantValue(name)));
  }
}

/**
 * Σ und Π (Handbuch): untere ≤ obere Grenze, sonst „Argument“. Gerät (Sitzung C):
 * Die Laufvariable beginnt bei der unteren Grenze und wächst in Einerschritten,
 * solange sie die obere nicht übersteigt (Σ x von 1.5 bis 3 → 1.5 + 2.5 = 4).
 * UNVERIFIED: OQ-43 – Höchstzahl der Summanden.
 */
const MAX_SERIES_TERMS = 10000;

function series(node: Extract<Node, { type: 'series' }>, context: EvalContext): Value {
  const lower = realOf(evaluate(node.lower, context), node.pos);
  const upper = realOf(evaluate(node.upper, context), node.pos);
  const span = toNum(upper).minus(toNum(lower));
  if (span.isNegative() || span.greaterThanOrEqualTo(MAX_SERIES_TERMS)) {
    throw new CalcError(ERR_ARGUMENT, node.pos);
  }
  const count = span.floor().toNumber() + 1;
  let result: Value = integer(node.kind === 'sum' ? 0 : 1);
  for (let i = 0; i < count; i++) {
    const k = valueAdd(lower, integer(i), node.pos);
    const inner: EvalContext = { ...context, vars: { ...context.vars, [node.variable]: k } };
    const term = evaluate(node.body, inner);
    result = node.kind === 'sum' ? valueAdd(result, term, node.pos) : valueMultiply(result, term, node.pos);
  }
  return result;
}

function call(node: Extract<Node, { type: 'call' }>, context: EvalContext): Value {
  const pos = node.end ?? node.pos;
  const values = node.args.map((arg) => evaluate(arg, context));
  const first = values[0] as Value;
  const second = values[1] as Value;
  const real = (value: Value): Real => realOf(value, pos);
  const angle = context.angle ?? 'DEGREE';
  switch (node.fn) {
    case 'sin':
    case 'cos':
    case 'tan':
      return trig(node.fn, real(first), angle, pos);
    case 'asin':
    case 'acos':
    case 'atan':
      return inverseTrig(node.fn, real(first), angle, pos);
    case 'sinh':
    case 'cosh':
    case 'tanh':
    case 'asinh':
    case 'acosh':
    case 'atanh':
      return hyperbolic(node.fn, real(first), pos);
    case 'ln':
      return ln(real(first), pos);
    case 'log':
      return log10(real(first), pos);
    case 'logBase':
      return logBase(real(first), real(second), pos);
    case 'exp':
      return expE(real(first), pos);
    case 'pow10':
      return pow10(real(first), pos);
    case 'abs':
      return valueAbs(first, pos);
    case 'round':
      return round(real(first), real(second), pos);
    case 'iPart':
      return iPart(real(first), pos);
    case 'fPart':
      return fPart(real(first), pos);
    case 'int':
      return intPart(real(first), pos);
    case 'mod':
      return mod(real(first), real(second), pos);
    case 'randint':
      return randomInteger(randomSource(context), real(first), real(second), pos);
    case 'conj':
      return conjugate(first, pos);
    case 'real':
      return realPart(first);
    case 'imag':
      return imaginaryPart(first);
    case 'sum':
    case 'prod':
      throw new CalcError(ERR_ARGUMENT, pos);
  }
}

function randomSource(context: EvalContext): RandomSource {
  if (!context.random) {
    throw new Error('Kein Zufallsgenerator im Kontext');
  }
  return context.random;
}

export function evaluate(node: Node, context: EvalContext): Value {
  switch (node.type) {
    case 'number':
      return node.value;
    case 'constant':
      return constant(node.name);
    case 'var':
      return context.vars[node.name];
    case 'ans':
      return context.ans;
    case 'rand':
      return nextRandom(randomSource(context));
    case 'list': {
      // Listen nur in Listenformeln. UNVERIFIED: OQ-52 – Meldung am Hauptbildschirm.
      if (!context.listElement) {
        throw new CalcError(ERR_DATA_TYPE, node.pos);
      }
      return context.listElement(node.name);
    }
    case 'statvar': {
      const value = context.statVars?.[node.name];
      if (!value) {
        throw new CalcError(ERR_NO_STAT, node.pos);
      }
      return value;
    }
    case 'userfn': {
      const body = context.functions?.[node.fn] ?? null;
      if (!body || body.length === 0) {
        throw new CalcError(ERR_INVALID_FUNCTION, node.pos);
      }
      const depth = (context.depth ?? 0) + 1;
      if (depth > MAX_FUNCTION_DEPTH) {
        throw new CalcError(ERR_MEMORY_LIMIT, node.pos);
      }
      const x = evaluate(node.arg, context);
      try {
        return evaluateRow(body, { ...context, depth, vars: { ...context.vars, x } }).value;
      } catch (error) {
        // Fehler im Funktionsterm zeigen auf den Aufruf.
        if (error instanceof CalcError && error.display !== ERR_MEMORY_LIMIT) {
          throw new CalcError(error.display, node.pos);
        }
        throw error;
      }
    }
    case 'negate':
      return valueNegate(evaluate(node.arg, context), node.pos);
    case 'store':
    case 'convert':
      return evaluate(node.type === 'store' ? node.expr : node.arg, context);
    case 'frac':
      return valueDivide(evaluate(node.num, context), evaluate(node.den, context), false, node.pos);
    case 'power':
      return valuePower(evaluate(node.base, context), evaluate(node.exponent, context), node.pos);
    case 'square':
      return valuePower(evaluate(node.arg, context), integer(2), node.pos);
    case 'recip':
      return valueReciprocal(evaluate(node.arg, context), node.pos);
    case 'sqrt':
      return valueSquareRoot(evaluate(node.arg, context), context.complexMode ?? false, node.pos);
    case 'root':
      return nthRoot(realOf(evaluate(node.index, context), node.pos), realOf(evaluate(node.arg, context), node.pos), node.pos);
    case 'factorial':
      return factorial(realOf(evaluate(node.arg, context), node.pos), node.pos);
    case 'ncr':
      return nCr(realOf(evaluate(node.n, context), node.pos), realOf(evaluate(node.r, context), node.pos), node.pos);
    case 'call':
      return call(node, context);
    case 'series':
      return series(node, context);
    case 'binary': {
      const left = evaluate(node.left, context);
      const right = evaluate(node.right, context);
      const at = node.end ?? node.pos;
      switch (node.op) {
        case '+':
          return valueAdd(left, right, at);
        case '-':
          return valueSubtract(left, right, at);
        case '*':
          return valueMultiply(left, right, at);
        case '/':
          return valueDivide(left, right, true, at);
      }
    }
  }
}
