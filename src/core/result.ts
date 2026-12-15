import { asInteger, isNegative, isZero, negate, rationalize, toNum, type Exact, type Real, type Surd, type Value } from './exact';
import type { Item, Row } from './expr';
import { formatNumber } from './format';
import type { Modes } from './modes';
import { numberTextToTokens, type Token } from './tokens';

/**
 * Darstellung eines Ergebnisses (SPEC C-44, C-45, C-50):
 * exakt (Bruch, Wurzelterm, π-Vielfaches) oder dezimal.
 *
 * Gesichert (Handbuch): Brüche werden gekürzt und als unechte Brüche
 * ausgegeben; Ergebnisbrüche stehen übereinander (FORMULAPR), im CLASSIC-Modus
 * mit dickem Bruchstrich in der Zeile. π-Vielfache: „2π“, „144π“, „π/4“ (π im
 * Zähler), „5√2/2“. Komplexe Zahlen als a+bi („5+6i“, „4√10+3√5i“).
 */

export type OutputForm = 'exact' | 'decimal';

/**
 * Grenzen der exakten Darstellung (Gerät): Nenner höchstens 1000 und Betrag
 * unter 1000 (1/1000 Bruch, 1/1001 dezimal; 2999/3 Bruch, 3001/3 dezimal;
 * 1999/2 Bruch, 2001/2 dezimal; 9999/7 dezimal).
 * Radikand nach dem Vereinfachen höchstens 1000 (Gerät: √1001 dezimal, √2000 → 20√5).
 * UNVERIFIED: OQ-34 – Grenze für π-Vielfache (vorläufig Betrag des Zahlenwerts unter 1000).
 */
export const MAX_DENOMINATOR = 1000n;
export const MAX_MAGNITUDE = 1000;
export const MAX_RADICAND = 1000n;

const digitsOf = (n: bigint): Token[] =>
  Array.from(n.toString(), (ch) => ({ kind: 'digit', digit: ch as '0' }));

/** Lässt sich der reelle Wert exakt anzeigen (innerhalb der Grenzen)? */
export function exactDisplayable(value: Real): value is Exact | Surd {
  // UNVERIFIED: OQ-55 – Grenzen für Wurzelsummen (vorläufig wie bei Brüchen).
  return (
    value.kind !== 'approx' &&
    value.d <= MAX_DENOMINATOR &&
    value.r <= MAX_RADICAND &&
    toNum(value).abs().lessThan(MAX_MAGNITUDE)
  );
}

/** Ganze Zahl (dann gibt es keine zweite Darstellung)? */
function isIntegerReal(value: Real): boolean {
  if (value.kind === 'surd') {
    return false;
  }
  return value.kind === 'exact' ? value.d === 1n && value.r === 1n && value.p === 0 : value.v.isInteger();
}

function isInteger(value: Value): boolean {
  return value.kind === 'complex' ? isIntegerReal(value.re) && isIntegerReal(value.im) : isIntegerReal(value);
}

const shownOf = (value: Real): boolean => value.kind !== 'approx' && value.shown;

/** Standard-Darstellung eines Ergebnisses. */
export function defaultForm(value: Value): OutputForm {
  if (isInteger(value)) {
    return 'decimal';
  }
  if (value.kind === 'complex') {
    const { re, im } = value;
    const displayable = (exactDisplayable(re) || isIntegerReal(re)) && (exactDisplayable(im) || isIntegerReal(im));
    return displayable && (shownOf(re) || shownOf(im)) ? 'exact' : 'decimal';
  }
  return exactDisplayable(value) && value.shown ? 'exact' : 'decimal';
}

function toExactReal(value: Real): Real | null {
  if (isIntegerReal(value) || exactDisplayable(value)) {
    return value.kind === 'approx' ? value : { ...value, shown: true };
  }
  const fraction = rationalize(value, MAX_DENOMINATOR);
  return fraction && exactDisplayable(fraction) ? fraction : null;
}

/**
 * Ziel-Darstellung beim Umschalten mit ◄►≈ bzw. ▸f◂▸d. `null`, wenn es keine
 * andere Darstellung gibt. Gerät: 3/4 → 0.75, 1÷3 → 1/3, 0.75 ▸f◂▸d → 3/4.
 */
export function toggledForm(value: Value, current: OutputForm): { value: Value; form: OutputForm } | null {
  if (isInteger(value)) {
    return null;
  }
  if (current === 'exact') {
    return { value, form: 'decimal' };
  }
  if (value.kind === 'complex') {
    const re = toExactReal(value.re);
    const im = toExactReal(value.im);
    return re && im ? { value: { kind: 'complex', re, im }, form: 'exact' } : null;
  }
  const switched = toExactReal(value);
  return switched ? { value: switched, form: 'exact' } : null;
}

