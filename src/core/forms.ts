import type { Row } from './expr';
import { numberTextToTokens } from './tokens';

/**
 * Eingabemasken der Werkzeuge (Handbuch-Abbildungen „1-VAR STATS“, „Binomialpdf LIST“,
 * „SUM LIST“, „SEQUENCE FILL“, „TABLE SETUP“): Titelzeile, Felder mit Zahl oder
 * Auswahl, Schaltfläche CALC rechts unten.
 *
 * Gesichert (Handbuch): Feldtexte „DATA:“, „FREQ: ONE L1 L2 L3“, „x: SINGLE LIST ALL“,
 * „TRIALS=n=“, „P(SUCCESS)=“, „xLIST:“, „SAVE TO:“, „LOWERbnd=“, „UPPERbnd=“,
 * „SUM LIST:“, „FILL LIST:“, „EXPR IN x:“, „START x:“, „END x:“, „STEP SIZE:“,
 * „Start=“, „Step=“, „Auto  x = ?“; Standardwerte Normalcdf ⁻1ᴇ99, 1ᴇ99, 0, 1; Poisson mu 1.
 * Gerät (Sitzung D): 2-VAR STATS „xDATA:“, „yDATA:“, „FREQ:“; Normalcdf μ, σ, LOWERbnd, UPPERbnd;
 * Poisson „x: SINGLE LIST“, „μ=1“, „x=0“; Sortieren „SORT LIST:“, „→LIST:“, „SORT“; die erste
 * Eingabe ersetzt den vorbelegten Wert.
 * Gerät (Sitzung D): [enter] geht Feld für Feld weiter, [enter] auf CALC rechnet (Tabelle nach dem
 * sechsten [enter]).
 */

export type FormId =
  | 'oneVar'
  | 'twoVar'
  | 'normalcdf'
  | 'binompdf'
  | 'binomcdf'
  | 'poissonpdf'
  | 'poissoncdf'
  | 'sumList'
  | 'sequence'
  | 'sortAsc'
  | 'sortDesc'
  | 'tableSetup';

export type FieldId =
  | 'mode'
  | 'data'
  | 'xdata'
  | 'ydata'
  | 'freq'
  | 'trials'
  | 'p'
  | 'x'
  | 'xlist'
  | 'saveTo'
  | 'lower'
  | 'upper'
  | 'mu'
  | 'sigma'
  | 'list'
  | 'expr'
  | 'start'
  | 'end'
  | 'step'
  | 'auto';

export type FieldDef =
  | { readonly kind: 'number'; readonly id: FieldId; readonly label: string }
  | { readonly kind: 'choice'; readonly id: FieldId; readonly label: string; readonly options: readonly string[] };

export interface FormState {
  readonly id: FormId;
  readonly values: Readonly<Partial<Record<FieldId, Row>>>;
  readonly choices: Readonly<Partial<Record<FieldId, number>>>;
  /** Feld unter dem Cursor; `fields.length` = Schaltfläche. */
  readonly cursor: number;
  readonly scroll: number;
}

const LISTS = ['L1', 'L2', 'L3'] as const;
const FREQ = ['ONE', 'L1', 'L2', 'L3'] as const;

const number = (id: FieldId, label: string): FieldDef => ({ kind: 'number', id, label });
const choice = (id: FieldId, label: string, options: readonly string[]): FieldDef => ({
  kind: 'choice',
  id,
  label,
  options,
});

export const FORM_TITLES: Readonly<Record<FormId, string>> = {
  oneVar: '1-VAR STATS',
  twoVar: '2-VAR STATS',
  normalcdf: 'Normalcdf',
  binompdf: 'Binomialpdf',
  binomcdf: 'Binomialcdf',
  poissonpdf: 'Poissonpdf',
  poissoncdf: 'Poissoncdf',
  sumList: 'SUM LIST',
  sequence: 'SEQUENCE FILL',
  sortAsc: 'SORT SM-LG',
  sortDesc: 'SORT LG-SM',
  tableSetup: 'TABLE SETUP',
};

/** Auswahl „x:“ der Verteilungen. */
const MODES: Readonly<Partial<Record<FormId, readonly string[]>>> = {
  binompdf: ['SINGLE', 'LIST', 'ALL'],
  binomcdf: ['SINGLE', 'BOUNDS', 'LIST', 'ALL'],
  poissonpdf: ['SINGLE', 'LIST'],
  poissoncdf: ['SINGLE', 'LIST'],
};

export function modeOf(form: FormState): string | null {
  const options = MODES[form.id];
  return options ? (options[form.choices.mode ?? 0] ?? null) : null;
}

