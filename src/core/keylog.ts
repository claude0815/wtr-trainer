import { getKey, keyCaption, secondFunctionOf, type PrimaryKeyId, type SecondKeyId } from './keys';

/**
 * Tastenprotokoll (SPEC V-01, V-06): gedrückte Tasten als Einträge und als
 * Text für Arbeitsblätter, z. B. `[2nd][√] 25 [enter]`.
 *
 * `[2nd]` und die folgende Taste bilden einen Eintrag „2nd + Aufdruck“, wenn die
 * Taste eine Zweitfunktion hat. Ziffern und Punkt stehen ohne Klammern und
 * werden zu Zahlen zusammengefasst.
 */

export interface KeyLogEntry {
  /** Tasten dieses Eintrags (eine Taste oder `2nd` + Taste). */
  readonly keys: readonly PrimaryKeyId[];
  /** Zweitfunktion, falls `2nd` + Taste. */
  readonly second?: SecondKeyId;
  /** Aufdruck für die Anzeige im Protokoll. */
  readonly label: string;
  /** `2nd` wurde gedrückt, die nächste Taste fehlt noch. */
  readonly pending?: boolean;
}

/** Höchstzahl gespeicherter Tasten im Protokoll. */
export const MAX_LOGGED_KEYS = 200;

const PLAIN_KEYS: ReadonlySet<string> = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'dot']);

/** Fasst `2nd` mit der folgenden Taste zusammen. */
export function keyLogEntries(keys: readonly PrimaryKeyId[]): KeyLogEntry[] {
  const entries: KeyLogEntry[] = [];
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i] as PrimaryKeyId;
    const next = keys[i + 1];
    if (key === '2nd') {
      if (next === undefined) {
        entries.push({ keys: [key], label: '2nd', pending: true });
        continue;
      }
      const second = secondFunctionOf(next);
      if (second && next !== '2nd') {
        const label = getKey(next).second?.label ?? second;
        entries.push({ keys: [key, next], second, label });
        i++;
        continue;
      }
    }
    entries.push({ keys: [key], label: getKey(key).label });
  }
  return entries;
}

/** Text der Tastenfolge (V-06): `[2nd][√] 25 [enter]`. */
export function keySequenceText(keys: readonly PrimaryKeyId[]): string {
  const parts: string[] = [];
  let number = '';
  const flush = (): void => {
    if (number) {
      parts.push(number);
      number = '';
    }
  };
  for (const entry of keyLogEntries(keys)) {
    const only = entry.keys.length === 1 ? entry.keys[0] : undefined;
    if (only !== undefined && PLAIN_KEYS.has(only)) {
      number += only === 'dot' ? '.' : only;
      continue;
    }
    flush();
    parts.push(entry.second ? keyCaption(entry.second) : entry.pending ? '[2nd]' : keyCaption(entry.keys[0] ?? '2nd'));
  }
  flush();
  return parts.join(' ');
}

/** Hängt eine Taste an und begrenzt die Länge. */
export function appendKey(keys: readonly PrimaryKeyId[], key: PrimaryKeyId): PrimaryKeyId[] {
  const next = [...keys, key];
  return next.length > MAX_LOGGED_KEYS ? next.slice(next.length - MAX_LOGGED_KEYS) : next;
}
