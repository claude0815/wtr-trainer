import Decimal from 'decimal.js';
import {
  ERR_DOMAIN,
  PI_VALUE,
  approx,
  asInteger,
  divide,
  exact,
  linearCombination,
  integer,
  isNegative,
  isZero,
  negate,
  plain,
  power,
  toNum,
  type Exact,
  type Real,
} from './exact';
import type { AngleMode } from './modes';
import { CalcError, ERR_DIVISION_BY_ZERO, INTERNAL_DIGITS, Num } from './numbers';

/**
 * Funktionen des Hauptbildschirms (SPEC 4.8): Trigonometrie mit Winkelmodus,
 * Hyperbelfunktionen, Logarithmen, Exponentialfunktionen, Fakultät, nCr,
 * NUM-Menü und Zufallszahlen.
 *
 * Gesichert (Handbuch-Abbildungen): sin(30) → 1/2, tan(45) → 1, tan⁻¹(1) → 45,
 * 5cos(60) → 5/2 (Grad); sin(π/6) → 1/2, tan(π/4) → 1, tan⁻¹(1) → π/4,
 * 5cos(π/4) → 5√2/2 (Bogenmaß); tan⁻¹(7/3) → 66.8 (FIX 1); sinh(5)+2 → 76.20321058,
 * sinh⁻¹(5)+2 → 4.312438341; log(1) → 0; ln(5)·2; 10^(log 2) → 2; log(10⁵) → 5;
 * 4! → 24, 52 nCr 5 → 2598960; round(1.245,1) → 1.2, round(1.255,1) → 1.3;
 * iPart(4.9) → 4, fPart(4.9) → 0.9, int(⁻5.6) → ⁻6; mod(17,12) → 5.
 */

const Wide = Decimal.clone({ precision: 34, rounding: Decimal.ROUND_HALF_EVEN });
type Wide = InstanceType<typeof Wide>;

/** Handbuch: e ≈ 2,718281828459 für Berechnungen. */
export const E_VALUE = '2.718281828459';

const WIDE_PI = new Wide(PI_VALUE);

function wide(x: Real): Wide {
  return new Wide(toNum(x).toString());
}

/** Ergebnis einer Näherungsrechnung auf 16 Stellen (abgeschnitten wie beim Rechnen). */
function fromWide(value: Wide, position: number): Real {
  if (!value.isFinite()) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  return approx(new Num(value.toSignificantDigits(INTERNAL_DIGITS, Decimal.ROUND_DOWN).toString()), position);
}

// ---------------------------------------------------------------------------
// Trigonometrie
// ---------------------------------------------------------------------------

export type TrigFunction = 'sin' | 'cos' | 'tan';
export type InverseTrigFunction = 'asin' | 'acos' | 'atan';

/** Vierundzwanzigstel einer vollen Umdrehung (15°): k, wenn der Winkel ein ganzes Vielfaches ist. */
function turn24(value: Real, angle: AngleMode): bigint | null {
  const x = plain(value);
  if (x.kind === 'exact') {
    if (x.r !== 1n) {
      return null;
    }
    // Grad: 24·n/(360·d); Neugrad: 24·n/(400·d); Bogenmaß mit π: 24·n/(2·d).
    let num: bigint;
    let den: bigint;
    if (angle === 'RADIAN') {
      if (x.p === 0) {
        return x.n === 0n ? 0n : null;
      }
      [num, den] = [12n * x.n, x.d];
    } else if (x.p === 1) {
      return null;
    } else if (angle === 'DEGREE') {
      [num, den] = [x.n, 15n * x.d];
    } else {
      [num, den] = [3n * x.n, 50n * x.d];
    }
    return num % den === 0n ? num / den : null;
  }
  if (angle === 'RADIAN') {
    return x.v.isZero() ? 0n : null;
  }
  const scaled = angle === 'DEGREE' ? x.v.dividedBy(15) : x.v.times(3).dividedBy(50);
  // Nur bei ganzen Vielfachen (exakte Dezimalrechnung, keine Rundung).
  return scaled.isInteger() && x.v.abs().lessThan(1e15) ? BigInt(scaled.toFixed(0)) : null;
}