/** Felder einer Maske; bei den Verteilungen abhängig von der Auswahl „x:“. */
export function formFields(form: FormState): FieldDef[] {
  switch (form.id) {
    case 'oneVar':
      return [choice('data', 'DATA: ', LISTS), choice('freq', 'FREQ: ', FREQ)];
    case 'twoVar':
      return [choice('xdata', 'xDATA: ', LISTS), choice('ydata', 'yDATA: ', LISTS), choice('freq', 'FREQ: ', FREQ)];
    case 'normalcdf':
      // Gerät (Sitzung D): μ=0, σ=1, LOWERbnd=, UPPERbnd= in dieser Reihenfolge.
      return [number('mu', 'μ='), number('sigma', 'σ='), number('lower', 'LOWERbnd='), number('upper', 'UPPERbnd=')];
    case 'binompdf':
    case 'binomcdf': {
      const head = [choice('mode', 'x: ', MODES[form.id] ?? []), number('trials', 'TRIALS=n='), number('p', 'P(SUCCESS)=')];
      switch (modeOf(form)) {
        case 'LIST':
          return [...head, choice('xlist', 'xLIST: ', LISTS), choice('saveTo', 'SAVE TO: ', LISTS)];
        case 'ALL':
          return [...head, choice('saveTo', 'SAVE TO: ', LISTS)];
        case 'BOUNDS':
          return [...head, number('lower', 'LOWERbnd='), number('upper', 'UPPERbnd=')];
        default:
          return [...head, number('x', 'x=')];
      }
    }
    case 'poissonpdf':
    case 'poissoncdf': {
      const head = [choice('mode', 'x: ', MODES[form.id] ?? []), number('mu', 'μ=')];
      return modeOf(form) === 'LIST'
        ? [...head, choice('xlist', 'xLIST: ', LISTS), choice('saveTo', 'SAVE TO: ', LISTS)]
        : [...head, number('x', 'x=')];
    }
    case 'sumList':
      return [choice('list', 'SUM LIST: ', LISTS)];
    case 'sequence':
      return [
        choice('list', 'FILL LIST: ', LISTS),
        number('expr', 'EXPR IN x:'),
        number('start', 'START x:'),
        number('end', 'END x:'),
        number('step', 'STEP SIZE:'),
      ];
    case 'sortAsc':
    case 'sortDesc':
      // Gerät (Sitzung D): „SORT LIST: L1 L2 L3“, „→LIST: L1 L2 L3“ (L1 und L2 vorgewählt), „SORT“.
      return [choice('list', 'SORT LIST: ', LISTS), choice('saveTo', '→LIST: ', LISTS)];
    case 'tableSetup':
      return [number('start', 'Start='), number('step', 'Step='), choice('auto', '', ['Auto', 'x = ?'])];
  }
}

/** Text der Schaltfläche rechts unten. */
export function buttonLabel(form: FormState): string {
  switch (form.id) {
    case 'sequence':
      return 'SEQUENCE FILL';
    case 'sortAsc':
    case 'sortDesc':
      return 'SORT';
    default:
      return 'CALC';
  }
}

/** Titel; bei Verteilungen nach der ersten Seite mit der Auswahl (Handbuch: „Binomialpdf LIST“). */
export function formTitle(form: FormState): string {
  const mode = modeOf(form);
  return mode && form.cursor > 0 ? `${FORM_TITLES[form.id]} ${mode}` : FORM_TITLES[form.id];
}

const tokens = (text: string): Row => numberTextToTokens(text);

/** Neue Maske mit Standardwerten. */
export function newForm(id: FormId, defaults: Partial<Record<FieldId, Row>> = {}): FormState {
  const values: Partial<Record<FieldId, Row>> = {};
  const choices: Partial<Record<FieldId, number>> = {};
  switch (id) {
    case 'normalcdf':
      // Handbuch: LOWERbnd = ⁻1ᴇ99, UPPERbnd = 1ᴇ99, mu = 0, sigma = 1.
      Object.assign(values, { lower: tokens('⁻1ᴇ99'), upper: tokens('1ᴇ99'), mu: tokens('0'), sigma: tokens('1') });
      break;
    case 'poissonpdf':
    case 'poissoncdf':
      // Gerät (Sitzung D): „μ=1“ und „x=0“ vorbelegt.
      Object.assign(values, { mu: tokens('1'), x: tokens('0') });
      break;
    case 'twoVar':
      choices.ydata = 1;
      break;
    case 'binompdf':
    case 'binomcdf':
    case 'sortAsc':
    case 'sortDesc':
      // Handbuch-Abbildung bzw. Gerät: Ziel-Liste vorgewählt L2.
      choices.saveTo = 1;
      break;
    case 'tableSetup':
      // Handbuch-Abbildung „TABLE SETUP Start=0 Step=1 Auto“.
      Object.assign(values, { start: tokens('0'), step: tokens('1') });
      break;
    default:
      break;
  }
  return { id, values: { ...values, ...defaults }, choices, cursor: 0, scroll: 0 };
}
