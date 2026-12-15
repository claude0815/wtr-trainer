/**
 * Sichtbarer Ausschnitt der Eingabezeile beim horizontalen Blättern (C-21), in Pixeln.
 *
 * Gerät (Lehrkraft): Passt die Eingabe nicht mehr in die Zeile, wechselt die Anzeige
 * und zeigt an, dass nicht alles sichtbar ist; weitere Eingaben sind möglich.
 * Gerätefoto (Verlauf): „▶“ am Zeilenende markiert verborgenen Text rechts.
 *
 * UNVERIFIED: OQ-32 – „◀“ am Zeilenanfang für verborgenen Text links, genaue
 * Schwelle (15 oder 16 Zeichen) und Lage der Markierungen in der Eingabezeile.
 */

/** Breite einer Textzeile in Pixeln (16 Zeichen à 6 Pixel). */
export const LINE_WIDTH = 96;
/** Breite einer Markierung ◀ bzw. ▶ (eine Zeichenzelle). */
export const MARKER_WIDTH = 6;
export const MORE_LEFT = '◀';
export const MORE_RIGHT = '▶';

export interface EditWindow {
  /** Erste sichtbare Pixelspalte der Eingabe. */
  readonly scroll: number;
  /** Sichtbare Breite (ohne Markierungen). */
  readonly width: number;
  readonly moreLeft: boolean;
  readonly moreRight: boolean;
}

/**
 * Bestimmt den Ausschnitt so, dass der Cursor sichtbar bleibt und sich der
 * Ausschnitt so wenig wie möglich verschiebt.
 *
 * @param totalWidth Breite der Eingabe einschließlich einer Cursorzelle am Ende
 * @param caretLeft linke Kante der Cursorzelle
 * @param caretRight rechte Kante der Cursorzelle (exklusiv)
 */
export function editWindow(totalWidth: number, caretLeft: number, caretRight: number, previousScroll: number): EditWindow {
  if (totalWidth <= LINE_WIDTH) {
    return { scroll: 0, width: LINE_WIDTH, moreLeft: false, moreRight: false };
  }
  let scroll = Math.max(0, Math.min(previousScroll, totalWidth - 1));
  for (let step = 0; step < 4; step++) {
    const moreLeft = scroll > 0;
    let width = LINE_WIDTH - (moreLeft ? MARKER_WIDTH : 0);
    const moreRight = scroll + width < totalWidth;
    if (moreRight) {
      width -= MARKER_WIDTH;
    }
    if (caretLeft < scroll) {
      scroll = caretLeft;
    } else if (caretRight > scroll + width) {
      scroll = caretRight - width;
    } else {
      return { scroll, width, moreLeft, moreRight };
    }
  }
  /* v8 ignore next 2 -- nach höchstens drei Korrekturen stabil */
  return editWindow(totalWidth, caretLeft, caretRight, scroll);
}