const HALF = exact(1n, 2n);
const ROOT2_HALF = exact(1n, 2n, 2n);
const ROOT3_HALF = exact(1n, 2n, 3n);
const ONE = integer(1);
const ZERO = integer(0);

/** sin(15°) = (√6−√2)/4 (Gerät, Sitzung E), sin(75°) = (√6+√2)/4. */
const SIN15 = linearCombination(
  [
    [6n, 1n],
    [2n, -1n],
  ],
  4n,
);
const SIN75 = linearCombination(
  [
    [6n, 1n],
    [2n, 1n],
  ],
  4n,
);

/**
 * sin bei Vielfachen von 15° (in Vierundzwanzigsteln einer Umdrehung).
 * Gerät (Sitzung E): sin(15) → (√6−√2)/4, cos(75) → (√6−√2)/4, tan(15) → 2−√3;
 * sin(18) bleibt dezimal.
 */
const SIN_TABLE: Readonly<Record<number, Real>> = {
  0: ZERO,
  1: SIN15,
  2: HALF,
  3: ROOT2_HALF,
  4: ROOT3_HALF,
  5: SIN75,
  6: ONE,
  7: SIN75,
  8: ROOT3_HALF,
  9: ROOT2_HALF,
  10: HALF,
  11: SIN15,
  12: ZERO,
};

function sinOf24(k: bigint): Real | undefined {
  const m = Number(((k % 24n) + 24n) % 24n);
  const value = SIN_TABLE[m];
  if (value !== undefined) {
    return value;
  }
  const mirrored = SIN_TABLE[m - 12];
  return mirrored === undefined ? undefined : negateReal(mirrored);
}

function negateReal(x: Real): Real {
  return negate(x);
}

function shownExact(x: Real): Real {
  return x.kind === 'approx' ? x : { ...x, shown: true };
}

/** Winkel im eingestellten Maß → Bogenmaß (π für Berechnungen laut Handbuch). */
function toRadians(x: Real, angle: AngleMode): Wide {
  const value = wide(x);
  switch (angle) {
    case 'RADIAN':
      return value;
    case 'DEGREE':
      return value.times(WIDE_PI).dividedBy(180);
    case 'GRADIAN':
      return value.times(WIDE_PI).dividedBy(200);
  }
}

function fromRadians(value: Wide, angle: AngleMode): Wide {
  switch (angle) {
    case 'RADIAN':
      return value;
    case 'DEGREE':
      return value.times(180).dividedBy(WIDE_PI);
    case 'GRADIAN':
      return value.times(200).dividedBy(WIDE_PI);
  }
}

/**
 * sin, cos, tan. Exakte Werte bei Vielfachen von 15° (bzw. π/12),
 * wenn das Argument exakt ist; tan(90°) usw. → Domain (Handbuch).
 */
export function trig(fn: TrigFunction, x: Real, angle: AngleMode, position = 0): Real {
  const k = turn24(x, angle);
  if (k !== null) {
    const sin = sinOf24(k);
    const cos = sinOf24(k + 6n);
    if (sin !== undefined && cos !== undefined) {
      let result: Real;
      if (fn === 'sin') {
        result = sin;
      } else if (fn === 'cos') {
        result = cos;
      } else {
        if (isZero(cos)) {
          throw new CalcError(ERR_DOMAIN, position);
        }
        result = divide(sin, cos, false, position);
      }
      return x.kind === 'exact' ? shownExact(result) : approx(toNum(result), position);
    }
  }
  const radians = toRadians(x, angle);
  switch (fn) {
    case 'sin':
      return fromWide(radians.sin(), position);
    case 'cos':
      return fromWide(radians.cos(), position);
    case 'tan':
      return fromWide(radians.tan(), position);
  }
}

/** Exakte Umkehrwerte: Argument → Winkel in Vierundzwanzigsteln einer Umdrehung. */
const ASIN_TABLE: Readonly<Record<string, number>> = {
  '0/1/1': 0,
  '1/2/1': 2,
  '1/2/2': 3,
  '1/2/3': 4,
  '1/1/1': 6,
};
const ATAN_TABLE: Readonly<Record<string, number>> = {
  '0/1/1': 0,
  '1/3/3': 2,
  '1/1/1': 3,
  '1/1/3': 4,
};

