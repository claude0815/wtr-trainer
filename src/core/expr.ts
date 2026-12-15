import { glyphText, tokenGlyphs, type Token } from './tokens';

/**
 * Eingabe als Baum (SPEC C-40 ff.): Eine Zeile (`Row`) besteht aus Tokens und
 * FORMULAPR-Vorlagen. Vorlagen enthalten eigene Zeilen (Zähler, Nenner, …).
 */

export type Template =
  /** `reciprocal`: über [2nd][1/□] entstanden (Zähler 1). */
  | { readonly kind: 'frac'; readonly num: Row; readonly den: Row; readonly reciprocal?: true }
  /** Potenz `x□`: Exponent zur vorangehenden Basis. */
  | { readonly kind: 'pow'; readonly exp: Row }
  | { readonly kind: 'sqrt'; readonly arg: Row }
  /** n-te Wurzel `□√`: Wurzelexponent `index`, Radikand `arg`. */
  | { readonly kind: 'root'; readonly index: Row; readonly arg: Row }
  /** `log□(□)`: Basis tiefgestellt, dann Argument (SPEC 3.4, Gerät: log₃(9) = 2). */
  | { readonly kind: 'logbase'; readonly base: Row; readonly arg: Row }
  /** `e□` und `10□`: Exponent hochgestellt. */
  | { readonly kind: 'exp'; readonly exp: Row }
  | { readonly kind: 'pow10'; readonly exp: Row }
  /** Betrag `|□|` (Handbuch-Abbildung „|⁻√5|“). */
  | { readonly kind: 'abs'; readonly arg: Row }
  /**
   * Summe und Produkt (Handbuch-Abbildungen „Σ(x*2)“ mit 4 oben und „x=1“ unten).
   * Gerät (Sitzung C): Die Laufvariable ist fest x.
   */
  | { readonly kind: 'sum'; readonly lower: Row; readonly upper: Row; readonly body: Row }
  | { readonly kind: 'prod'; readonly lower: Row; readonly upper: Row; readonly body: Row };

export type Item = Token | Template;
export type Row = readonly Item[];

export type TemplateKind = Template['kind'];
export type SlotName = 'num' | 'den' | 'exp' | 'arg' | 'index' | 'base' | 'lower' | 'upper' | 'body';

/**
 * Reihenfolge der Platzhalter für ◄ ► (C-42). Gerät: log□(□) erst Basis, dann
 * Argument (log 3 ► 9 → 2). Handbuch: Σ erst untere, dann obere Grenze, dann Term
 * (1 ► 4 ► x*2).
 */
export const SLOTS: Readonly<Record<TemplateKind, readonly SlotName[]>> = {
  frac: ['num', 'den'],
  pow: ['exp'],
  sqrt: ['arg'],
  root: ['index', 'arg'],
  logbase: ['base', 'arg'],
  exp: ['exp'],
  pow10: ['exp'],
  abs: ['arg'],
  sum: ['lower', 'upper', 'body'],
  prod: ['lower', 'upper', 'body'],
};

export interface Step {
  /** Index der Vorlage in der übergeordneten Zeile. */
  readonly index: number;
  readonly slot: SlotName;
}

/** Cursor: Pfad durch die Vorlagen und Position in der innersten Zeile. */
export interface Caret {
  readonly path: readonly Step[];
  readonly pos: number;
}

export const ROOT_CARET: Caret = { path: [], pos: 0 };

const TEMPLATE_KINDS: ReadonlySet<string> = new Set(Object.keys(SLOTS));

export function isTemplate(item: Item | undefined): item is Template {
  return item !== undefined && TEMPLATE_KINDS.has(item.kind);
}

export function slotOf(template: Template, slot: SlotName): Row {
  const row = (template as unknown as Partial<Record<SlotName, Row>>)[slot];
  if (!row) {
    throw new Error(`Platzhalter ${slot} fehlt in ${template.kind}`);
  }
  return row;
}

export function withSlot(template: Template, slot: SlotName, row: Row): Template {
  return { ...template, [slot]: row };
}

