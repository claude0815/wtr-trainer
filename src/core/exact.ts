import Decimal from 'decimal.js';
import {
  ANS_DIGITS,
  CANCELLATION_DIGITS,
  CalcError,
  ERR_DIVISION_BY_ZERO,
  INTERNAL_DIGITS,
  Num,
  checkRange,
  type StoredNumber,
} from './numbers';

/**
 * Werte mit exakter Darstellung (SPEC C-44, C-45): (n/d)·√r·π^p, r quadratfrei,
 * d > 0, ggT(n, d) = 1. Alles andere wird dezimal mit 13 Stellen gerechnet.
 *
 * `shown` merkt, dass das Ergebnis exakt angezeigt wird. Gerät: Bruchvorlage,
 * Potenz und Wurzel machen ein Ergebnis exakt (1÷4+1/2 → 3/4, 2⁻¹ → 1/2,
 * √8 → 2√2); reine Ganzzahl-Division bleibt dezimal (1÷4 → 0.25, mit ◄►≈ → 1/4).
 */

export interface Exact {
  readonly kind: 'exact';
  readonly n: bigint;
  readonly d: bigint;
  readonly r: bigint;
  readonly p: 0 | 1;
  readonly shown: boolean;
}

export interface Approx {
  readonly kind: 'approx';
  readonly v: Num;
}

/**
 * Summe aus zwei Gliedern mit verschiedenen Wurzeln: (a·√q + b·√r)/d mit
 * 1 ≤ q < r quadratfrei (q = 1: rationaler Teil), a ≠ 0, b ≠ 0, d > 0,
 * ggT(a, b, d) = 1.
 * Gerät: 1/2 + √3 → (1+2√3)/2 (Sitzung D); √2 + √3 → √3+√2, sin(15) → (√6−√2)/4,
 * tan(15) → 2−√3 (Sitzung E); drei verschiedene Glieder (1+√2+√3, √2+√3+√5)
 * werden dezimal. Handbuch (expr-eval): (1+6√3)/2.
 */
export interface Surd {
  readonly kind: 'surd';
  readonly a: bigint;
  readonly q: bigint;
  readonly b: bigint;
  readonly r: bigint;
  readonly d: bigint;
  readonly shown: boolean;
}

export type Real = Exact | Approx | Surd;

/**
 * Komplexe Zahl a+bi (SPEC 4.8, Handbuch „Komplexe Zahlen“). Real- und
 * Imaginärteil sind reelle Werte (exakt oder dezimal); ein Imaginärteil 0 wird
 * zu einer reellen Zahl vereinfacht (src/core/complex.ts).
 */
export interface Complex {
  readonly kind: 'complex';
  readonly re: Real;
  readonly im: Real;
}

export type Value = Real | Complex;

/** Handbuch: π ≈ 3,14159265359 für Berechnungen. */
export const PI_VALUE = '3.14159265359';

/** Oberhalb dieser Größe wird nicht mehr exakt gerechnet (Schutz vor Riesenzahlen). */
const EXACT_LIMIT = 10n ** 15n;

const Wide = Decimal.clone({ precision: 30, rounding: Decimal.ROUND_HALF_UP });

const abs = (x: bigint): bigint => (x < 0n ? -x : x);

function gcd(a: bigint, b: bigint): bigint {
  let x = abs(a);
  let y = abs(b);
  while (y !== 0n) {
    [x, y] = [y, x % y];
  }
  return x;
}

/** Zerlegt r = s²·k mit k quadratfrei (für kleine r durch Probedivision). */
function extractSquare(r: bigint): { outside: bigint; inside: bigint } {
  let outside = 1n;
  let inside = r;
  for (let f = 2n; f * f <= inside && f < 100000n; f++) {
    const square = f * f;
    while (inside % square === 0n) {
      inside /= square;
      outside *= f;
    }
  }
  return { outside, inside };
}

