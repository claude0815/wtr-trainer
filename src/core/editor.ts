import {
  SLOTS,
  emptyTemplate,
  isTemplate,
  replaceRow,
  rowAt,
  rowSize,
  slotOf,
  templateAt,
  withSlot,
  type Caret,
  type Item,
  type Row,
  type TemplateKind,
} from './expr';

/**
 * Bearbeiten der Eingabe als Baum (SPEC C-24, C-31, C-32, C-41–C-43).
 * Reine Funktionen: Ergebnis `null` bedeutet „Taste ohne Wirkung“.
 */

export interface Edit {
  readonly input: Row;
  readonly caret: Caret;
  readonly insertMode: boolean;
}

/** C-41: Verschachtelungstiefe höchstens 4 Ebenen; Gerät: eine fünfte [n/d] wird ignoriert. */
export const MAX_DEPTH = 4;

/** Fügt Tokens am Cursor ein; im Überschreibmodus ersetzen sie Tokens (keine Vorlagen). */
export function insertItems(edit: Edit, items: readonly Item[], maxSize: number): Edit | null {
  const row = rowAt(edit.input, edit.caret.path);
  const pos = edit.caret.pos;
  let remove = 0;
  if (!edit.insertMode) {
    while (remove < items.length && pos + remove < row.length && !isTemplate(row[pos + remove])) {
      remove++;
    }
  }
  const next = [...row];
  next.splice(pos, remove, ...items);
  const input = replaceRow(edit.input, edit.caret.path, next);
  if (rowSize(input) > maxSize) {
    return null;
  }
  return { ...edit, input, caret: { path: edit.caret.path, pos: pos + items.length } };
}

const NUMBER_KINDS: ReadonlySet<string> = new Set(['digit', 'dot', 'ee']);

/**
 * Beginn des Operanden direkt vor `pos` (Zahl, Klammergruppe, Variable, ans,
 * Vorlage) oder `null`. Gerät: 2+3 [n/d] 4 → 2+3/4; 77 [2nd][1/□] → 1/77.
 * UNVERIFIED: OQ-38 – Klammergruppen, Variablen, ans, Vorlagen.
 */
export function precedingOperand(row: Row, pos: number): number | null {
  const last = row[pos - 1];
  if (!last) {
    return null;
  }
  if (isTemplate(last)) {
    if (last.kind === 'pow') {
      return precedingOperand(row, pos - 1);
    }
    return pos - 1;
  }
  switch (last.kind) {
    case 'digit':
    case 'dot': {
      let start = pos - 1;
      for (;;) {
        const before = row[start - 1];
        const isNumberPart =
          before !== undefined &&
          !isTemplate(before) &&
          (NUMBER_KINDS.has(before.kind) || (before.kind === 'neg' && row[start - 2]?.kind === 'ee'));
        if (!isNumberPart) {
          return start;
        }
        start--;
      }
    }
    case 'var':
    case 'ans':
    case 'pi':
    case 'euler':
    case 'imag':
    case 'rand':
    case 'const':
      return pos - 1;
    case 'square':
    case 'factorial':
      return precedingOperand(row, pos - 1);
    case 'rparen': {
      let depth = 0;
      for (let index = pos - 1; index >= 0; index--) {
        const item = row[index];
        if (item && !isTemplate(item)) {
          if (item.kind === 'rparen') {
            depth++;
          } else if (item.kind === 'lparen' || item.kind === 'sqrtfn' || item.kind === 'fn') {
            depth--;
            if (depth === 0) {
              return index;
            }
          }
        }
      }
      return null;
    }
    default:
      return null;
  }
}

export interface TemplateOptions {
  /** Operanden vor dem Cursor übernehmen (Bruch: Zähler, n-te Wurzel: Wurzelexponent). */
  readonly pullPrevious?: boolean;
  /** Kehrwert-Vorlage: Bruch mit Zähler 1, Cursor im Nenner. */
  readonly reciprocal?: boolean;
}

