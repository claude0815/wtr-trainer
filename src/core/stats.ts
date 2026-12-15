import { valueAdd, valueMultiply, realOf, isReal } from './complex';
import { integer, isNegative, type Value } from './exact';
import { CalcError } from './numbers';
import type { StatVarName } from './tokens';

/**
 * Statistik (SPEC 4.11, Handbuch „Statistik und Verteilungen“).
 *
 * Gesichert (Handbuch, Tabelle „Statistikergebnisse“ und Abbildung „1-Var:L1,1“):
 * 1-VAR STATS liefert n, Σx, Σx²; 2-VAR STATS zusätzlich Σy, Σy², Σxy.
 * Häufigkeiten dürfen Dezimalzahlen sein. Keine Regression (C-105).
 * Abweichung von SPEC C-104 (x̄, Sx, σx, Quartile …): Das Handbuch zeigt nur diese
 * Summen; der Mittelwert wird im Beispiel als Σx/n berechnet.
 * Gerät (Sitzung D): keine weiteren Kennzahlen.
 */

export const ERR_STATISTICS = 'Statistics';
export const ERR_DIMENSION = 'Dimension mismatch';
export const ERR_FREQUENCY = 'Frequency: Enter FREQ≥0';
export const ERR_REAL = 'Input must be Real';

export type { StatVarName } from './tokens';
export const ONE_VAR_NAMES: readonly StatVarName[] = ['n', 'Σx', 'Σx²'];
export const TWO_VAR_NAMES: readonly StatVarName[] = ['n', 'Σx', 'Σx²', 'Σy', 'Σy²', 'Σxy'];

export interface StatResult {
  /** Titelzeile der Ergebnisliste, z. B. „1-Var:L1,1“. */
  readonly title: string;
  readonly values: readonly (readonly [StatVarName, Value])[];
}

function real(value: Value): Value {
  if (!isReal(value)) {
    throw new CalcError(ERR_REAL);
  }
  return realOf(value);
}

function frequencies(freq: readonly Value[] | null, length: number): Value[] {
  if (freq === null) {
    return Array.from({ length }, () => integer(1));
  }
  if (freq.length !== length) {
    throw new CalcError(ERR_DIMENSION);
  }
  return freq.map((value) => {
    const f = real(value);
    if (f.kind !== 'complex' && isNegative(f)) {
      throw new CalcError(ERR_FREQUENCY);
    }
    return f;
  });
}

/** @param freq `null` für Häufigkeit ONE. */
export function oneVar(data: readonly Value[], freq: readonly Value[] | null, title: string): StatResult {
  if (data.length === 0) {
    throw new CalcError(ERR_STATISTICS);
  }
  const f = frequencies(freq, data.length);
  let n: Value = integer(0);
  let sx: Value = integer(0);
  let sxx: Value = integer(0);
  data.forEach((raw, i) => {
    const x = real(raw);
    const w = f[i] as Value;
    n = valueAdd(n, w);
    sx = valueAdd(sx, valueMultiply(w, x));
    sxx = valueAdd(sxx, valueMultiply(w, valueMultiply(x, x)));
  });
  return { title, values: [['n', n], ['Σx', sx], ['Σx²', sxx]] };
}

export function twoVar(
  xs: readonly Value[],
  ys: readonly Value[],
  freq: readonly Value[] | null,
  title: string,
): StatResult {
  if (xs.length === 0) {
    throw new CalcError(ERR_STATISTICS);
  }
  if (xs.length !== ys.length) {
    throw new CalcError(ERR_DIMENSION);
  }
  const f = frequencies(freq, xs.length);
  let n: Value = integer(0);
  let sx: Value = integer(0);
  let sxx: Value = integer(0);
  let sy: Value = integer(0);
  let syy: Value = integer(0);
  let sxy: Value = integer(0);
  xs.forEach((rawX, i) => {
    const x = real(rawX);
    const y = real(ys[i] as Value);
    const w = f[i] as Value;
    n = valueAdd(n, w);
    sx = valueAdd(sx, valueMultiply(w, x));
    sxx = valueAdd(sxx, valueMultiply(w, valueMultiply(x, x)));
    sy = valueAdd(sy, valueMultiply(w, y));
    syy = valueAdd(syy, valueMultiply(w, valueMultiply(y, y)));
    sxy = valueAdd(sxy, valueMultiply(w, valueMultiply(x, y)));
  });
  return {
    title,
    values: [
      ['n', n],
      ['Σx', sx],
      ['Σx²', sxx],
      ['Σy', sy],
      ['Σy²', syy],
      ['Σxy', sxy],
    ],
  };
}