function lookup(table: Readonly<Record<string, number>>, x: Exact): number | undefined {
  if (x.p !== 0) {
    return undefined;
  }
  const key = `${x.n < 0n ? -x.n : x.n}/${x.d}/${x.r}`;
  const k = table[key];
  return k === undefined ? undefined : x.n < 0n ? -k : k;
}

/** Winkel aus Vierundzwanzigsteln einer Umdrehung im eingestellten Maß (exakt). */
function angleOf24(k: number, angle: AngleMode, position: number): Real {
  switch (angle) {
    case 'DEGREE':
      return exact(BigInt(15 * k), 1n, 1n, 0, true, position);
    case 'RADIAN':
      return exact(BigInt(k), 12n, 1n, 1, true, position);
    case 'GRADIAN':
      return exact(BigInt(50 * k), 3n, 1n, 0, true, position);
  }
}

export function inverseTrig(fn: InverseTrigFunction, x: Real, angle: AngleMode, position = 0): Real {
  const value = toNum(x);
  if (fn !== 'atan' && value.abs().greaterThan(1)) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  if (x.kind === 'exact') {
    const k = lookup(fn === 'atan' ? ATAN_TABLE : ASIN_TABLE, x);
    if (k !== undefined) {
      return angleOf24(fn === 'acos' ? 6 - k : k, angle, position);
    }
  }
  const w = wide(x);
  const radians = fn === 'asin' ? w.asin() : fn === 'acos' ? w.acos() : w.atan();
  return fromWide(fromRadians(radians, angle), position);
}

export type HyperbolicFunction = 'sinh' | 'cosh' | 'tanh' | 'asinh' | 'acosh' | 'atanh';

/** Hyperbelfunktionen; der Winkelmodus spielt keine Rolle (Handbuch). */
export function hyperbolic(fn: HyperbolicFunction, x: Real, position = 0): Real {
  const w = wide(x);
  if (isZero(x) && fn !== 'cosh' && fn !== 'acosh') {
    return ZERO;
  }
  switch (fn) {
    case 'sinh':
      return fromWide(w.sinh(), position);
    case 'cosh':
      return isZero(x) ? ONE : fromWide(w.cosh(), position);
    case 'tanh':
      return fromWide(w.tanh(), position);
    case 'asinh':
      return fromWide(w.asinh(), position);
    case 'acosh':
      // Gerät (Sitzung C): cosh⁻¹(0.5) → Domain.
      if (w.lessThan(1)) {
        throw new CalcError(ERR_DOMAIN, position);
      }
      return w.equals(1) ? ZERO : fromWide(w.acosh(), position);
    case 'atanh':
      if (w.abs().greaterThanOrEqualTo(1)) {
        throw new CalcError(ERR_DOMAIN, position);
      }
      return fromWide(w.atanh(), position);
  }
}

// ---------------------------------------------------------------------------
// Logarithmen und Exponentialfunktionen
// ---------------------------------------------------------------------------

/** Exakte ganzzahlige Potenz: k mit base^k = x, sonst `null`. */
function exactLog(x: Real, base: bigint): bigint | null {
  if (x.kind !== 'exact' || x.r !== 1n || x.p !== 0 || x.n <= 0n) {
    return null;
  }
  const [num, den, sign] = x.d === 1n ? [x.n, 1n, 1n] : x.n === 1n ? [x.d, 1n, -1n] : [0n, 0n, 0n];
  if (den !== 1n || num < 1n) {
    return null;
  }
  let k = 0n;
  let value = num;
  while (value % base === 0n) {
    value /= base;
    k++;
  }
  return value === 1n ? sign * k : null;
}

function requirePositive(x: Real, position: number): void {
  // Handbuch: log, ln, logBASE mit x ≤ 0 → Domain.
  if (isZero(x) || isNegative(x)) {
    throw new CalcError(ERR_DOMAIN, position);
  }
}