export function approx(v: Num, position = 0): Approx {
  return { kind: 'approx', v: checkRange(v, position) };
}

export function exact(n: bigint, d = 1n, r = 1n, p: 0 | 1 = 0, shown = false, position = 0): Real {
  if (d === 0n) {
    throw new CalcError(ERR_DIVISION_BY_ZERO, position);
  }
  if (n === 0n) {
    return { kind: 'exact', n: 0n, d: 1n, r: 1n, p: 0, shown };
  }
  let num = d < 0n ? -n : n;
  let den = abs(d);
  let rad = r;
  if (rad !== 1n) {
    const { outside, inside } = extractSquare(rad);
    num *= outside;
    rad = inside;
  }
  const g = gcd(num, den);
  num /= g;
  den /= g;
  const value: Exact = { kind: 'exact', n: num, d: den, r: rad, p, shown };
  if (abs(num) > EXACT_LIMIT || den > EXACT_LIMIT || rad > EXACT_LIMIT) {
    return approx(toNum(value), position);
  }
  // Bereichsprüfung (Overflow) auch für exakte Werte.
  checkRange(toNum(value), position);
  return value;
}

/** Glied k·√r (r = 1: rationaler Teil). */
type Term = readonly [radicand: bigint, coefficient: bigint];

/** Summe von Gliedern über einem gemeinsamen Nenner. */
interface Linear {
  readonly terms: readonly Term[];
  readonly d: bigint;
}

const compareBig = (x: bigint, y: bigint): number => (x < y ? -1 : x > y ? 1 : 0);

function linearToNum(terms: readonly Term[], d: bigint): Num {
  let sum = new Wide(0);
  for (const [radicand, coefficient] of terms) {
    const root = radicand === 1n ? new Wide(1) : new Wide(radicand.toString()).sqrt();
    sum = sum.plus(root.times(coefficient.toString()));
  }
  return new Num(sum.dividedBy(d.toString()).toSignificantDigits(INTERNAL_DIGITS, Decimal.ROUND_DOWN).toString());
}

/**
 * Normalform einer Summe von Wurzelgliedern: Quadrate herausziehen, gleiche
 * Wurzeln zusammenfassen, kürzen. Ein Glied → einfacher exakter Wert, zwei
 * Glieder → Wurzelsumme, mehr Glieder → dezimal (Gerät).
 */
export function linearCombination(terms: readonly Term[], d: bigint, shown = false, position = 0): Real {
  if (d === 0n) {
    throw new CalcError(ERR_DIVISION_BY_ZERO, position);
  }
  const sign = d < 0n ? -1n : 1n;
  const merged = new Map<bigint, bigint>();
  for (const [radicand, coefficient] of terms) {
    if (coefficient === 0n) {
      continue;
    }
    const { outside, inside } = extractSquare(radicand);
    merged.set(inside, (merged.get(inside) ?? 0n) + sign * coefficient * outside);
  }
  const normal = [...merged].filter(([, coefficient]) => coefficient !== 0n).sort(([x], [y]) => compareBig(x, y));
  const den = abs(d);
  const [first, second] = normal;
  if (!first) {
    return exact(0n, 1n, 1n, 0, shown, position);
  }
  if (!second) {
    return exact(first[1], den, first[0], 0, shown, position);
  }
  if (normal.length > 2) {
    return approx(linearToNum(normal, den), position);
  }
  const g = gcd(gcd(first[1], second[1]), den);
  const value: Surd = { kind: 'surd', a: first[1] / g, q: first[0], b: second[1] / g, r: second[0], d: den / g, shown };
  if ([value.a, value.b, value.d, value.r].some((part) => abs(part) > EXACT_LIMIT)) {
    return approx(toNum(value), position);
  }
  checkRange(toNum(value), position);
  return value;
}

