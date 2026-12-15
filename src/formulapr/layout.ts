import { SLOTS, isTemplate, slotOf, type Caret, type Item, type Row, type Step, type Template } from '../core/expr';
import { tokenGlyphs } from '../core/tokens';
import { LARGE_CELL_WIDTH, LARGE_GLYPH_HEIGHT, SMALL_FONT, SMALL_GLYPH_HEIGHT, SMALL_LETTER_SPACING } from '../lcd/fonts';

/**
 * Layout-Engine für FORMULAPR (SPEC D-08): Box-Modell mit Breite, Ober- und
 * Unterlänge bezogen auf die Grundlinie. Koordinaten: x nach rechts, y nach
 * unten, Grundlinie bei y = 0; eine Glyphe belegt die Zeilen −Höhe … −1.
 *
 * Gesichert (Handbuch-Abbildungen): Zähler, Nenner, Exponenten und
 * Wurzelexponenten in kleiner Schrift; Quadratwurzel mit Überstrich; leere
 * Platzhalter als gepunktetes Kästchen (Gerätefoto).
 * UNVERIFIED: OQ-02 – genaue Abstände und Höhen.
 */

export type FontSize = 'large' | 'small';

export type DrawOp =
  | { readonly kind: 'glyph'; readonly font: FontSize; readonly glyph: string; readonly x: number; readonly y: number }
  | { readonly kind: 'hline'; readonly x: number; readonly y: number; readonly w: number }
  | { readonly kind: 'pixel'; readonly x: number; readonly y: number }
  | { readonly kind: 'placeholder'; readonly x: number; readonly y: number; readonly w: number; readonly h: number };

export interface CaretSlot {
  readonly path: readonly Step[];
  readonly pos: number;
  /** Linke Kante der Cursorzelle. */
  readonly x: number;
  /** Oberste Zeile der Cursorzelle. */
  readonly y: number;
  readonly size: FontSize;
  /** Steht der Cursor in einem leeren Platzhalter? */
  readonly placeholder: boolean;
}

export interface Box {
  readonly width: number;
  readonly ascent: number;
  readonly descent: number;
  readonly ops: readonly DrawOp[];
  readonly carets: readonly CaretSlot[];
}

export const CURSOR_WIDTH: Readonly<Record<FontSize, number>> = { large: 5, small: 3 };
export const CURSOR_HEIGHT: Readonly<Record<FontSize, number>> = { large: LARGE_GLYPH_HEIGHT, small: SMALL_GLYPH_HEIGHT };
const ADVANCE_PLACEHOLDER: Readonly<Record<FontSize, number>> = { large: LARGE_CELL_WIDTH, small: 4 };
/** Hochstellung: Unterkante des Exponenten über der Grundlinie. */
const RAISE: Readonly<Record<FontSize, number>> = { large: 4, small: 3 };
/** Zeile des Bruchstrichs relativ zur Grundlinie. */
const BAR: Readonly<Record<FontSize, number>> = { large: -4, small: -3 };

function glyphAdvance(glyph: string, size: FontSize): number {
  if (size === 'large') {
    return LARGE_CELL_WIDTH;
  }
  return (SMALL_FONT.get(glyph)?.width ?? 3) + SMALL_LETTER_SPACING;
}

function shift(op: DrawOp, dx: number, dy: number): DrawOp {
  return { ...op, x: op.x + dx, y: op.y + dy };
}

function shiftCaret(caret: CaretSlot, dx: number, dy: number): CaretSlot {
  return { ...caret, x: caret.x + dx, y: caret.y + dy };
}

/** Setzt eine Box mit ihrer Grundlinie an (dx, dy) in eine andere ein. */
function place(box: Box, dx: number, dy: number): { ops: DrawOp[]; carets: CaretSlot[] } {
  return {
    ops: box.ops.map((op) => shift(op, dx, dy)),
    carets: box.carets.map((caret) => shiftCaret(caret, dx, dy)),
  };
}

function caretAt(path: readonly Step[], pos: number, x: number, size: FontSize, placeholder = false): CaretSlot {
  return { path, pos, x, y: -CURSOR_HEIGHT[size], size, placeholder };
}

