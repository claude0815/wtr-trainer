import Decimal from 'decimal.js';
import { approx, asInteger, integer, toNum, type Real } from './exact';
import { CalcError, INTERNAL_DIGITS, Num } from './numbers';

/**
 * Verteilungen (SPEC C-106, Handbuch „Statistik und Verteilungen“): Normalcdf,
 * Binomialpdf, Binomialcdf, Poissonpdf, Poissoncdf.
 *
 * Gesichert (Handbuch): Standardwerte mu = 0, sigma = 1, LOWERbnd = ⁻1ᴇ99,
 * UPPERbnd = 1ᴇ99; 0 ≤ p ≤ 1; Poisson mu > 0 (Standard 1); x nichtnegative ganze
 * Zahl; ALL bis n = 49. Handbuch-Abbildungen: binompdf(20, 0.6, {3,6,9}) →
 * 4.230ᴇ⁻5, 0.004854, 0.070995; binomcdf(5, 0.6, 3 … 5) → 0.68256.
 * Meldungen wörtlich aus der Fehlertabelle des Handbuchs.
 */

export const ERR_SIGMA = 'Enter sigma>0';
export const ERR_BOUNDS = 'Bounds: Enter LOWER≤UPPER';
export const ERR_PROBABILITY = 'Probability: Enter 0≤p≤1';
export const ERR_MEAN = 'Mean: Enter mu>0';
export const ERR_TRIALS = 'TRIALS: Enter 0≤n≤49';
export const ERR_NON_NEGATIVE_INTEGER = 'Input must be non-negative Integer';

/** Handbuch: ALL nur bis 49 Versuche (Liste mit höchstens 50 Elementen). */
export const MAX_ALL_TRIALS = 49n;

const Wide = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_EVEN });
type Wide = InstanceType<typeof Wide>;

function wide(x: Real): Wide {
  return new Wide(toNum(x).toString());
}

function result(value: Wide, position: number): Real {
  return approx(new Num(value.toSignificantDigits(INTERNAL_DIGITS, Decimal.ROUND_DOWN).toString()), position);
}

/** Nichtnegative ganze Zahl (Versuche, Erfolge), sonst Fehler. */
export function nonNegativeInteger(x: Real, position = 0): bigint {
  const n = asInteger(x);
  if (n === null || n < 0n) {
    throw new CalcError(ERR_NON_NEGATIVE_INTEGER, position);
  }
  return n;
}

function probability(p: Real, position: number): Wide {
  const value = wide(p);
  if (value.isNegative() || value.greaterThan(1)) {
    throw new CalcError(ERR_PROBABILITY, position);
  }
  return value;
}

// ---------------------------------------------------------------------------
// Normalverteilung
// ---------------------------------------------------------------------------

/**
 * Gerät (Sitzung D): normalcdf(⁻1, 1) = 0.6826894808738 (exakt wäre 0.68268949213…).
 * Genau diesen Wert liefert die Näherung nach Abramowitz/Stegun 26.2.17, gerechnet mit
 * 13 Stellen (π = 3.14159265359): Φ(z) = 1 − φ(z)·(b₁t + … + b₅t⁵), t = 1/(1 + p·z).
 */
const Normal = Decimal.clone({ precision: 13, rounding: Decimal.ROUND_HALF_EVEN });
type Normal = InstanceType<typeof Normal>;
const AS_P = new Normal('0.2316419');
const AS_B = ['0.319381530', '-0.356563782', '1.781477937', '-1.821255978', '1.330274429'].map((b) => new Normal(b));
const DEVICE_PI = new Normal('3.14159265359');

/** Oberes Ende Q(z) = 1 − Φ(z) für z ≥ 0. */
function upperTail(z: Normal): Normal {
  if (z.greaterThan(40)) {
    return new Normal(0);
  }
  const t = new Normal(1).dividedBy(new Normal(1).plus(AS_P.times(z)));
  let sum = new Normal(0);
  let power = new Normal(1);
  for (const b of AS_B) {
    power = power.times(t);
    sum = sum.plus(b.times(power));
  }
  const density = z.times(z).dividedBy(2).negated().exp().dividedBy(DEVICE_PI.times(2).sqrt());
  return density.times(sum);
}

function standardNormalCdf(z: Normal): Normal {
  return z.isNegative() ? upperTail(z.negated()) : new Normal(1).minus(upperTail(z));
}