/** Fügt eine FORMULAPR-Vorlage ein und setzt den Cursor in den ersten freien Platzhalter. */
export function insertTemplate(edit: Edit, kind: TemplateKind, options: TemplateOptions, maxSize: number): Edit | null {
  if (edit.caret.path.length >= MAX_DEPTH) {
    return null;
  }
  const row = rowAt(edit.input, edit.caret.path);
  let pos = edit.caret.pos;
  let template = emptyTemplate(kind);
  let slot = SLOTS[kind][0] ?? 'arg';

  if (kind === 'frac' && options.reciprocal) {
    template = { kind: 'frac', num: [{ kind: 'digit', digit: '1' }], den: [], reciprocal: true };
    slot = 'den';
  }
  const start = options.pullPrevious ? precedingOperand(row, pos) : null;
  const next = [...row];
  let caretPos = 0;
  if (start !== null && (kind === 'frac' || kind === 'root')) {
    const pulled = next.slice(start, pos);
    next.splice(start, pos - start);
    pos = start;
    if (kind === 'frac' && options.reciprocal) {
      // Gerät: 77 [2nd][1/□] → 1/77 (die Zahl davor wird Nenner).
      template = { kind, num: [{ kind: 'digit', digit: '1' }], den: pulled, reciprocal: true };
      caretPos = pulled.length;
    } else {
      template = kind === 'frac' ? { kind, num: pulled, den: [] } : { kind, index: pulled, arg: [] };
      slot = kind === 'frac' ? 'den' : 'arg';
    }
  }
  next.splice(pos, 0, template);
  const input = replaceRow(edit.input, edit.caret.path, next);
  if (rowSize(input) > maxSize) {
    return null;
  }
  return {
    input,
    insertMode: edit.insertMode,
    caret: { path: [...edit.caret.path, { index: pos, slot }], pos: caretPos },
  };
}

/**
 * [delete] (Handbuch): löscht das Element am Cursor, am Zeilenende das davor.
 * Vorlagen: siehe die Gerätebefunde in den einzelnen Fällen.
 */
export function deleteAtCaret(edit: Edit): Edit | null {
  const { path, pos } = edit.caret;
  const row = rowAt(edit.input, path);
  const before = row[pos - 1];
  if (pos === row.length && before !== undefined && isTemplate(before)) {
    // Gerät (Sitzung E): Hinter einer Vorlage leert [delete] ihren letzten Platz
    // (2³ → 2□, 1/2 → 1/□), der Cursor steht dann darin; ein weiteres [delete]
    // entfernt die leere Vorlage.
    // UNVERIFIED: OQ-41 – letzter Platz schon leer.
    const slots = SLOTS[before.kind];
    const last = slots[slots.length - 1] ?? 'arg';
    const next = row.map((item, i) => (i === pos - 1 ? withSlot(before, last, []) : item));
    return { ...edit, input: replaceRow(edit.input, path, next), caret: { path: [...path, { index: pos - 1, slot: last }], pos: 0 } };
  }
  if (pos < row.length && isTemplate(row[pos])) {
    // Gerät (Sitzung E): [delete] mit dem Cursor vor einer Vorlage (am
    // Zeilenanfang) bleibt ohne Wirkung.
    // UNVERIFIED: OQ-41 – Vorlage mitten in der Zeile (wie am Zeilenanfang angenommen).
    return null;
  }
  if (pos < row.length || row.length > 0) {
    const index = pos < row.length ? pos : pos - 1;
    const next = row.filter((_, i) => i !== index);
    return { ...edit, input: replaceRow(edit.input, path, next), caret: { path, pos: index } };
  }
  const step = path.at(-1);
  if (!step) {
    return null;
  }
  // Gerät (Sitzung E): [delete] in einem leeren Platz löst die Vorlage auf, der
  // Inhalt der übrigen Plätze bleibt stehen (2□ → 2, 1/□ → 1).
  // UNVERIFIED: OQ-41 – Lage des Cursors danach (hinter dem Inhalt der Plätze davor).
  const template = templateAt(edit.input, path);
  const slots = SLOTS[template.kind];
  const kept = slots.flatMap((slot) => slotOf(template, slot));
  const offset = slots.slice(0, slots.indexOf(step.slot)).reduce((sum, slot) => sum + slotOf(template, slot).length, 0);
  const parentPath = path.slice(0, -1);
  const parent = [...rowAt(edit.input, parentPath)];
  parent.splice(step.index, 1, ...kept);
  return { ...edit, input: replaceRow(edit.input, parentPath, parent), caret: { path: parentPath, pos: step.index + offset } };
}