/** Wert als Summe von Wurzelgliedern, wenn er rational, eine Wurzel oder eine Wurzelsumme ohne π ist. */
function linear(value: Real): Linear | null {
  if (value.kind === 'surd') {
    return { terms: [[value.q, value.a], [value.r, value.b]], d: value.d };
  }
  if (value.kind === 'exact' && value.p === 0) {
    return { terms: [[value.r, value.n]], d: value.d };
  }
  return null;
}

const shownOf = (value: Real): boolean => value.kind !== 'approx' && value.shown;

export function integer(n: bigint | number): Real {
  return exact(BigInt(n));
}

export function isZero(value: Real): boolean {
  if (value.kind === 'surd') {
    return false;
  }
  return value.kind === 'exact' ? value.n === 0n : value.v.isZero();
}

export function isNegative(value: Real): boolean {
  if (value.kind === 'surd') {
    return toNum(value).isNegative();
  }
  return value.kind === 'exact' ? value.n < 0n : value.v.isNegative() && !value.v.isZero();
}

/** Ganze Zahl, falls der Wert exakt ganzzahlig ist. */
export function asInteger(value: Real): bigint | null {
  if (value.kind === 'surd') {
    return null;
  }
  if (value.kind === 'exact') {
    return value.d === 1n && value.r === 1n && value.p === 0 ? value.n : null;
  }
  return value.v.isInteger() && value.v.abs().lessThan(1e15) ? BigInt(value.v.toFixed(0)) : null;
}

export function toNum(value: Real): Num {
  if (value.kind === 'approx') {
    return value.v;
  }
  if (value.kind === 'surd') {
    return linearToNum(
      [
        [value.q, value.a],
        [value.r, value.b],
      ],
      value.d,
    );
  }
  let wide = new Wide(value.n.toString()).dividedBy(value.d.toString());
  if (value.r !== 1n) {
    wide = wide.times(new Wide(value.r.toString()).sqrt());
  }
  if (value.p === 1) {
    wide = wide.times(PI_VALUE);
  }
  return new Num(wide.toSignificantDigits(INTERNAL_DIGITS, Decimal.ROUND_DOWN).toString());
}

export function withShown(value: Real, shown: boolean): Real {
  return value.kind !== 'approx' && shown && !value.shown ? { ...value, shown } : value;
}

/** Wurzelsummen als Dezimalzahl (für Funktionen ohne exakte Wurzelsummen). */
export function plain(value: Real, position = 0): Exact | Approx {
  return value.kind === 'surd' ? approx(toNum(value), position) : value;
}

export function negate(a: Real, position = 0): Real {
  if (a.kind === 'surd') {
    return { ...a, a: -a.a, b: -a.b };
  }
  return a.kind === 'exact' ? { ...a, n: -a.n } : approx(a.v.negated(), position);
}

export function add(a: Real, b: Real, position = 0): Real {
  if (a.kind === 'exact' && b.kind === 'exact') {
    if (a.n === 0n) {
      return withShown(b, a.shown);
    }
    if (b.n === 0n) {
      return withShown(a, b.shown);
    }
    if (a.r === b.r && a.p === b.p) {
      return exact(a.n * b.d + b.n * a.d, a.d * b.d, a.r, a.p, a.shown || b.shown, position);
    }
  }
  // Brüche und Wurzeln bleiben exakt, solange höchstens zwei verschiedene Glieder entstehen.
  const x1 = linear(a);
  const y1 = linear(b);
  if (x1 && y1 && (a.kind === 'surd' || b.kind === 'surd' || (a.kind === 'exact' && b.kind === 'exact' && a.r !== b.r))) {
    return linearCombination(
      [...x1.terms.map(([r, c]): Term => [r, c * y1.d]), ...y1.terms.map(([r, c]): Term => [r, c * x1.d])],
      x1.d * y1.d,
      shownOf(a) || shownOf(b),
      position,
    );
  }
  const x = toNum(a);
  const y = toNum(b);
  const sum = x.plus(y);
  const largest = Math.max(x.isZero() ? -Infinity : x.e, y.isZero() ? -Infinity : y.e);
  if (!sum.isZero() && sum.e < largest - CANCELLATION_DIGITS) {
    return approx(new Num(0), position);
  }
  return approx(sum, position);
}

