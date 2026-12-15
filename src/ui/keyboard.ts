import { getKey, type PrimaryKeyId } from '../core/keys';

/**
 * Bedienung mit der PC-Tastatur (SPEC 3.6, T-30 – T-32).
 *
 * Buchstaben über `KeyboardEvent.code` (physische Lage, funktioniert auch mit
 * QWERTZ), Ziffern und Rechenzeichen über `KeyboardEvent.key` (Ziffernblock,
 * Klammern über Umschalt).
 */

/** T-30: Zuordnung nach physischer Taste. */
export const CODE_MAP: Readonly<Record<string, PrimaryKeyId>> = {
  KeyQ: '2nd',
  KeyW: 'mode',
  Delete: 'delete',
  ArrowLeft: 'left',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowRight: 'right',
  KeyR: 'lnlog',
  KeyT: 'math',
  KeyY: 'data',
  KeyU: 'epow',
  KeyI: 'ee',
  KeyP: 'fact',
  KeyA: 'table',
  Backspace: 'clear',
  KeyD: 'pi',
  KeyF: 'sin',
  KeyG: 'cos',
  KeyH: 'tan',
  KeyJ: 'pow',
  KeyK: 'frac',
  KeyL: 'x2',
  KeyZ: 'var',
  KeyX: 'sto',
  KeyC: 'toggle',
  KeyV: 'on',
  KeyB: 'neg',
  Enter: 'enter',
  NumpadEnter: 'enter',
};

/** T-31: Zeichen unabhängig vom Tastaturlayout (auch Ziffernblock). */
export const KEY_MAP: Readonly<Record<string, PrimaryKeyId>> = {
  '0': '0',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '.': 'dot',
  // Ziffernblock mit deutschem Layout liefert ein Komma.
  ',': 'dot',
  '(': 'lparen',
  ')': 'rparen',
  '/': 'div',
  '*': 'mul',
  '-': 'sub',
  '+': 'add',
};

export interface KeyLike {
  readonly key: string;
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
}

/** Rechner-Taste zu einem Tastaturereignis oder `null`. */
export function keyFromEvent(event: KeyLike): PrimaryKeyId | null {
  if (event.ctrlKey || event.altKey || event.metaKey) {
    return null;
  }
  return KEY_MAP[event.key] ?? CODE_MAP[event.code] ?? null;
}

/** Anzeige der physischen Taste in der Übersicht (T-32). */
const CODE_NAMES: Readonly<Record<string, string>> = {
  Delete: 'Entf',
  ArrowLeft: '←',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowRight: '→',
  Backspace: '⌫ Rücktaste',
  Enter: 'Eingabe ↵',
  NumpadEnter: 'Eingabe (Ziffernblock)',
};

export interface KeyboardHint {
  readonly pc: string;
  readonly calculator: string;
}

/** Übersicht der Tastenbelegung (V-09). */
export function keyboardHints(): KeyboardHint[] {
  const hints: KeyboardHint[] = [];
  for (const [code, id] of Object.entries(CODE_MAP)) {
    if (code === 'NumpadEnter') {
      continue;
    }
    const pc = CODE_NAMES[code] ?? code.replace(/^Key/, '');
    hints.push({ pc, calculator: getKey(id).label });
  }
  hints.push(
    { pc: '0–9 und .', calculator: 'Ziffern und Punkt' },
    { pc: '( )', calculator: '( )' },
    { pc: '/ * - +', calculator: '÷ × − +' },
  );
  return hints;
}

/** Soll das Ereignis ignoriert werden (Eingabe in Bedienelementen, offener Dialog)? */
export function ignoreTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }
  return target.closest('input, select, textarea, dialog[open], [contenteditable="true"]') !== null;
}
