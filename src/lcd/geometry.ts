/**
 * Geometrie des emulierten Displays (SPEC C-20, D-02, D-03).
 *
 * Gesichert (Handbuch): Die Anzeige zeigt bis zu 4 Zeilen à 16 Zeichen.
 * Dieses Textraster bestimmt das Verhalten (Blättern, Umbruch, Ergebnisposition).
 *
 * Die Pixelwerte sind eine eigene Festlegung: Die Pixelschrift muss dem Gerät
 * nur funktional entsprechen (D-03), nicht pixelgleich sein. Abbildungen im
 * Handbuch passen dazu: Zeichenraster 6 × 8 Pixel, Textzeilen auf 96 × 32 Pixel,
 * darüber eine schmale Statuszeile; der Mode-Bildschirm nutzt die volle Höhe
 * für 5 Zeilen in kleiner Schrift.
 *
 * Offen ist, wie viel Platz FORMULAPR-Elemente belegen (OQ-02, Phase 2).
 */

export const TEXT_COLUMNS = 16;
export const TEXT_ROWS = 4;

/** Breite einer Zeichenzelle in LCD-Pixeln (Glyphe 5 px + 1 px Abstand). */
export const CHAR_PITCH_X = 6;
/** Höhe einer Textzeile in LCD-Pixeln (Glyphe 7 px + 1 px Abstand). */
export const LINE_PITCH_Y = 8;
/** Höhe der Statuszeile mit den Indikatoren (C-11, D-04): 5 Pixel Schrift + 1 Pixel Abstand. */
export const STATUS_BAR_HEIGHT = 6;

/** Breite der Punktmatrix in LCD-Pixeln. */
export const LCD_WIDTH = TEXT_COLUMNS * CHAR_PITCH_X;
/** Höhe der Punktmatrix in LCD-Pixeln, inklusive Statuszeile. */
export const LCD_HEIGHT = STATUS_BAR_HEIGHT + TEXT_ROWS * LINE_PITCH_Y;