/** Wert für ans: Handbuch – ans wird mit 13 Stellen gespeichert. UNVERIFIED: OQ-03 – Rundungsart. */
export function forAns(value: Value): Value {
  if (value.kind === 'complex') {
    return { kind: 'complex', re: forAnsReal(value.re), im: forAnsReal(value.im) };
  }
  return forAnsReal(value);
}

function forAnsReal(value: Real): Real {
  return value.kind === 'approx'
    ? { kind: 'approx', v: value.v.toSignificantDigits(ANS_DIGITS, Num.ROUND_HALF_UP) }
    : value;
}

export function subtract(a: Real, b: Real, position = 0): Real {
  return add(a, negate(b, position), position);
}

export function multiply(a: Real, b: Real, position = 0): Real {
  if (a.kind === 'exact' && b.kind === 'exact') {
    const p = a.p + b.p;
    if (p <= 1) {
      return exact(a.n * b.n, a.d * b.d, a.r * b.r, p as 0 | 1, a.shown || b.shown, position);
    }
  }
  if (a.kind === 'surd' || b.kind === 'surd') {
    // Ausmultiplizieren: √r·√s = √(rs); mehr als zwei Glieder → dezimal.
    const x = linear(a);
    const y = linear(b);
    if (x && y) {
      const terms = x.terms.flatMap(([r, c]) => y.terms.map(([s, e]): Term => [r * s, c * e]));
      return linearCombination(terms, x.d * y.d, shownOf(a) || shownOf(b), position);
    }
  }
  return approx(toNum(a).times(toNum(b)), position);
}

export function reciprocal(a: Real, position = 0): Real {
  if (isZero(a)) {
    throw new CalcError(ERR_DIVISION_BY_ZERO, position);
  }
  if (a.kind === 'exact' && a.p === 0) {
    // d / (n·√r) = d·√r / (n·r)
    return exact(a.d, a.n * a.r, a.r, 0, a.shown, position);
  }
  if (a.kind === 'surd') {
    // d / (a√q + b√r) = d·(a√q − b√r) / (a²q − b²r)
    return linearCombination(
      [
        [a.q, a.d * a.a],
        [a.r, -a.d * a.b],
      ],
      a.a * a.a * a.q - a.b * a.b * a.r,
      a.shown,
      position,
    );
  }
  return approx(new Num(1).dividedBy(toNum(a)), position);
}

/**
 * @param divideKey Division mit der Taste ÷: setzt keine exakte Anzeige (Gerät:
 *   1÷4 → 0.25); die Bruchvorlage schon (1/4). UNVERIFIED: OQ-33 – weitere Fälle.
 */
export function divide(a: Real, b: Real, divideKey: boolean, position = 0): Real {
  if (isZero(b)) {
    throw new CalcError(ERR_DIVISION_BY_ZERO, position);
  }
  return withShown(multiply(a, reciprocal(b, position), position), !divideKey);
}

export const ERR_DOMAIN = 'Domain';

/** Ganzzahlige Potenz eines exakten Werts. */
function integerPower(base: Exact | Surd, k: bigint, position: number): Real {
  if (base.kind === 'exact' && base.n === 0n) {
    if (k === 0n) {
      throw new CalcError(ERR_DOMAIN, position);
    }
    if (k < 0n) {
      // UNVERIFIED: OQ-33 – 0 hoch negative Zahl.
      throw new CalcError(ERR_DIVISION_BY_ZERO, position);
    }
    return withShown(integer(0), base.shown);
  }
  if (base.kind === 'exact' && base.p === 1 && abs(k) > 1n) {
    return approx(toNum(base).pow(Number(k)), position);
  }
  const e = abs(k);
  let result: Real = exact(1n, 1n, 1n, 0, base.shown);
  for (let i = 0n; i < e; i++) {
    result = multiply(result, base, position);
    if (result.kind === 'approx') {
      result = approx(toNum(base).pow(Number(e)), position);
      break;
    }
  }
  return k < 0n ? reciprocal(result, position) : result;
}

