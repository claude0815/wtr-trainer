import { buildScreen } from './screen';
import { createInitialState, reduce, type CalcState } from './state';

/**
 * Zustand speichern und laden (SPEC C-83, N-13, V-10): als JSON, nur lokal.
 * Geladene Daten werden mit dem Anfangszustand ergänzt und geprüft; was sich
 * nicht darstellen oder bedienen lässt, wird verworfen.
 */

export const STATE_FORMAT = 'wtr-trainer-state';
export const STATE_VERSION = 1;

interface StoredState {
  readonly format: typeof STATE_FORMAT;
  readonly version: number;
  readonly state: CalcState;
}

export function serializeState(state: CalcState): string {
  const stored: StoredState = { format: STATE_FORMAT, version: STATE_VERSION, state };
  return JSON.stringify(stored);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Lädt einen gespeicherten Zustand; `null`, wenn er unbrauchbar ist. */
export function restoreState(text: string): CalcState | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!isRecord(parsed) || parsed['format'] !== STATE_FORMAT || parsed['version'] !== STATE_VERSION) {
      return null;
    }
    const saved = parsed['state'];
    if (!isRecord(saved)) {
      return null;
    }
    const base = createInitialState();
    const state = { ...base, ...saved };
    if (!Array.isArray(state.history) || !Array.isArray(state.input) || !isRecord(state.modes)) {
      return null;
    }
    // Probe: Bildschirm aufbauen und eine harmlose Taste verarbeiten.
    buildScreen(state);
    buildScreen(reduce(state, 'left'));
    return state;
  } catch {
    return null;
  }
}
