/**
 * Moduseinstellungen (SPEC 4.2). Bezeichnungen wörtlich wie im Handbuch
 * (Abbildung des Mode-Bildschirms, Standardwerte jeweils links).
 */

export type AngleMode = 'DEGREE' | 'RADIAN' | 'GRADIAN';
export type NotationMode = 'NORMAL' | 'SCI' | 'ENG';
/** FLOAT oder feste Anzahl Nachkommastellen 0–9. */
export type DecimalsMode = 'FLOAT' | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type ComplexMode = 'REAL' | 'a+bi';
export type DisplayMode = 'FORMULAPR' | 'CLASSIC';

export interface Modes {
  readonly angle: AngleMode;
  readonly notation: NotationMode;
  readonly decimals: DecimalsMode;
  readonly complex: ComplexMode;
  readonly display: DisplayMode;
}

export const DEFAULT_MODES: Modes = {
  angle: 'DEGREE',
  notation: 'NORMAL',
  decimals: 'FLOAT',
  complex: 'REAL',
  display: 'FORMULAPR',
};

export interface ModeOption {
  /** Text auf dem Mode-Bildschirm. */
  readonly label: string;
  readonly apply: (modes: Modes) => Modes;
  readonly isSelected: (modes: Modes) => boolean;
}

function option<K extends keyof Modes>(key: K, value: Modes[K], label = String(value)): ModeOption {
  return {
    label,
    apply: (modes) => ({ ...modes, [key]: value }),
    isSelected: (modes) => modes[key] === value,
  };
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Zeilen des Mode-Bildschirms in der Reihenfolge des Geräts. */
export const MODE_ROWS: readonly (readonly ModeOption[])[] = [
  [option('angle', 'DEGREE'), option('angle', 'RADIAN'), option('angle', 'GRADIAN')],
  [option('notation', 'NORMAL'), option('notation', 'SCI'), option('notation', 'ENG')],
  [option('decimals', 'FLOAT'), ...DIGITS.map((digit) => option('decimals', digit))],
  [option('complex', 'REAL'), option('complex', 'a+bi')],
  [option('display', 'FORMULAPR'), option('display', 'CLASSIC')],
];

export function selectedOptionIndex(row: number, modes: Modes): number {
  const options = MODE_ROWS[row] ?? [];
  return Math.max(
    0,
    options.findIndex((candidate) => candidate.isSelected(modes)),
  );
}