/** Potenz (C-46). Negative Basis nur mit ganzzahligem Exponenten oder ungeradem Nenner. */
export function power(base: Real, exponent: Real, position = 0): Real {
  const k = asInteger(exponent);
  // Gerät: 2⁻¹ → 1/2, Handbuch: 10⁻² → 1/100 – Potenzen werden exakt angezeigt.
  const shown = true;
  if (k !== null && base.kind === 'exact' && abs(k) <= 1000n) {
    return withShown(integerPower(base, k, position), shown);
  }
  if (k !== null && base.kind === 'surd' && abs(k) <= 64n) {
    // Gerät: Potenzen bleiben exakt, z. B. (1+√2)² = 3+2√2.
    return withShown(integerPower(base, k, position), shown);
  }
  const b = toNum(base);
  const e = toNum(exponent);
  if (b.isZero()) {
    if (e.isZero()) {
      throw new CalcError(ERR_DOMAIN, position);
    }
    if (e.isNegative()) {
      throw new CalcError(ERR_DIVISION_BY_ZERO, position);
    }
    return withShown(integer(0), shown);
  }
  if (b.isNegative()) {
    if (k !== null) {
      return withShown(approx(b.pow(e), position), shown);
    }
    if (exponent.kind === 'exact' && exponent.r === 1n && exponent.p === 0 && exponent.d % 2n === 1n) {
      const magnitude = b.abs().pow(e);
      return withShown(approx(exponent.n % 2n === 0n ? magnitude : magnitude.negated(), position), shown);
    }
    throw new CalcError(ERR_DOMAIN, position);
  }
  return withShown(approx(b.pow(e), position), shown);
}

/** Ganzzahlige k-te Wurzel von x ≥ 0, falls exakt. */
function exactRoot(x: bigint, k: bigint): bigint | null {
  if (x < 2n) {
    return x;
  }
  const guess = BigInt(Math.round(Number(x) ** (1 / Number(k))));
  for (const candidate of [guess - 1n, guess, guess + 1n]) {
    if (candidate >= 0n && candidate ** k === x) {
      return candidate;
    }
  }
  return null;
}

export function squareRoot(x: Real, position = 0): Real {
  if (isNegative(x)) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  if (x.kind === 'exact' && x.r === 1n && x.p === 0) {
    // √(n/d) = √(n·d)/d
    return exact(1n, x.d, x.n * x.d, 0, true, position);
  }
  return approx(toNum(x).sqrt(), position);
}

/**
 * n-te Wurzel (Handbuch): x ≥ 0 oder ungerader ganzzahliger Wurzelexponent;
 * Wurzelexponent 0 ist nicht definiert.
 */
export function nthRoot(index: Real, x: Real, position = 0): Real {
  const k = asInteger(index);
  const shown = true;
  if (isZero(index)) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  const negative = isNegative(x);
  if (negative && (k === null || k % 2n === 0n)) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  if (k === 2n) {
    return squareRoot(x, position);
  }
  if (k !== null && k > 0n && x.kind === 'exact' && x.r === 1n && x.p === 0) {
    const num = exactRoot(abs(x.n), k);
    const den = exactRoot(x.d, k);
    if (num !== null && den !== null) {
      return exact(negative ? -num : num, den, 1n, 0, shown, position);
    }
  }
  const magnitude = toNum(x).abs().pow(new Num(1).dividedBy(toNum(index)));
  return withShown(approx(negative ? magnitude.negated() : magnitude, position), shown);
}

