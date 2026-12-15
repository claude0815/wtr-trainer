import {
  ERR_DOMAIN,
  add,
  approx,
  divide,
  exact,
  integer,
  isNegative,
  isZero,
  multiply,
  negate,
  power,
  reciprocal,
  squareRoot,
  subtract,
  withShown,
  type Real,
  type Value,
} from './exact';
import { CalcError } from './numbers';

/**
 * Rechnen mit komplexen Zahlen (SPEC 4.8, Handbuch „Komplexe Zahlen“).
 *
 * Gesichert (Handbuch): +, −, ×, ÷, Betrag, Kehrwert, zweite und dritte Potenz,
 * Konjugation; real( und imag( liefern reelle Zahlen; im Modus a+bi ergibt die
 * Wurzel einer negativen Zahl eine komplexe Zahl; im Modus REAL erscheinen
 * komplexe Ergebnisse nur, wenn komplexe Zahlen eingegeben werden.
 */

/** Gerät (Sitzung C): Meldung bei Funktionen, die keine komplexen Argumente annehmen (sin(i)). */
export const ERR_DATA_TYPE = 'Invalid data type';

const ZERO = integer(0);

export function isReal(value: Value): value is Real {
  return value.kind !== 'complex';
}

/** a+bi; ein Imaginärteil 0 ergibt eine reelle Zahl. */
export function complex(re: Real, im: Real): Value {
  return isZero(im) ? re : { kind: 'complex', re, im };
}

/** Reeller Wert oder Fehler (Funktionen ohne komplexe Argumente). */
export function realOf(value: Value, position = 0): Real {
  if (value.kind === 'complex') {
    throw new CalcError(ERR_DATA_TYPE, position);
  }
  return value;
}

function parts(value: Value): { re: Real; im: Real } {
  return value.kind === 'complex' ? { re: value.re, im: value.im } : { re: value, im: ZERO };
}

export function valueAdd(a: Value, b: Value, position = 0): Value {
  if (isReal(a) && isReal(b)) {
    return add(a, b, position);
  }
  const x = parts(a);
  const y = parts(b);
  return complex(add(x.re, y.re, position), add(x.im, y.im, position));
}

export function valueNegate(a: Value, position = 0): Value {
  if (isReal(a)) {
    return negate(a, position);
  }
  return complex(negate(a.re, position), negate(a.im, position));
}

export function valueSubtract(a: Value, b: Value, position = 0): Value {
  if (isReal(a) && isReal(b)) {
    return subtract(a, b, position);
  }
  return valueAdd(a, valueNegate(b, position), position);
}

export function valueMultiply(a: Value, b: Value, position = 0): Value {
  if (isReal(a) && isReal(b)) {
    return multiply(a, b, position);
  }
  const x = parts(a);
  const y = parts(b);
  return complex(
    subtract(multiply(x.re, y.re, position), multiply(x.im, y.im, position), position),
    add(multiply(x.re, y.im, position), multiply(x.im, y.re, position), position),
  );
}

/** Division; `divideKey` wie bei reellen Zahlen (÷ setzt keine exakte Anzeige). */
export function valueDivide(a: Value, b: Value, divideKey: boolean, position = 0): Value {
  if (isReal(a) && isReal(b)) {
    return divide(a, b, divideKey, position);
  }
  const x = parts(a);
  const y = parts(b);
  // (a+bi)/(c+di) = ((ac+bd) + (bc−ad)i) / (c²+d²)
  const norm = add(multiply(y.re, y.re, position), multiply(y.im, y.im, position), position);
  const re = add(multiply(x.re, y.re, position), multiply(x.im, y.im, position), position);
  const im = subtract(multiply(x.im, y.re, position), multiply(x.re, y.im, position), position);
  return complex(divide(re, norm, divideKey, position), divide(im, norm, divideKey, position));
}

export function valueReciprocal(a: Value, position = 0): Value {
  return isReal(a) ? reciprocal(a, position) : valueDivide(exact(1n, 1n, 1n, 0, true), a, false, position);
}

/** Potenz; komplexe Basis nur mit ganzzahligem Exponenten (Handbuch: 2. und 3. Potenz). */
export function valuePower(base: Value, exponent: Value, position = 0): Value {
  if (isReal(base) && isReal(exponent)) {
    return power(base, exponent, position);
  }
  const k = realOf(exponent, position);
  // UNVERIFIED: OQ-45 – komplexe Basis mit nicht ganzzahligem Exponenten.
  if (k.kind !== 'exact' || k.d !== 1n || k.r !== 1n || k.p !== 0 || (k.n < 0n ? -k.n : k.n) > 64n) {
    throw new CalcError(ERR_DATA_TYPE, position);
  }
  let result: Value = exact(1n, 1n, 1n, 0, true);
  const count = k.n < 0n ? -k.n : k.n;
  for (let i = 0n; i < count; i++) {
    result = valueMultiply(result, base, position);
  }
  return k.n < 0n ? valueReciprocal(result, position) : withShownValue(result);
}

function withShownValue(value: Value): Value {
  return isReal(value) ? withShown(value, true) : complex(withShown(value.re, true), withShown(value.im, true));
}

/** Quadratwurzel; negative Zahl im Modus a+bi → imaginär (Handbuch). */
export function valueSquareRoot(x: Value, complexMode: boolean, position = 0): Value {
  const real = realOf(x, position);
  if (isNegative(real)) {
    if (!complexMode) {
      throw new CalcError(ERR_DOMAIN, position);
    }
    return complex(integer(0), squareRoot(negate(real, position), position));
  }
  return squareRoot(real, position);
}

export function realAbs(x: Real, position = 0): Real {
  if (x.kind === 'exact') {
    return x.n < 0n ? { ...x, n: -x.n } : x;
  }
  if (x.kind === 'surd') {
    return isNegative(x) ? negate(x, position) : x;
  }
  return approx(x.v.abs(), position);
}

/** Betrag; bei komplexen Zahlen √(a²+b²). */
export function valueAbs(x: Value, position = 0): Value {
  if (isReal(x)) {
    return realAbs(x, position);
  }
  const square = add(multiply(x.re, x.re, position), multiply(x.im, x.im, position), position);
  return squareRoot(square, position);
}

export function conjugate(x: Value, position = 0): Value {
  return isReal(x) ? x : complex(x.re, negate(x.im, position));
}

export function realPart(x: Value): Value {
  return isReal(x) ? x : x.re;
}

export function imaginaryPart(x: Value): Value {
  return isReal(x) ? ZERO : x.im;
}
