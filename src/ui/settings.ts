/**
 * Einstellungen der Vorführhilfen (SPEC 6) und lokale Speicherung (N-13).
 * Alles bleibt im Browser; Zugriffe sind abgesichert, weil der Speicher fehlen
 * oder gesperrt sein kann (privates Fenster).
 */

export type Layout = 'standard' | 'device' | 'lcd-keys' | 'lcd';

export const LAYOUTS: readonly { readonly id: Layout; readonly label: string }[] = [
  { id: 'standard', label: 'Rechner + Leiste' },
  { id: 'device', label: 'Rechner groß' },
  { id: 'lcd-keys', label: 'LCD groß + Tastatur' },
  { id: 'lcd', label: 'nur LCD' },
];

export interface Settings {
  readonly layout: Layout;
  /** Zoom des Rechners (V-04), 0.5 – 1.5. */
  readonly zoom: number;
  /** APD (C-142, V-08). Standard: an. */
  readonly apd: boolean;
  /** D-07 Hochkontrast. */
  readonly highContrast: boolean;
  /** Tasten-Hervorhebung (V-02). */
  readonly highlight: boolean;
  /** Vergrößerung des Screenshots (V-05). */
  readonly screenshotScale: number;
}

export const DEFAULT_SETTINGS: Settings = {
  layout: 'standard',
  zoom: 1,
  apd: true,
  highContrast: false,
  highlight: true,
  screenshotScale: 8,
};

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 1.5;
export const ZOOM_STEP = 0.1;

const SETTINGS_KEY = 'wtr-trainer:settings';
export const STATE_KEY = 'wtr-trainer:state';

export function clampZoom(zoom: number): number {
  return Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)) * 10) / 10;
}

function isLayout(value: unknown): value is Layout {
  return LAYOUTS.some((layout) => layout.id === value);
}

/** Liest gespeicherte Einstellungen; Unbekanntes fällt auf die Standardwerte zurück. */
export function parseSettings(text: string | null): Settings {
  if (!text) {
    return DEFAULT_SETTINGS;
  }
  try {
    const raw = JSON.parse(text) as Partial<Record<keyof Settings, unknown>>;
    return {
      layout: isLayout(raw.layout) ? raw.layout : DEFAULT_SETTINGS.layout,
      zoom: typeof raw.zoom === 'number' && Number.isFinite(raw.zoom) ? clampZoom(raw.zoom) : DEFAULT_SETTINGS.zoom,
      apd: typeof raw.apd === 'boolean' ? raw.apd : DEFAULT_SETTINGS.apd,
      highContrast: typeof raw.highContrast === 'boolean' ? raw.highContrast : DEFAULT_SETTINGS.highContrast,
      highlight: typeof raw.highlight === 'boolean' ? raw.highlight : DEFAULT_SETTINGS.highlight,
      screenshotScale: [4, 8, 12, 16].includes(raw.screenshotScale as number)
        ? (raw.screenshotScale as number)
        : DEFAULT_SETTINGS.screenshotScale,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export interface Store {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
}

/** localStorage mit try/catch (N-13). */
export const browserStore: Store = {
  read(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  write(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Speicher voll oder gesperrt: Die App läuft ohne Speichern weiter.
    }
  },
  remove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignorieren
    }
  },
};

export function loadSettings(store: Store): Settings {
  return parseSettings(store.read(SETTINGS_KEY));
}

export function saveSettings(store: Store, settings: Settings): void {
  store.write(SETTINGS_KEY, JSON.stringify(settings));
}

/** N-13: „Alle lokalen Daten löschen“. */
export function clearAll(store: Store): void {
  store.remove(SETTINGS_KEY);
  store.remove(STATE_KEY);
}
