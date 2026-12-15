import { Num } from './numbers';
import type { DecimalsMode, Modes } from './modes';
import { GLYPH } from './tokens';

/**
 * Zahlendarstellung im Ergebnis (SPEC C-03, C-12, 4.2).
 *
 * Gesichert:
 * - FLOAT zeigt bis zu 10 Ziffern plus Vorzeichen und Punkt (Handbuch). Führende
 *   Nullen zählen mit (Gerät: 1÷7÷1000 → 0.000142857, 1÷77 → 0.012987013,
 *   Foto 0.77÷0.9 → 0.855555556).
 * - NORMAL bleibt bis 1ᴇ⁻9 dezimal, ab 1ᴇ⁻10 wissenschaftlich (Gerät).
 * - Negative Ergebnisse mit hochgestelltem Vorzeichen „⁻“ (Handbuch-Abbildung).
 * - SCI: eine Vorkommastelle und Zehnerpotenz, ENG: Exponent Vielfaches von 3 (Handbuch),
 *   0 in ENG als „0ᴇ0“ (Handbuch-Abbildung RECALL VAR).
 *
 * - FIX zeigt höchstens 10 Ziffern: Bei vielen Vorkommastellen werden weniger
 *   Nachkommastellen gezeigt (Gerät, Sitzung E: FIX 9 12345.678 → 12345.67800,
 *   1÷3 → 0.333333333).
 *
 * UNVERIFIED: OQ-18 – Darstellung der 0 in SCI und FIX.
 */

/** Höchstens 10 Ziffern in der Anzeige (Handbuch, Gerät). */
export const DISPLAY_DIGITS = 10;
/** Ab 1ᴇ10 wäre mehr als 10 Ziffern nötig → wissenschaftlich (folgt aus der 10-Ziffern-Regel). */
export const NORMAL_MAX_EXPONENT = 9;
/** Bis 1ᴇ⁻9 dezimal, ab 1ᴇ⁻10 wissenschaftlich (Gerät). */
export const NORMAL_MIN_EXPONENT = -9;

const TEN = new Num(10);

function trimZeros(text: string): string {
  if (!text.includes('.')) {
    return text;
  }
  return text.replace(/0+$/, '').replace(/\.$/, '');
}

function exponentText(exponent: number): string {
  return `${GLYPH.exponent}${exponent < 0 ? GLYPH.negative : ''}${Math.abs(exponent)}`;
}

function mantissaText(mantissa: Num, decimals: DecimalsMode): string {
  return decimals === 'FLOAT' ? trimZeros(mantissa.toFixed()) : mantissa.toFixed(decimals, Num.ROUND_HALF_UP);
}

function scientific(abs: Num, decimals: DecimalsMode): string {
  const digits = decimals === 'FLOAT' ? DISPLAY_DIGITS : decimals + 1;
  const rounded = abs.toSignificantDigits(digits, Num.ROUND_HALF_UP);
  const exponent = rounded.e;
  const mantissa = rounded.dividedBy(TEN.pow(exponent));
  return mantissaText(mantissa, decimals) + exponentText(exponent);
}

function engineering(abs: Num, decimals: DecimalsMode): string {
  let rounded = abs.toSignificantDigits(DISPLAY_DIGITS, Num.ROUND_HALF_UP);
  let exponent = Math.floor(rounded.e / 3) * 3;
  let mantissa = rounded.dividedBy(TEN.pow(exponent));
  if (decimals !== 'FLOAT') {
    mantissa = mantissa.toDecimalPlaces(decimals, Num.ROUND_HALF_UP);
    if (mantissa.greaterThanOrEqualTo(1000)) {
      exponent += 3;
      rounded = mantissa.times(TEN.pow(exponent - 3));
      mantissa = rounded.dividedBy(TEN.pow(exponent)).toDecimalPlaces(decimals, Num.ROUND_HALF_UP);
    }
  }
  return mantissaText(mantissa, decimals) + exponentText(exponent);
}

/**
 * FLOAT/NORMAL: 10 Ziffern insgesamt; bei Beträgen unter 1 zählt die führende 0 mit.
 * Liefert `null`, wenn die Zahl wissenschaftlich angezeigt werden muss.
 */
function floatNormal(abs: Num): string | null {
  const exponent = abs.toSignificantDigits(DISPLAY_DIGITS, Num.ROUND_HALF_UP).e;
  if (exponent > NORMAL_MAX_EXPONENT || exponent < NORMAL_MIN_EXPONENT) {
    return null;
  }
  const integerDigits = Math.max(exponent, 0) + 1;
  let rounded = abs.toDecimalPlaces(DISPLAY_DIGITS - integerDigits, Num.ROUND_HALF_UP);
  if (rounded.e + 1 > integerDigits) {
    // Übertrag beim Runden, z. B. 9.9999999999 → 10: eine Nachkommastelle weniger.
    if (rounded.e > NORMAL_MAX_EXPONENT) {
      return null;
    }
    rounded = abs.toDecimalPlaces(DISPLAY_DIGITS - (rounded.e + 1), Num.ROUND_HALF_UP);
  }
  return trimZeros(rounded.toFixed());
}

function zero(modes: Pick<Modes, 'notation' | 'decimals'>): string {
  const base = modes.decimals === 'FLOAT' || modes.decimals === 0 ? '0' : `0.${'0'.repeat(modes.decimals)}`;
  return modes.notation === 'NORMAL' ? base : base + exponentText(0);
}

/** Formatiert ein Ergebnis für die Anzeige (Glyphen: „⁻“ Vorzeichen, „ᴇ“ Exponent). */
export function formatNumber(value: Num, modes: Pick<Modes, 'notation' | 'decimals'>): string {
  if (value.isZero()) {
    return zero(modes);
  }
  const sign = value.isNegative() ? GLYPH.negative : '';
  const abs = value.abs();

  if (modes.notation === 'SCI') {
    return sign + scientific(abs, modes.decimals);
  }
  if (modes.notation === 'ENG') {
    return sign + engineering(abs, modes.decimals);
  }

  if (modes.decimals === 'FLOAT') {
    return sign + (floatNormal(abs) ?? scientific(abs, 'FLOAT'));
  }

  const fixed = fixedDigits(abs, modes.decimals);
  if (fixed.e > NORMAL_MAX_EXPONENT) {
    return sign + scientific(abs, modes.decimals);
  }
  // Ein auf 0 gerundeter negativer Wert wird ohne Vorzeichen angezeigt.
  return (fixed.isZero() ? '' : sign) + fixed.toFixed(fixedDecimals(fixed, modes.decimals));
}

/** Vorkommastellen; unter 1 zählt die führende 0 mit. */
function integerDigits(abs: Num): number {
  return Math.max(1, abs.e + 1);
}

/** Nachkommastellen in FIX: höchstens 10 Ziffern insgesamt (Gerät). */
function fixedDecimals(abs: Num, decimals: number): number {
  return Math.max(0, Math.min(decimals, DISPLAY_DIGITS - integerDigits(abs)));
}

/** Rundet für FIX; wächst durch das Runden die Zahl der Vorkommastellen, wird neu gerundet. */
function fixedDigits(abs: Num, decimals: number): Num {
  const fixed = abs.toDecimalPlaces(fixedDecimals(abs, decimals), Num.ROUND_HALF_UP);
  return integerDigits(fixed) > integerDigits(abs) ? abs.toDecimalPlaces(fixedDecimals(fixed, decimals), Num.ROUND_HALF_UP) : fixed;
}