/** Setzt Boxen nebeneinander auf eine gemeinsame Grundlinie. */
function hcat(boxes: readonly Box[]): Box {
  const ops: DrawOp[] = [];
  const carets: CaretSlot[] = [];
  let x = 0;
  let ascent = 0;
  let descent = 0;
  for (const box of boxes) {
    const placed = place(box, x, 0);
    ops.push(...placed.ops);
    carets.push(...placed.carets);
    ascent = Math.max(ascent, box.ascent);
    descent = Math.max(descent, box.descent);
    x += box.width;
  }
  return { width: x, ascent, descent, ops, carets };
}

/** Tiefstellung (Basis von log□): kleine Schrift, Grundlinie 2 Pixel unter der Zeile. */
const SUB_DROP = 2;

function subscript(inner: Box): Box {
  const dy = SUB_DROP + inner.descent;
  const placed = place(inner, 0, dy);
  return {
    width: inner.width + 1,
    ascent: Math.max(inner.ascent - dy, 0),
    descent: dy + inner.descent,
    ops: placed.ops,
    carets: placed.carets,
  };
}

/** Klammern um einen Inhalt (Argument von log□(□), Term von Σ und Π). */
function parenthesized(inner: Box, size: FontSize): Box {
  return hcat([layoutGlyphs(['('], size), inner, layoutGlyphs([')'], size)]);
}

/** Superskript (Exponent, x²): kleine Schrift, angehoben. */
function superscript(inner: Box, size: FontSize): Box {
  const dy = -RAISE[size] - inner.descent;
  const placed = place(inner, 0, dy);
  return {
    width: inner.width,
    ascent: Math.max(-(dy - inner.ascent), 0),
    descent: 0,
    ops: placed.ops,
    carets: placed.carets,
  };
}

function layoutTemplate(
  template: Template,
  size: FontSize,
  path: readonly Step[],
  index: number,
  caret: Caret | undefined,
): Box {
  const slotPath = (slot: Step['slot']): Step[] => [...path, { index, slot }];
  const slotBox = (slot: Step['slot'], slotSize: FontSize): Box =>
    layoutRow(slotOf(template, slot), slotSize, slotPath(slot), caret);

  switch (template.kind) {
    case 'pow':
      return superscript(slotBox('exp', 'small'), size);
    case 'frac': {
      const num = slotBox('num', 'small');
      const den = slotBox('den', 'small');
      const width = Math.max(num.width, den.width) + 2;
      const bar = BAR[size];
      const numBaseline = bar - 1 - num.descent;
      const denBaseline = bar + 2 + den.ascent;
      const top = place(num, Math.floor((width - num.width) / 2), numBaseline);
      const bottom = place(den, Math.floor((width - den.width) / 2), denBaseline);
      return {
        width: width + 1,
        ascent: -(numBaseline - num.ascent),
        descent: Math.max(denBaseline + den.descent, 0),
        ops: [{ kind: 'hline', x: 0, y: bar, w: width }, ...top.ops, ...bottom.ops],
        carets: [...top.carets, ...bottom.carets],
      };
    }
    case 'sqrt':
    case 'root': {
      const arg = slotBox('arg', size);
      const index = template.kind === 'root' ? slotBox('index', 'small') : null;
      const signX = index ? Math.max(0, index.width - 1) : 0;
      const top = -arg.ascent - 2;
      const bottom = arg.descent - 1;
      const stroke = signX + 2;
      const ops: DrawOp[] = [
        { kind: 'pixel', x: signX, y: bottom - 2 },
        { kind: 'pixel', x: signX + 1, y: bottom - 1 },
        { kind: 'pixel', x: signX + 1, y: bottom },
      ];
      for (let y = top; y <= bottom; y++) {
        ops.push({ kind: 'pixel', x: stroke, y });
      }
      const argX = stroke + 2;
      ops.push({ kind: 'hline', x: stroke, y: top, w: argX - stroke + arg.width });
      const placedArg = place(arg, argX, 0);
      ops.push(...placedArg.ops);
      const carets = [...placedArg.carets];
      let ascent = -top;
      if (index) {
        const indexBaseline = bottom - 3 - index.descent;
        const placedIndex = place(index, 0, indexBaseline);
        ops.push(...placedIndex.ops);
        carets.unshift(...placedIndex.carets);
        ascent = Math.max(ascent, -(indexBaseline - index.ascent));
      }
      return { width: argX + arg.width + 1, ascent, descent: Math.max(arg.descent, 0), ops, carets };
    }
    case 'exp':
      return hcat([layoutGlyphs(['e'], size), superscript(slotBox('exp', 'small'), size)]);
    case 'pow10':
      return hcat([layoutGlyphs(['1', '0'], size), superscript(slotBox('exp', 'small'), size)]);
    case 'logbase':
      return hcat([
        layoutGlyphs(['l', 'o', 'g'], size),
        subscript(slotBox('base', 'small')),
        parenthesized(slotBox('arg', size), size),
      ]);
    case 'abs': {
      // Handbuch-Abbildung „|⁻√5|“: senkrechte Striche über die ganze Höhe.
      const arg = slotBox('arg', size);
      const placed = place(arg, 2, 0);
      const ops: DrawOp[] = [...placed.ops];
      for (let y = -arg.ascent; y <= arg.descent - 1; y++) {
        ops.push({ kind: 'pixel', x: 0, y }, { kind: 'pixel', x: arg.width + 3, y });
      }
      return { width: arg.width + 5, ascent: arg.ascent, descent: arg.descent, ops, carets: placed.carets };
    }
    case 'sum':
    case 'prod': {
      // Handbuch-Abbildungen: obere Grenze über dem Zeichen, „x=untere“ darunter, Term in Klammern.
      const upper = slotBox('upper', 'small');
      const lower = hcat([layoutGlyphs(['var:x', '='], 'small'), slotBox('lower', 'small')]);
      const symbol = layoutGlyphs([template.kind === 'sum' ? 'Σ' : 'Π'], 'large');
      const column = Math.max(symbol.width, upper.width, lower.width);
      const upperBaseline = -symbol.ascent - 1 - upper.descent;
      const lowerBaseline = 1 + lower.ascent;
      const placedSymbol = place(symbol, Math.floor((column - symbol.width) / 2), 0);
      const placedUpper = place(upper, Math.floor((column - upper.width) / 2), upperBaseline);
      const placedLower = place(lower, Math.floor((column - lower.width) / 2), lowerBaseline);
      const bodyBox = parenthesized(slotBox('body', size), size);
      const body = place(bodyBox, column + 1, 0);
      return {
        width: column + 1 + bodyBox.width,
        ascent: Math.max(-(upperBaseline - upper.ascent), bodyBox.ascent),
        descent: Math.max(lowerBaseline + lower.descent, bodyBox.descent),
        ops: [...placedSymbol.ops, ...placedUpper.ops, ...placedLower.ops, ...body.ops],
        carets: [...placedLower.carets, ...placedUpper.carets, ...body.carets],
      };
    }
  }
}