export function ln(x: Real, position = 0): Real {
  requirePositive(x, position);
  if (x.kind === 'exact' && x.n === 1n && x.d === 1n && x.r === 1n && x.p === 0) {
    return ZERO;
  }
  return fromWide(wide(x).ln(), position);
}

export function log10(x: Real, position = 0): Real {
  requirePositive(x, position);
  const k = exactLog(x, 10n);
  if (k !== null) {
    return integer(k);
  }
  return fromWide(wide(x).log(10), position);
}

/**
 * logBASE (Gerät: log₃(9) = 2; Basis 1 → Division by 0).
 * UNVERIFIED: OQ-44 – Basis ≤ 0.
 */
export function logBase(x: Real, base: Real, position = 0): Real {
  requirePositive(x, position);
  requirePositive(base, position);
  const plainBase = plain(base);
  if (plainBase.kind === 'exact' ? plainBase.n === plainBase.d && plainBase.r === 1n && plainBase.p === 0 : plainBase.v.equals(1)) {
    throw new CalcError(ERR_DIVISION_BY_ZERO, position);
  }
  const b = asInteger(base);
  if (b !== null && b > 1n && base.kind === 'exact') {
    const k = exactLog(x, b);
    if (k !== null) {
      return integer(k);
    }
  }
  return fromWide(wide(x).ln().dividedBy(wide(base).ln()), position);
}

export function expE(x: Real, position = 0): Real {
  if (isZero(x)) {
    return ONE;
  }
  const exponent = wide(x);
  // Schutz vor riesigen Zwischenwerten: e^231 > 1ᴇ100.
  if (exponent.greaterThan(240)) {
    return approx(new Num('1e1000'), position);
  }
  if (exponent.lessThan(-240)) {
    return ZERO;
  }
  return fromWide(exponent.exp(), position);
}

/** 10^x wie die Potenz (Handbuch: 10⁻² → 1/100). */
export function pow10(x: Real, position = 0): Real {
  return power(integer(10), x, position);
}

/** Wert der Konstanten e für Berechnungen. */
export function eulerValue(): Real {
  return approx(new Num(E_VALUE));
}

// ---------------------------------------------------------------------------
// Wahrscheinlichkeit
// ---------------------------------------------------------------------------

/** Handbuch: n! für ganze Zahlen 0 ≤ n ≤ 69, sonst Domain. */
export const MAX_FACTORIAL = 69n;

function nonNegativeInteger(x: Real, position: number): bigint {
  const n = asInteger(x);
  if (n === null || n < 0n) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  return n;
}

export function factorial(x: Real, position = 0): Real {
  const n = nonNegativeInteger(x, position);
  if (n > MAX_FACTORIAL) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  let result = 1n;
  for (let i = 2n; i <= n; i++) {
    result *= i;
  }
  return exact(result, 1n, 1n, 0, false, position);
}

/** Handbuch: n und r ganze Zahlen ≥ 0. Gerät (Sitzung C): 3 nCr 5 → 0. */
export function nCr(nValue: Real, rValue: Real, position = 0): Real {
  const n = nonNegativeInteger(nValue, position);
  const r = nonNegativeInteger(rValue, position);
  if (r > n) {
    return ZERO;
  }
  const k = r < n - r ? r : n - r;
  let result = 1n;
  for (let i = 1n; i <= k; i++) {
    result = (result * (n - k + i)) / i;
  }
  return exact(result, 1n, 1n, 0, false, position);
}

// ---------------------------------------------------------------------------
// NUM-Menü
// ---------------------------------------------------------------------------

function isRational(x: Real): x is Exact {
  return x.kind === 'exact' && x.r === 1n && x.p === 0;
}

function floorDiv(n: bigint, d: bigint): bigint {
  const q = n / d;
  return n % d !== 0n && n < 0n !== d < 0n ? q - 1n : q;
}

/** Ganzzahliger Teil (zur Null hin). */
export function iPart(x: Real, position = 0): Real {
  if (isRational(x)) {
    return integer(x.n / x.d);
  }
  return approx(toNum(x).trunc(), position);
}