/** Leere Vorlage einer Art. */
export function emptyTemplate(kind: TemplateKind): Template {
  return { kind, ...Object.fromEntries(SLOTS[kind].map((slot) => [slot, []])) } as unknown as Template;
}

/** Zeile an einem Pfad. */
export function rowAt(root: Row, path: readonly Step[]): Row {
  let row = root;
  for (const step of path) {
    const item = row[step.index];
    if (!isTemplate(item)) {
      throw new Error('Ungültiger Pfad');
    }
    row = slotOf(item, step.slot);
  }
  return row;
}

/** Ersetzt die Zeile an einem Pfad (unveränderlich). */
export function replaceRow(root: Row, path: readonly Step[], row: Row): Row {
  const [step, ...rest] = path;
  if (!step) {
    return row;
  }
  const item = root[step.index];
  if (!isTemplate(item)) {
    throw new Error('Ungültiger Pfad');
  }
  const updated = withSlot(item, step.slot, replaceRow(slotOf(item, step.slot), rest, row));
  return root.map((existing, index) => (index === step.index ? updated : existing));
}

/** Vorlage am Ende eines Pfads (für Navigation). */
export function templateAt(root: Row, path: readonly Step[]): Template {
  const parent = rowAt(root, path.slice(0, -1));
  const step = path.at(-1);
  const item = step ? parent[step.index] : undefined;
  if (!isTemplate(item)) {
    throw new Error('Ungültiger Pfad');
  }
  return item;
}

/** Anzahl der Zeichen (für die Längenbegrenzung der Eingabe). */
export function rowSize(row: Row): number {
  return row.reduce((sum, item) => {
    if (!isTemplate(item)) {
      return sum + tokenGlyphs(item).length;
    }
    return sum + 1 + SLOTS[item.kind].reduce((inner, slot) => inner + rowSize(slotOf(item, slot)), 0);
  }, 0);
}

/** Enthält die Zeile Vorlagen (FORMULAPR-Darstellung nötig)? */
export function hasTemplates(row: Row): boolean {
  return row.some((item) => isTemplate(item));
}

function needsGroup(row: Row): boolean {
  return row.length !== 1 && !row.every((item) => !isTemplate(item) && (item.kind === 'digit' || item.kind === 'dot'));
}

function group(row: Row): string {
  const text = rowText(row);
  return needsGroup(row) ? `(${text})` : text;
}

/**
 * Textform einer Zeile für Tests, Screenreader und Protokoll:
 * Bruch `a/b` bzw. `(a)/(b)`, Potenz `^b`, Wurzel `√(a)`, n-te Wurzel `n√(a)`,
 * leerer Platzhalter `□`. Glyphen wie in der Anzeige („*“, „/“, „⁻“, „ᴇ“).
 */
export function rowText(row: Row): string {
  if (row.length === 0) {
    return '□';
  }
  return row
    .map((item) => {
      if (!isTemplate(item)) {
        return tokenGlyphs(item)
          .map((glyph) => glyphText(glyph))
          .join('');
      }
      switch (item.kind) {
        case 'frac':
          return `${group(item.num)}/${group(item.den)}`;
        case 'pow':
          return `^${group(item.exp)}`;
        case 'sqrt':
          return `√(${rowText(item.arg)})`;
        case 'root':
          return `${group(item.index)}√(${rowText(item.arg)})`;
        case 'logbase':
          return `log_${group(item.base)}(${rowText(item.arg)})`;
        case 'exp':
          return `e^${group(item.exp)}`;
        case 'pow10':
          return `10^${group(item.exp)}`;
        case 'abs':
          return `|${rowText(item.arg)}|`;
        case 'sum':
        case 'prod':
          return `${item.kind === 'sum' ? 'Σ' : 'Π'}(x=${rowText(item.lower)},${rowText(item.upper)})(${rowText(item.body)})`;
      }
    })
    .join('');
}

/** Wie `rowText`, aber eine leere Zeile ergibt einen leeren Text. */
export function lineText(row: Row): string {
  return row.length === 0 ? '' : rowText(row);
}
