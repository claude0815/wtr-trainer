import Decimal from 'decimal.js';

/**
 * Dezimalarithmetik des Rechners (SPEC C-02, C-04).
 *
 * Gerät (Sitzung A): Gerechnet wird mit 16 Stellen, abgeschnitten – 2÷3 ist intern
 * 0.6666666666666666 (2÷3−0.666666666 → 6.666666ᴇ⁻10, −0.6666666666 → 6.66666ᴇ⁻11,
 * −0.66666666666 → 6.6666ᴇ⁻12). Handbuch: `ans` wird mit 13 Stellen gespeichert.
 * Gerät: 9ᴇ99×10 → Overflow, 1ᴇ⁻99÷10 → 0.
 * UNVERIFIED: OQ-03 – Abschneiden auch bei ×, +, −; Rundung von ans.
 */

export const INTERNAL_DIGITS = 16;
export const ANS_DIGITS = 13;
/** Beträge ab 1ᴇ100 ergeben „Overflow“ (Gerät: 9ᴇ99×10). */
export const OVERFLOW_EXPONENT = 100;
/** Beträge unter 1ᴇ⁻99 werden zu 0 (Gerät: 1ᴇ⁻99÷10 → 0). */
export const UNDERFLOW_EXPONENT = -99;
/**
 * Auslöschung: Ist eine Summe kleiner als 10^(e−11), e = Zehnerexponent des
 * größeren Summanden, wird sie zu 0 (Gerät: 1−0.9999999999 → 1ᴇ⁻10,
 * 1−0.999999999999 → 0; 2÷3−0.66666666666 → 6.6666ᴇ⁻12, mit zwölf Sechsen → 0).
 * UNVERIFIED: OQ-03 – genaue Schwelle zwischen den gemessenen Fällen.
 */
export const CANCELLATION_DIGITS = 11;

export const Num = Decimal.clone({
  precision: INTERNAL_DIGITS,
  rounding: Decimal.ROUND_DOWN,
  toExpNeg: -1000,
  toExpPos: 1000,
});
export type Num = InstanceType<typeof Num>;

export class CalcError extends Error {
  constructor(
    /** Meldung wörtlich wie am Gerät (C-131). */
    readonly display: string,
    /** Position in der Eingabe (Token-Index), an die der Cursor nach [clear] springt. */
    readonly position = 0,
  ) {
    super(display);
    this.name = 'CalcError';
  }
}

export const ERR_SYNTAX = 'Syntax';
export const ERR_DIVISION_BY_ZERO = 'Division by 0';
export const ERR_OVERFLOW = 'Overflow';
export const ERR_TOO_LONG = 'Expression is too long';
/** Handbuch: falsche Anzahl von Argumenten, bei sum/prod untere Grenze über der oberen. */
export const ERR_ARGUMENT = 'Argument';

/** Schneidet auf die interne Genauigkeit ab und prüft den Zahlenbereich. */
export function checkRange(value: Num, position = 0): Num {
  const rounded = new Num(value).toSignificantDigits(INTERNAL_DIGITS, Num.ROUND_DOWN);
  if (!rounded.isFinite()) {
    throw new CalcError(ERR_OVERFLOW, position);
  }
  if (rounded.isZero()) {
    return new Num(0);
  }
  const exponent = rounded.e;
  if (exponent >= OVERFLOW_EXPONENT) {
    throw new CalcError(ERR_OVERFLOW, position);
  }
  if (exponent < UNDERFLOW_EXPONENT) {
    return new Num(0);
  }
  return rounded;
}

/** Gespeicherte Zahl (Zustand bleibt serialisierbar). */
export type StoredNumber = string;

export function toStored(value: Num): StoredNumber {
  return value.toString();
}

export function fromStored(value: StoredNumber): Num {
  return new Num(value);
}