/** Nachkommateil, Vorzeichen wie die Zahl. */
export function fPart(x: Real, position = 0): Real {
  if (isRational(x)) {
    return exact(x.n % x.d, x.d, 1n, 0, x.shown, position);
  }
  const value = toNum(x);
  return approx(value.minus(value.trunc()), position);
}

/** Größte ganze Zahl ≤ x. */
export function intPart(x: Real, position = 0): Real {
  if (isRational(x)) {
    return integer(floorDiv(x.n, x.d));
  }
  return approx(toNum(x).floor(), position);
}

/**
 * mod(Dividend, Divisor): Rest der ganzzahligen Division. Gerät (Sitzung C):
 * nur ganze Zahlen, Dividend ≥ 0, Divisor ≥ 1 – mod(⁻7,3), mod(7.5,2), mod(7,⁻3)
 * und mod(5,0) ergeben Domain.
 */
export function mod(a: Real, b: Real, position = 0): Real {
  const dividend = asInteger(a);
  const divisor = asInteger(b);
  if (dividend === null || divisor === null || dividend < 0n || divisor < 1n) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  return integer(dividend % divisor);
}

/**
 * round(Wert, Stellen): kaufmännisch auf die angegebenen Nachkommastellen.
 * Gerät (Sitzung C): round(1.5,10) → Domain. UNVERIFIED: OQ-44 – negative Stellenzahl.
 */
export function round(x: Real, places: Real, position = 0): Real {
  const digits = asInteger(places);
  if (digits === null || digits < 0n || digits > 9n) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  const value = new Wide(toNum(x).toString()).toDecimalPlaces(Number(digits), Decimal.ROUND_HALF_UP);
  return approx(new Num(value.toString()), position);
}

// ---------------------------------------------------------------------------
// Zufallszahlen (C-72)
// ---------------------------------------------------------------------------

/**
 * Zufallsgenerator: lineare Kongruenz mit Modul 2147483563 und Faktor 40014.
 * Handbuch-Abbildung: 5→rand, rand → 0.000093165, randint(3,5) → 5. Das passt
 * genau zu „Startwert s, jede Zahl s := 40014·s mod 2147483563, Ergebnis s/2147483563“.
 * Gerät (Sitzung C): Nach dem Zurücksetzen liefert rand jedes Mal eine andere Zahl –
 * den Startwert setzt dann die Oberfläche (`withRandomSeed` in src/core/state.ts).
 * UNVERIFIED: OQ-46 – Startwert 0.
 */
export const RANDOM_MODULUS = 2147483563;
export const RANDOM_MULTIPLIER = 40014;
/** UNVERIFIED: OQ-46 – Ersatz für den Startwert 0. */
export const RANDOM_ZERO_SEED = 12345;

export interface RandomSource {
  seed: number;
}

/** Startwert aus `n→rand` (Handbuch: ganze Zahl ≥ 0). */
export function seedFrom(x: Real, position = 0): number {
  const n = nonNegativeInteger(x, position);
  const seed = Number(n % BigInt(RANDOM_MODULUS));
  return seed === 0 ? RANDOM_ZERO_SEED : seed;
}

export function nextRandom(source: RandomSource): Real {
  source.seed = (source.seed * RANDOM_MULTIPLIER) % RANDOM_MODULUS;
  return approx(new Num(source.seed).dividedBy(RANDOM_MODULUS));
}

/** randint(A, B): ganze Zahl A ≤ n ≤ B. UNVERIFIED: OQ-46 – A > B, nicht ganzzahlige Grenzen. */
export function randomInteger(source: RandomSource, a: Real, b: Real, position = 0): Real {
  const x = asInteger(a);
  const y = asInteger(b);
  if (x === null || y === null) {
    throw new CalcError(ERR_DOMAIN, position);
  }
  const [low, high] = x <= y ? [x, y] : [y, x];
  const u = toNum(nextRandom(source));
  const span = new Num((high - low + 1n).toString());
  return integer(low + BigInt(u.times(span).floor().toFixed(0)));
}