function layoutToken(item: Item, size: FontSize): Box {
  if (isTemplate(item)) {
    throw new Error('Vorlage statt Token');
  }
  if (item.kind === 'square') {
    return superscript(layoutGlyphs(['2'], 'small'), size);
  }
  return layoutGlyphs(tokenGlyphs(item), size);
}

function layoutGlyphs(glyphs: readonly string[], size: FontSize): Box {
  const ops: DrawOp[] = [];
  let x = 0;
  const height = size === 'large' ? LARGE_GLYPH_HEIGHT : SMALL_GLYPH_HEIGHT;
  let descent = 0;
  for (const glyph of glyphs) {
    if (glyph.startsWith('sub:')) {
      // Tiefgestellter Index (Konstanten wie Nₐ, mₑ): kleine Schrift, abgesenkt.
      const inner = glyph.slice(4);
      ops.push({ kind: 'glyph', font: 'small', glyph: inner, x, y: SUB_DROP - SMALL_GLYPH_HEIGHT + 1 });
      x += glyphAdvance(inner, 'small');
      descent = Math.max(descent, SUB_DROP + 1);
    } else {
      ops.push({ kind: 'glyph', font: size, glyph, x, y: -height });
      x += glyphAdvance(glyph, size);
    }
  }
  return { width: x, ascent: height, descent, ops, carets: [] };
}

/** Öffnet das Token eine Klammer („(“, „sin(“, „√(“ …)? */
function opensParenthesis(item: Item): boolean {
  return !isTemplate(item) && tokenGlyphs(item).at(-1) === '(';
}

/** Hohe Klammer aus Pixeln von `top` bis `bottom` (einschließlich). */
function tallParenthesis(x: number, top: number, bottom: number, open: boolean): DrawOp[] {
  const inner = open ? x + 1 : x + 3;
  const outer = open ? x + 3 : x + 1;
  const ops: DrawOp[] = [
    { kind: 'pixel', x: outer, y: top },
    { kind: 'pixel', x: x + 2, y: top + 1 },
    { kind: 'pixel', x: x + 2, y: bottom - 1 },
    { kind: 'pixel', x: outer, y: bottom },
  ];
  for (let y = top + 2; y <= bottom - 2; y++) {
    ops.push({ kind: 'pixel', x: inner, y });
  }
  return ops;
}