export function normalCdf(lower: Real, upper: Real, mu: Real, sigma: Real, position = 0): Real {
  const s = wide(sigma);
  if (!s.isPositive() || s.isZero()) {
    throw new CalcError(ERR_SIGMA, position);
  }
  const a = wide(lower);
  const b = wide(upper);
  if (a.greaterThan(b)) {
    throw new CalcError(ERR_BOUNDS, position);
  }
  const m = new Normal(toNum(mu).toString());
  const sd = new Normal(s.toString());
  const za = new Normal(a.toString()).minus(m).dividedBy(sd);
  const zb = new Normal(b.toString()).minus(m).dividedBy(sd);
  const value = standardNormalCdf(zb).minus(standardNormalCdf(za));
  return result(new Wide(Normal.max(value, 0).toString()), position);
}

// ---------------------------------------------------------------------------
// Binomialverteilung
// ---------------------------------------------------------------------------

function binomialCoefficient(n: bigint, k: bigint): bigint {
  const r = k < n - k ? k : n - k;
  let value = 1n;
  for (let i = 1n; i <= r; i++) {
    value = (value * (n - r + i)) / i;
  }
  return value;
}

function binomialTerm(n: bigint, p: Wide, k: bigint): Wide {
  if (k < 0n || k > n) {
    return new Wide(0);
  }
  const q = new Wide(1).minus(p);
  return new Wide(binomialCoefficient(n, k).toString())
    .times(p.pow(k.toString()))
    .times(q.pow((n - k).toString()));
}

export interface BinomialParameters {
  readonly trials: Real;
  readonly p: Real;
}

function binomialInputs(parameters: BinomialParameters, position: number): { n: bigint; p: Wide } {
  return { n: nonNegativeInteger(parameters.trials, position), p: probability(parameters.p, position) };
}

export function binomialPdf(parameters: BinomialParameters, x: Real, position = 0): Real {
  const { n, p } = binomialInputs(parameters, position);
  return result(binomialTerm(n, p, nonNegativeInteger(x, position)), position);
}

export function binomialCdf(parameters: BinomialParameters, x: Real, position = 0): Real {
  return binomialBounds(parameters, integer(0), x, position);
}

/** P(lower ≤ X ≤ upper) (Option BOUNDS). */
export function binomialBounds(parameters: BinomialParameters, lower: Real, upper: Real, position = 0): Real {
  const { n, p } = binomialInputs(parameters, position);
  const a = nonNegativeInteger(lower, position);
  const b = nonNegativeInteger(upper, position);
  if (a > b) {
    throw new CalcError(ERR_BOUNDS, position);
  }
  let sum = new Wide(0);
  for (let k = a; k <= b && k <= n; k++) {
    sum = sum.plus(binomialTerm(n, p, k));
  }
  return result(sum, position);
}

/** Option ALL: alle Werte von 0 bis n (Handbuch: n ≤ 49). */
export function binomialAll(parameters: BinomialParameters, cumulative: boolean, position = 0): Real[] {
  const { n, p } = binomialInputs(parameters, position);
  if (n > MAX_ALL_TRIALS) {
    throw new CalcError(ERR_TRIALS, position);
  }
  const values: Real[] = [];
  let sum = new Wide(0);
  for (let k = 0n; k <= n; k++) {
    const term = binomialTerm(n, p, k);
    sum = sum.plus(term);
    values.push(result(cumulative ? sum : term, position));
  }
  return values;
}

// ---------------------------------------------------------------------------
// Poisson-Verteilung
// ---------------------------------------------------------------------------

function poissonMean(mu: Real, position: number): Wide {
  const value = wide(mu);
  if (!value.isPositive() || value.isZero()) {
    throw new CalcError(ERR_MEAN, position);
  }
  return value;
}

function poissonTerms(mu: Wide, upTo: bigint): Wide[] {
  const terms: Wide[] = [mu.negated().exp()];
  for (let k = 1n; k <= upTo; k++) {
    const previous = terms[terms.length - 1] as Wide;
    terms.push(previous.times(mu).dividedBy(k.toString()));
  }
  return terms;
}

/** Schutz vor riesigen Schleifen; UNVERIFIED: OQ-50 – Grenze für x am Gerät. */
const MAX_POISSON_X = 100000n;

function poissonX(x: Real, position: number): bigint {
  const k = nonNegativeInteger(x, position);
  return k > MAX_POISSON_X ? MAX_POISSON_X : k;
}

export function poissonPdf(mu: Real, x: Real, position = 0): Real {
  const m = poissonMean(mu, position);
  const k = poissonX(x, position);
  return result(poissonTerms(m, k).at(-1) ?? new Wide(0), position);
}

export function poissonCdf(mu: Real, x: Real, position = 0): Real {
  const m = poissonMean(mu, position);
  const k = poissonX(x, position);
  const sum = poissonTerms(m, k).reduce((total, term) => total.plus(term), new Wide(0));
  return result(Wide.min(sum, 1), position);
}