/** ► (C-42): in Vorlagen hinein, zum nächsten Platzhalter, aus der Vorlage hinaus. */
export function moveRight(edit: Edit): Edit {
  const { path, pos } = edit.caret;
  const row = rowAt(edit.input, path);
  const item = row[pos];
  if (item !== undefined) {
    if (isTemplate(item)) {
      const first = SLOTS[item.kind][0] ?? 'arg';
      return { ...edit, insertMode: false, caret: { path: [...path, { index: pos, slot: first }], pos: 0 } };
    }
    return { ...edit, insertMode: false, caret: { path, pos: pos + 1 } };
  }
  const step = path.at(-1);
  if (!step) {
    return { ...edit, insertMode: false };
  }
  const template = templateAt(edit.input, path);
  const slots = SLOTS[template.kind];
  const nextSlot = slots[slots.indexOf(step.slot) + 1];
  const parentPath = path.slice(0, -1);
  if (nextSlot) {
    return { ...edit, insertMode: false, caret: { path: [...parentPath, { index: step.index, slot: nextSlot }], pos: 0 } };
  }
  return { ...edit, insertMode: false, caret: { path: parentPath, pos: step.index + 1 } };
}

/** ◄ (C-42): Spiegelbild von ►. */
export function moveLeft(edit: Edit): Edit {
  const { path, pos } = edit.caret;
  const row = rowAt(edit.input, path);
  const item = row[pos - 1];
  if (item !== undefined) {
    if (isTemplate(item)) {
      const slots = SLOTS[item.kind];
      const last = slots[slots.length - 1] ?? 'arg';
      return {
        ...edit,
        insertMode: false,
        caret: { path: [...path, { index: pos - 1, slot: last }], pos: slotOf(item, last).length },
      };
    }
    return { ...edit, insertMode: false, caret: { path, pos: pos - 1 } };
  }
  const step = path.at(-1);
  if (!step) {
    return { ...edit, insertMode: false };
  }
  const template = templateAt(edit.input, path);
  const slots = SLOTS[template.kind];
  const previousSlot = slots[slots.indexOf(step.slot) - 1];
  const parentPath = path.slice(0, -1);
  if (previousSlot) {
    return {
      ...edit,
      insertMode: false,
      caret: {
        path: [...parentPath, { index: step.index, slot: previousSlot }],
        pos: slotOf(template, previousSlot).length,
      },
    };
  }
  return { ...edit, insertMode: false, caret: { path: parentPath, pos: step.index } };
}

/**
 * ▼ / ▲ im Bruch (Handbuch): zwischen Zähler und Nenner des nächsten
 * umgebenden Bruchs, auch aus verschachtelten Vorlagen heraus. `null`, wenn
 * kein passender Bruch umgibt (dann gilt ▲/▼ für den Verlauf).
 * UNVERIFIED: OQ-37 – Cursor steht danach am Ende des Ziels.
 */
export function moveVertical(edit: Edit, direction: 'up' | 'down'): Edit | null {
  const { path } = edit.caret;
  const from = direction === 'down' ? 'num' : 'den';
  const to = direction === 'down' ? 'den' : 'num';
  for (let depth = path.length - 1; depth >= 0; depth--) {
    const step = path[depth];
    if (step?.slot !== from) {
      continue;
    }
    const prefix = path.slice(0, depth);
    const template = templateAt(edit.input, path.slice(0, depth + 1));
    if (template.kind !== 'frac') {
      continue;
    }
    return {
      ...edit,
      insertMode: false,
      caret: { path: [...prefix, { index: step.index, slot: to }], pos: slotOf(template, to).length },
    };
  }
  return null;
}

export function moveToStart(edit: Edit): Edit {
  return { ...edit, insertMode: false, caret: { path: [], pos: 0 } };
}

export function moveToEnd(edit: Edit): Edit {
  return { ...edit, insertMode: false, caret: { path: [], pos: edit.input.length } };
}