/**
 * Handbuch-Abbildungen „sin(π/6)“, „tan⁻¹(7/3)“: Klammern umfassen einen Bruch
 * in voller Höhe. Klammern um normal hohe Inhalte bleiben Zeichen.
 */
function stretchParentheses(row: Row, boxes: readonly Box[], itemOps: DrawOp[][], size: FontSize): void {
  if (size !== 'large') {
    return;
  }
  const open: number[] = [];
  row.forEach((item, index) => {
    if (opensParenthesis(item)) {
      open.push(index);
      return;
    }
    if (isTemplate(item) || item.kind !== 'rparen') {
      return;
    }
    const start = open.pop();
    if (start === undefined) {
      return;
    }
    let top = LARGE_GLYPH_HEIGHT;
    let bottom = 0;
    for (let i = start + 1; i < index; i++) {
      top = Math.max(top, boxes[i]?.ascent ?? 0);
      bottom = Math.max(bottom, boxes[i]?.descent ?? 0);
    }
    if (top <= LARGE_GLYPH_HEIGHT && bottom === 0) {
      return;
    }
    for (const [at, isOpen] of [
      [start, true],
      [index, false],
    ] as const) {
      const ops = itemOps[at] ?? [];
      // „(“ ist die letzte Glyphe des öffnenden Tokens, „)“ die einzige des schließenden.
      const glyph = isOpen ? ops.length - 1 : 0;
      const target = ops[glyph];
      if (target) {
        ops.splice(glyph, 1, ...tallParenthesis(target.x, -top, bottom - 1, isOpen));
      }
    }
  });
}

function samePath(a: readonly Step[], b: readonly Step[]): boolean {
  return (
    a.length === b.length &&
    a.every((step, i) => {
      const other = b[i];
      return other !== undefined && step.index === other.index && step.slot === other.slot;
    })
  );
}

/**
 * Setzt eine Zeile; leere Zeilen werden als Platzhalter dargestellt.
 *
 * @param caret Cursor der Eingabezeile: Steht er am Ende eines Platzhalters, macht
 *   der Inhalt Platz für ihn, damit er nichts überdeckt (z. B. die Klammer in „Σ(x*2▮)“).
 */
export function layoutRow(row: Row, size: FontSize, path: readonly Step[] = [], caret?: Caret): Box {
  const height = CURSOR_HEIGHT[size];
  if (row.length === 0) {
    const w = CURSOR_WIDTH[size];
    return {
      width: path.length === 0 ? 0 : ADVANCE_PLACEHOLDER[size],
      ascent: height,
      descent: 0,
      ops: path.length === 0 ? [] : [{ kind: 'placeholder', x: 0, y: -height, w, h: height }],
      carets: [caretAt(path, 0, 0, size, path.length > 0)],
    };
  }
  const itemOps: DrawOp[][] = [];
  const boxes: Box[] = [];
  const carets: CaretSlot[] = [];
  let x = 0;
  let ascent = height;
  let descent = 0;
  row.forEach((item, index) => {
    carets.push(caretAt(path, index, x, size));
    const box = isTemplate(item) ? layoutTemplate(item, size, path, index, caret) : layoutToken(item, size);
    const placed = place(box, x, 0);
    itemOps.push(placed.ops);
    boxes.push(box);
    carets.push(...placed.carets);
    ascent = Math.max(ascent, box.ascent);
    descent = Math.max(descent, box.descent);
    x += box.width;
  });
  stretchParentheses(row, boxes, itemOps, size);
  const ops = itemOps.flat();
  carets.push(caretAt(path, row.length, x, size));
  const cursorAtEnd = caret !== undefined && path.length > 0 && caret.pos === row.length && samePath(caret.path, path);
  return { width: cursorAtEnd ? x + CURSOR_WIDTH[size] : x, ascent, descent, ops, carets };
}

/** Cursorposition zu Pfad und Position. */
export function findCaret(box: Box, path: readonly Step[], pos: number): CaretSlot | undefined {
  const key = JSON.stringify(path);
  return box.carets.find((caret) => caret.pos === pos && JSON.stringify(caret.path) === key);
}

/** Anzahl der Platzhalter einer Vorlage (für Tests). */
export function slotCount(template: Template): number {
  return SLOTS[template.kind].length;
}
