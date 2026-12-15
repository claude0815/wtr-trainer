import type { PrimaryKeyId, SecondKeyId } from '../core/keys';
import { h, type Child } from './dom';

/**
 * Beschriftungen der Tasten für die Oberfläche (T-01): mathematische Aufdrucke
 * mit Hoch-/Tiefstellung, Platzhalter-Kästchen und Bruch-Symbol, dazu
 * deutsche Sprachbezeichnungen für Screenreader (N-40).
 */

const box = (): HTMLElement => h('span', 'lbl-box');
const sup = (...c: Child[]): HTMLElement => h('span', 'lbl-sup', ...c);
const mathVar = (name: string): HTMLElement => h('span', 'lbl-var', name);
const supSub = (upper: Child, lower: Child): HTMLElement =>
  h('span', 'lbl-supsub', h('span', 'lbl-supsub__up', upper), h('span', 'lbl-supsub__down', lower));
const stacked = (upper: Child, lower: Child): HTMLElement =>
  h('span', 'lbl-stack', h('span', 'lbl-stack__num', upper), h('span', 'lbl-stack__bar'), h('span', 'lbl-stack__den', lower));
const twoLines = (first: Child, second: Child): HTMLElement =>
  h('span', 'lbl-2line', h('span', undefined, first), h('span', undefined, second));
const inverse = (name: string): HTMLElement => h('span', undefined, name, sup('\u22121'));

/** Aufdruck der Taste. Fehlt ein Eintrag, wird der Klartext aus keys.ts verwendet. */
const PRIMARY_LABELS: Partial<Record<PrimaryKeyId, () => Child[]>> = {
  epow: () => ['e', sup(box()), h('span', 'lbl-gap'), '10', sup(box())],
  pi: () => ['π', supSub('e', 'i')],
  sin: () => [twoLines('sin', inverse('sin'))],
  cos: () => [twoLines('cos', inverse('cos'))],
  tan: () => [twoLines('tan', inverse('tan'))],
  pow: () => [mathVar('x'), sup(box())],
  frac: () => [stacked(box(), box())],
  x2: () => [mathVar('x'), sup('2')],
  var: () => [mathVar('x'), supSub('yzt', 'abcd')],
  lnlog: () => ['ln log'],
  fact: () => ['! nCr'],
};

const SECOND_LABELS: Partial<Record<SecondKeyId, () => Child[]>> = {
  nroot: () => [sup(box()), '√'],
  recip: () => [stacked('1', box())],
};

export function primaryLabel(id: PrimaryKeyId, fallback: string): Child[] {
  return PRIMARY_LABELS[id]?.() ?? [fallback];
}

export function secondLabel(id: SecondKeyId, fallback: string): Child[] {
  return SECOND_LABELS[id]?.() ?? [fallback];
}

/** Gesprochene Bezeichnung der Primärfunktion (deutsch). */
export const PRIMARY_SPOKEN: Readonly<Record<PrimaryKeyId, string>> = {
  '2nd': 'Zweitfunktion, 2nd',
  mode: 'mode',
  delete: 'delete',
  left: 'Pfeil links',
  up: 'Pfeil hoch',
  lnlog: 'ln, log',
  math: 'math',
  data: 'data',
  down: 'Pfeil runter',
  right: 'Pfeil rechts',
  epow: 'e hoch, 10 hoch',
  ee: 'EE',
  fact: 'Fakultät, nCr',
  table: 'table',
  clear: 'clear',
  pi: 'pi, e, i',
  sin: 'sinus',
  cos: 'kosinus',
  tan: 'tangens',
  div: 'geteilt durch',
  pow: 'x hoch',
  frac: 'Bruch',
  lparen: 'Klammer auf',
  rparen: 'Klammer zu',
  mul: 'mal',
  x2: 'x Quadrat',
  '7': '7',
  '8': '8',
  '9': '9',
  sub: 'minus',
  var: 'Variablen x y z t a b c d',
  '4': '4',
  '5': '5',
  '6': '6',
  add: 'plus',
  sto: 'speichern, sto',
  '1': '1',
  '2': '2',
  '3': '3',
  toggle: 'Ergebnis umschalten',
  on: 'on',
  '0': '0',
  dot: 'Dezimalpunkt',
  neg: 'Vorzeichen minus',
  enter: 'enter',
};

/** Gesprochene Bezeichnung der Zweitfunktion (deutsch). */
export const SECOND_SPOKEN: Readonly<Record<SecondKeyId, string>> = {
  quit: 'quit',
  insert: 'insert',
  statdistr: 'stat/distr',
  random: 'random',
  expreval: 'expr-eval',
  complex: 'complex',
  nroot: 'n-te Wurzel',
  recip: 'Kehrwert',
  constants: 'constants',
  op: 'op',
  setop: 'set op',
  sqrt: 'Quadratwurzel',
  contrastDown: 'Kontrast ◄',
  contrastUp: 'Kontrast ►',
  clearvar: 'clear var',
  recall: 'recall',
  fd: 'f◄►d, Bruch Dezimal',
  offreset: 'off/reset',
  comma: 'Komma',
  ans: 'answer',
};

/**
 * Name einer Taste für Screenreader und Sprachsteuerung (N-40, WCAG 2.5.3):
 * beginnt mit dem sichtbaren Aufdruck, dann die Zweitfunktion, jeweils mit
 * deutscher Erklärung, wenn sie vom Aufdruck abweicht. Beispiele: „mode, 2nd quit“,
 * „x² (x Quadrat), 2nd √ (Quadratwurzel)“.
 */
export function accessibleKeyName(id: PrimaryKeyId, label: string, second?: { id: SecondKeyId; label: string }): string {
  const spoken = PRIMARY_SPOKEN[id];
  const primary = spoken === label ? label : `${label} (${spoken})`;
  if (!second) {
    return primary;
  }
  const secondSpoken = SECOND_SPOKEN[second.id];
  const secondary = secondSpoken === second.label ? second.label : `${second.label} (${secondSpoken})`;
  return `${primary}, 2nd ${secondary}`;
}

export function ariaLabelFor(id: PrimaryKeyId, second?: SecondKeyId): string {
  const primary = PRIMARY_SPOKEN[id];
  return second ? `${primary}; Zweitfunktion ${SECOND_SPOKEN[second]}` : primary;
}