/**
 * Bruch zu einem Dezimalwert (◄►≈, f◄►d), über Kettenbruch-Näherungen mit
 * Nenner ≤ `maxDenominator`, der auf 12 gültige Stellen mit dem Wert übereinstimmt.
 * `null`, wenn es keinen solchen Bruch gibt. UNVERIFIED: OQ-34, OQ-35.
 */
export function rationalize(value: Real, maxDenominator: bigint): Exact | null {
  if (value.kind === 'exact') {
    return value.r === 1n && value.p === 0 ? { ...value, shown: true } : null;
  }
  if (value.kind === 'surd') {
    return null;
  }
  const target = new Wide(value.v.toString());
  if (target.isZero()) {
    return { kind: 'exact', n: 0n, d: 1n, r: 1n, p: 0, shown: true };
  }
  let x = target.abs();
  let [h0, h1, k0, k1] = [0n, 1n, 1n, 0n];
  for (let i = 0; i < 40; i++) {
    const a = BigInt(x.floor().toFixed(0));
    [h0, h1] = [h1, a * h1 + h0];
    [k0, k1] = [k1, a * k1 + k0];
    if (k1 > maxDenominator) {
      return null;
    }
    // Der Bruch muss auf 12 gültige Stellen mit dem Wert übereinstimmen.
    const approximation = new Wide(h1.toString()).dividedBy(k1.toString());
    if (approximation.minus(target.abs()).abs().lessThanOrEqualTo(new Wide(10).pow(target.abs().e - 12))) {
      const sign = target.isNegative() ? -1n : 1n;
      const result = exact(sign * h1, k1, 1n, 0, true);
      return result.kind === 'exact' ? result : null;
    }
    const fraction = x.minus(x.floor());
    if (fraction.isZero()) {
      return null;
    }
    x = new Wide(1).dividedBy(fraction);
  }
  return null;
}

/** Speichern (ans, Variablen): Zustand bleibt serialisierbar. */
export function serialize(value: Value): StoredNumber {
  if (value.kind === 'complex') {
    return `c:${serialize(value.re)};${serialize(value.im)}`;
  }
  if (value.kind === 'surd') {
    return `s:${value.a}/${value.b}/${value.r}/${value.d}/${value.shown ? 1 : 0}/${value.q}`;
  }
  return value.kind === 'exact'
    ? `e:${value.n}/${value.d}/${value.r}/${value.p}/${value.shown ? 1 : 0}`
    : `a:${value.v.toString()}`;
}

export function deserialize(text: StoredNumber): Value {
  if (text.startsWith('c:')) {
    const [re = '0', im = '0'] = text.slice(2).split(';');
    return { kind: 'complex', re: deserializeReal(re), im: deserializeReal(im) };
  }
  return deserializeReal(text);
}

export function deserializeReal(text: StoredNumber): Real {
  if (text.startsWith('s:')) {
    // Ältere Speicherstände ohne q: rationaler Teil (q = 1).
    const [a = '0', b = '0', r = '2', d = '1', shown = '0', q = '1'] = text.slice(2).split('/');
    return { kind: 'surd', a: BigInt(a), q: BigInt(q), b: BigInt(b), r: BigInt(r), d: BigInt(d), shown: shown === '1' };
  }
  if (text.startsWith('e:')) {
    const [n = '0', d = '1', r = '1', p = '0', shown = '0'] = text.slice(2).split('/');
    return { kind: 'exact', n: BigInt(n), d: BigInt(d), r: BigInt(r), p: p === '1' ? 1 : 0, shown: shown === '1' };
  }
  const plain = text.startsWith('a:') ? text.slice(2) : text;
  const v = new Num(plain);
  if (!text.startsWith('a:') && v.isInteger() && v.abs().lessThan(1e15)) {
    return integer(BigInt(v.toFixed(0)));
  }
  return { kind: 'approx', v };
}
