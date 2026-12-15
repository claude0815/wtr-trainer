import { PHYSICAL_CONSTANTS } from './constants';
import type { TemplateKind } from './expr';
import { CONSTANT_SYMBOLS, FUNCTION_TEXT, type FunctionName, type Token } from './tokens';

/**
 * Menüs des Hauptbildschirms (SPEC C-70, C-71). Texte wörtlich wie im Handbuch.
 *
 * Gesichert (Handbuch): MATH „1:sum(“, „2:prod(“; NUM „1:abs(“ … „6:mod(“;
 * RANDOM „1:rand“, „2:randint(“; Complex „1:conjugate“, „2:real“, „3:imaginary“;
 * Konstanten mit den Registern NAMES und UNITS. Titelzeile mit invertiertem
 * aktiven Register (Abbildungen „NAMES UNITS“, „STAT DISTR“, „RANDOM“).
 * Gerät (Sitzung C): Titel „COMPLEX“.
 * UNVERIFIED: OQ-48 – Umlauf mit ◄ ►, Cursor nach Registerwechsel.
 */

export type MenuId = 'math' | 'random' | 'complex' | 'constants' | 'data' | 'stat' | 'functable' | 'listnames';

/**
 * Befehle der Werkzeug-Menüs (Phase 4). Ausgeführt in src/core/tools.ts.
 */
export type ToolCommand =
  | 'clearL1'
  | 'clearL2'
  | 'clearL3'
  | 'clearAll'
  | 'formula'
  | 'clearFormulaL1'
  | 'clearFormulaL2'
  | 'clearFormulaL3'
  | 'clearFormulaAll'
  | 'sortAsc'
  | 'sortDesc'
  | 'sequence'
  | 'sumList'
  | 'statVars'
  | 'oneVar'
  | 'twoVar'
  | 'normalcdf'
  | 'binompdf'
  | 'binomcdf'
  | 'poissonpdf'
  | 'poissoncdf'
  | 'funcEdit';

/** Was die Auswahl einfügt: im FORMULAPR-Modus ggf. eine Vorlage, sonst ein Token. */
export interface MenuInsert {
  readonly token: Token;
  readonly template?: TemplateKind;
}

export interface MenuItem {
  /** Glyphen des Eintrags hinter „n:“. */
  readonly label: readonly string[];
  /** Einfügen in die Eingabe … */
  readonly insert?: MenuInsert;
  /** … oder einen Befehl ausführen (Werkzeuge). */
  readonly command?: ToolCommand;
}

const command = (label: string, id: ToolCommand): MenuItem => ({ label: Array.from(label), command: id });

export interface MenuTab {
  readonly title: string;
  readonly items: readonly MenuItem[];
}

const text = (value: string): string[] => Array.from(value);

function functionItem(fn: FunctionName, template?: TemplateKind): MenuItem {
  const insert: MenuInsert = template ? { token: { kind: 'fn', fn }, template } : { token: { kind: 'fn', fn } };
  return { label: text(FUNCTION_TEXT[fn]), insert };
}

const constantItems = (part: 'name' | 'unit'): MenuItem[] =>
  PHYSICAL_CONSTANTS.map((constant) => ({
    label: [...CONSTANT_SYMBOLS[constant.id], ' ', ...text(constant[part])],
    insert: { token: { kind: 'const', id: constant.id } },
  }));

export const MENUS: Readonly<Record<MenuId, readonly MenuTab[]>> = {
  math: [
    { title: 'MATH', items: [functionItem('sum', 'sum'), functionItem('prod', 'prod')] },
    {
      title: 'NUM',
      items: [
        functionItem('abs', 'abs'),
        functionItem('round'),
        functionItem('iPart'),
        functionItem('fPart'),
        functionItem('int'),
        functionItem('mod'),
      ],
    },
  ],
  random: [
    {
      title: 'RANDOM',
      items: [{ label: text('rand'), insert: { token: { kind: 'rand' } } }, functionItem('randint')],
    },
  ],
  complex: [
    {
      title: 'COMPLEX',
      items: [
        { label: text('conjugate'), insert: { token: { kind: 'fn', fn: 'conj' } } },
        { label: text('real'), insert: { token: { kind: 'fn', fn: 'real' } } },
        { label: text('imaginary'), insert: { token: { kind: 'fn', fn: 'imag' } } },
      ],
    },
  ],
  constants: [
    { title: 'NAMES', items: constantItems('name') },
    { title: 'UNITS', items: constantItems('unit') },
  ],
  // Handbuch, Abschnitt „Dateneditor und Listenformeln“ (Tabelle und Abbildungen).
  data: [
    {
      title: 'CLR',
      items: [
        command('Clear L1', 'clearL1'),
        command('Clear L2', 'clearL2'),
        command('Clear L3', 'clearL3'),
        command('Clear ALL', 'clearAll'),
      ],
    },
    {
      title: 'FORMULA',
      items: [
        command('Add/Edit Frmla', 'formula'),
        command('Clear L1 Frmla', 'clearFormulaL1'),
        command('Clear L2 Frmla', 'clearFormulaL2'),
        command('Clear L3 Frmla', 'clearFormulaL3'),
        command('Clear ALL', 'clearFormulaAll'),
      ],
    },
    {
      title: 'OPS',
      items: [
        command('Sort Sm-Lg...', 'sortAsc'),
        command('Sort Lg-Sm...', 'sortDesc'),
        command('Sequence...', 'sequence'),
        command('Sum List...', 'sumList'),
      ],
    },
  ],
  // Handbuch, Abschnitt „Statistik und Verteilungen“.
  stat: [
    {
      title: 'STAT',
      items: [command('StatVars', 'statVars'), command('1-VAR STATS', 'oneVar'), command('2-VAR STATS', 'twoVar')],
    },
    {
      title: 'DISTR',
      items: [
        command('Normalcdf', 'normalcdf'),
        command('Binomialpdf', 'binompdf'),
        command('Binomialcdf', 'binomcdf'),
        command('Poissonpdf', 'poissonpdf'),
        command('Poissoncdf', 'poissoncdf'),
      ],
    },
  ],
  // Handbuch-Abbildung „FUNCTION TABLE“.
  functable: [
    {
      title: 'FUNCTION TABLE',
      items: [
        command('Add/Edit Func', 'funcEdit'),
        { label: ['f', '('], insert: { token: { kind: 'userfn', fn: 'f' } } },
        { label: ['g', '('], insert: { token: { kind: 'userfn', fn: 'g' } } },
      ],
    },
  ],
  // Handbuch-Abbildung: [data] beim Bearbeiten einer Formel zeigt „NAMES“ mit L1, L2, L3.
  listnames: [
    {
      title: 'NAMES',
      items: (['L1', 'L2', 'L3'] as const).map((name) => ({
        label: Array.from(name),
        insert: { token: { kind: 'list', name } },
      })),
    },
  ],
};

export function menuTab(id: MenuId, tab: number): MenuTab {
  const tabs = MENUS[id];
  const found = tabs[tab] ?? tabs[0];
  if (!found) {
    throw new Error(`Menü ${id} ohne Register`);
  }
  return found;
}