/** Exakter Wert als Zeile: Vorzeichen, Bruch mit Koeffizient, Wurzel und π. */
function exactRow(value: Exact, classic: boolean): Row {
  const negative = value.n < 0n;
  const coefficient = negative ? -value.n : value.n;
  const numerator: Item[] = [];
  const bare = value.r === 1n && value.p === 0;
  if (coefficient !== 1n || bare) {
    numerator.push(...digitsOf(coefficient));
  }
  if (value.r !== 1n) {
    if (classic) {
      numerator.push({ kind: 'sqrtfn' }, ...digitsOf(value.r), { kind: 'rparen' });
    } else {
      numerator.push({ kind: 'sqrt', arg: digitsOf(value.r) });
    }
  }
  if (value.p === 1) {
    numerator.push({ kind: 'pi' });
  }
  const sign: Item[] = negative ? [{ kind: 'neg' }] : [];
  if (value.d === 1n) {
    return [...sign, ...numerator];
  }
  if (classic) {
    return [...sign, ...numerator, { kind: 'fracbar' }, ...digitsOf(value.d)];
  }
  return [...sign, { kind: 'frac', num: numerator, den: digitsOf(value.d) }];
}

function realRow(value: Real, form: OutputForm, modes: Modes): Row {
  if (form === 'decimal' || !exactDisplayable(value) || isIntegerReal(value)) {
    return numberTextToTokens(formatNumber(toNum(value), modes));
  }
  return value.kind === 'surd' ? surdRow(value, modes.display === 'CLASSIC') : exactRow(value, modes.display === 'CLASSIC');
}

/**
 * Wurzelsumme als Bruch mit beiden Gliedern im Zähler. Reihenfolge (Gerät,
 * Sitzung D/E): rationaler Teil zuerst, sonst die größere Wurzel zuerst –
 * „(1+2√3)/2“, „3+√2“, „√3+√2“, „√3+3√2“, „⁻√3+√2“, „(√6−√2)/4“, „2−√3“.
 * UNVERIFIED: OQ-55 – Darstellung im CLASSIC-Modus.
 */
function surdRow(value: Surd, classic: boolean): Row {
  const terms: readonly (readonly [bigint, bigint])[] =
    value.q === 1n
      ? [
          [value.q, value.a],
          [value.r, value.b],
        ]
      : [
          [value.r, value.b],
          [value.q, value.a],
        ];
  const numerator: Item[] = [];
  terms.forEach(([radicand, coefficient], index) => {
    const negative = coefficient < 0n;
    if (index === 0) {
      if (negative) {
        numerator.push({ kind: 'neg' });
      }
    } else {
      numerator.push({ kind: 'op', op: negative ? '-' : '+' });
    }
    const magnitude = negative ? -coefficient : coefficient;
    if (radicand === 1n) {
      numerator.push(...digitsOf(magnitude));
      return;
    }
    if (magnitude !== 1n) {
      numerator.push(...digitsOf(magnitude));
    }
    if (classic) {
      numerator.push({ kind: 'sqrtfn' }, ...digitsOf(radicand), { kind: 'rparen' });
    } else {
      numerator.push({ kind: 'sqrt', arg: digitsOf(radicand) });
    }
  });
  if (value.d === 1n) {
    return numerator;
  }
  if (classic) {
    return [{ kind: 'lparen' }, ...numerator, { kind: 'rparen' }, { kind: 'fracbar' }, ...digitsOf(value.d)];
  }
  return [{ kind: 'frac', num: numerator, den: digitsOf(value.d) }];
}

const negateReal = (value: Real): Real => negate(value);
const isNegativeReal = (value: Real): boolean => isNegative(value);

/** Imaginärteil ohne Vorzeichen; Betrag 1 ergibt nur „i“ (Gerät: 1+i). */
function imaginaryRow(magnitude: Real, form: OutputForm, modes: Modes): Row {
  const one = asInteger(magnitude) === 1n;
  const row = one ? [] : realRow(magnitude, form, modes);
  return [...row, { kind: 'imag' }];
}

/** Ergebnis als Zeile (Tokens und Vorlagen) für die Anzeige. */
export function displayRow(value: Value, form: OutputForm, modes: Modes): Row {
  if (value.kind !== 'complex') {
    return realRow(value, form, modes);
  }
  const negativeIm = isNegativeReal(value.im);
  const magnitude = negativeIm ? negateReal(value.im) : value.im;
  const im = imaginaryRow(magnitude, form, modes);
  const reZero = isZero(value.re);
  if (reZero) {
    return negativeIm ? [{ kind: 'neg' }, ...im] : im;
  }
  return [...realRow(value.re, form, modes), { kind: 'op', op: negativeIm ? '-' : '+' }, ...im];
}
