import { appendKey, keyLogEntries, keySequenceText } from '../core/keylog';
import { keyCaption, type PrimaryKeyId } from '../core/keys';
import { restoreState, serializeState } from '../core/persist';
import { buildScreen, screenText } from '../core/screen';
import {
  APD_TIMEOUT_MS,
  CONTRAST_LEVELS,
  autoPowerOff,
  createInitialState,
  reduce,
  withRandomSeed,
  type CalcState,
} from '../core/state';
import { composeScreen } from '../lcd/compose';
import { HIGH_CONTRAST_PALETTE, contrastPalette, renderBitmap } from '../lcd/renderer';
import { h } from './dom';
import { ignoreTarget, keyFromEvent } from './keyboard';
import { createKeypad } from './keypad';
import { createLcdView } from './lcdView';
import { createPanel } from './panel';
import {
  DEFAULT_SETTINGS,
  STATE_KEY,
  ZOOM_STEP,
  browserStore,
  clampZoom,
  clearAll,
  loadSettings,
  saveSettings,
  type Settings,
  type Store,
} from './settings';

/**
 * Aufbau der App: emuliertes Gerät (Gehäuse, LCD, Tastenfeld) und die
 * davon getrennte Seitenleiste mit den Vorführhilfen (SPEC 6).
 *
 * Datenfluss (SPEC 8): Taste → core.reduce → Bildschirm-Modell → LCD-Bitmap → Canvas.
 */

// Gerät: Der Cursor blinkt etwa zweimal pro Sekunde. Festlegung der Lehrkraft
// (01.12.2026): halbe Frequenz, also einmal pro Sekunde (Umschalten alle 500 ms),
// damit das Blinken am Beamer ruhiger wirkt.
export const CURSOR_BLINK_MS = 500;
/** Verzögerung beim Speichern des Zustands (C-83). */
const SAVE_DELAY_MS = 400;

export interface AppRoots {
  /** `<main class="app">`: trägt Ansicht und Zoom. */
  readonly app: HTMLElement;
  readonly device: HTMLElement;
  /** Seitenleiste; die Vorführhilfen kommen vor die Hinweise. */
  readonly panel: HTMLElement | null;
  readonly store?: Store;
}

/** Zufälliger Startwert für rand (Gerät: nach dem Zurücksetzen jedes Mal anders). */
function randomSeed(): number {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] ?? 0;
}

function timestamp(): string {
  const now = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = h('a');
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function mountApp(roots: AppRoots): void {
  const store = roots.store ?? browserStore;
  const restored = (() => {
    const text = store.read(STATE_KEY);
    return text ? restoreState(text) : null;
  })();
  let state: CalcState = restored ?? withRandomSeed(createInitialState(), randomSeed());
  let settings: Settings = loadSettings(store);
  let loggedKeys: PrimaryKeyId[] = [];
  let blinkOn = true;
  let presses = 0;

  const lcd = createLcdView();
  const stageLcd = createLcdView(undefined, { variant: 'stage' });
  const stage = h('div', 'app__stage', stageLcd.element);
  stage.setAttribute('aria-hidden', 'true');
  roots.app.prepend(stage);

  const lastKey = h('output', 'panel__key', '–');
  lastKey.id = 'last-key';
  lastKey.setAttribute('aria-live', 'polite');

  // --- Speichern (C-83, N-13) ---
  let saveTimer: number | undefined;
  const saveNow = (): void => {
    if (saveTimer !== undefined) {
      window.clearTimeout(saveTimer);
      saveTimer = undefined;
    }
    store.write(STATE_KEY, serializeState(state));
  };
  const scheduleSave = (): void => {
    if (saveTimer !== undefined) {
      window.clearTimeout(saveTimer);
    }
    saveTimer = window.setTimeout(saveNow, SAVE_DELAY_MS);
  };
  window.addEventListener('pagehide', saveNow);

  // --- Anzeige ---
  const render = (): void => {
    const screen = buildScreen(state);
    const palette = settings.highContrast ? HIGH_CONTRAST_PALETTE : contrastPalette(state.contrast, CONTRAST_LEVELS);
    const bitmap = composeScreen(screen, blinkOn);
    lcd.setPalette(palette);
    lcd.setBitmap(bitmap);
    stageLcd.setPalette(palette);
    stageLcd.setBitmap(bitmap);
    const text = screenText(screen).filter((line) => line.length > 0);
    lcd.canvas.setAttribute('aria-label', text.length > 0 ? `Anzeige: ${text.join(' | ')}` : 'Anzeige: leer');
    lcd.canvas.dataset['screen'] = screenText(screen).join('\n');
  };

  let blinkTimer = 0;
  const restartBlink = (): void => {
    blinkOn = true;
    window.clearInterval(blinkTimer);
    blinkTimer = window.setInterval(() => {
      blinkOn = !blinkOn;
      render();
    }, CURSOR_BLINK_MS);
  };

  // --- APD (C-142, V-08) ---
  let apdTimer: number | undefined;
  const restartApd = (): void => {
    if (apdTimer !== undefined) {
      window.clearTimeout(apdTimer);
    }
    apdTimer = settings.apd
      ? window.setTimeout(() => {
          state = autoPowerOff(state);
          render();
          scheduleSave();
        }, APD_TIMEOUT_MS)
      : undefined;
  };

  // --- Tasten ---
  const apply = (id: PrimaryKeyId): void => {
    const before = state;
    state = reduce(state, id);
    if (state.resetPending && !before.resetPending) {
      state = withRandomSeed(state, randomSeed());
    }
  };

  const panel = createPanel({
    clearLog() {
      loggedKeys = [];
      panel.setLog([]);
      panel.setStatus('');
    },
    copyLog() {
      const text = keySequenceText(loggedKeys);
      if (!text) {
        panel.setStatus('Im Protokoll stehen noch keine Tasten.');
        return;
      }
      const clipboard = (navigator as Partial<Navigator>).clipboard;
      if (!clipboard) {
        panel.showText(text);
        return;
      }
      clipboard.writeText(text).then(
        () => {
          panel.setStatus(`Kopiert: ${text}`);
        },
        () => {
          panel.showText(text);
        },
      );
    },
    setLayout(layout) {
      updateSettings({ layout });
    },
    zoom(delta) {
      updateSettings({ zoom: clampZoom(settings.zoom + delta * ZOOM_STEP) });
    },
    fullscreen() {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else {
        void document.documentElement.requestFullscreen().catch(() => {
          panel.setStatus('Vollbild ist in diesem Browser nicht möglich.');
        });
      }
    },
    setHighContrast(on) {
      updateSettings({ highContrast: on });
    },
    setHighlight(on) {
      updateSettings({ highlight: on });
    },
    setApd(on) {
      updateSettings({ apd: on });
    },
    setScreenshotScale(scale) {
      updateSettings({ screenshotScale: scale });
    },
    screenshot() {
      // V-05: lokal erzeugtes PNG der Punktmatrix in ganzzahliger Vergrößerung.
      const bitmap = composeScreen(buildScreen(state), true);
      const scale = settings.screenshotScale;
      const canvas = h('canvas');
      canvas.width = bitmap.width * scale;
      canvas.height = bitmap.height * scale;
      const context = canvas.getContext('2d');
      if (!context) {
        return;
      }
      const palette = settings.highContrast ? HIGH_CONTRAST_PALETTE : contrastPalette(state.contrast, CONTRAST_LEVELS);
      renderBitmap(context, bitmap, scale, 0, palette);
      canvas.toBlob((blob) => {
        if (blob) {
          download(blob, `wtr-trainer-${timestamp()}.png`);
          panel.setStatus('Bild gespeichert.');
        }
      }, 'image/png');
    },
    reset() {
      void panel.confirm('Rechner zurücksetzen? Modi, Variablen, Verlauf, Listen und Funktionen werden gelöscht (wie [2nd][off/reset]).').then((ok) => {
        if (!ok) {
          return;
        }
        // V-07 entspricht C-141: [2nd][off/reset], danach wieder einschalten.
        for (const key of ['2nd', 'on', 'on'] as const) {
          apply(key);
        }
        restartBlink();
        render();
        saveNow();
      });
    },
    exportState() {
      download(new Blob([serializeState(state)], { type: 'application/json' }), `wtr-trainer-zustand-${timestamp()}.json`);
    },
    importState(file) {
      void file.text().then((text) => {
        const loaded = restoreState(text);
        if (!loaded) {
          panel.setStatus('Die Datei enthält keinen gültigen Zustand.');
          return;
        }
        state = loaded;
        restartBlink();
        render();
        saveNow();
        panel.setStatus('Zustand geladen.');
      });
    },
    clearAll() {
      void panel.confirm('Alle lokal gespeicherten Daten löschen? Der Rechner wird zurückgesetzt und alle Einstellungen gehen verloren.').then((ok) => {
        if (!ok) {
          return;
        }
        clearAll(store);
        state = withRandomSeed(createInitialState(), randomSeed());
        settings = DEFAULT_SETTINGS;
        loggedKeys = [];
        panel.setLog([]);
        applySettings();
        restartBlink();
        render();
        panel.setStatus('Alle lokalen Daten wurden gelöscht.');
      });
    },
  });

  const applySettings = (): void => {
    roots.app.dataset['layout'] = settings.layout;
    roots.app.dataset['contrast'] = settings.highContrast ? 'high' : 'normal';
    roots.app.style.setProperty('--zoom', String(settings.zoom));
    panel.setSettings(settings);
    restartApd();
  };

  const updateSettings = (change: Partial<Settings>): void => {
    settings = { ...settings, ...change };
    saveSettings(store, settings);
    applySettings();
    render();
  };

  const onKey = (id: PrimaryKeyId): void => {
    apply(id);
    restartBlink();
    restartApd();
    render();
    scheduleSave();
    if (settings.highlight) {
      keypad.flash(id);
    }

    presses += 1;
    loggedKeys = appendKey(loggedKeys, id);
    panel.setLog(keyLogEntries(loggedKeys));
    lastKey.value = keyCaption(id);
    lastKey.dataset['key'] = id;
    lastKey.dataset['presses'] = String(presses);
  };

  const keypad = createKeypad(onKey);

  // --- PC-Tastatur (T-30 – T-31) ---
  document.addEventListener('keydown', (event) => {
    if (ignoreTarget(event.target)) {
      return;
    }
    const interactive = event.target instanceof Element && event.target.closest('button, a, summary') !== null;
    if (interactive && (event.key === 'Enter' || event.key === ' ')) {
      return;
    }
    const id = keyFromEvent(event);
    if (!id) {
      return;
    }
    event.preventDefault();
    // Gerät: Nur die Pfeiltasten wiederholen beim Festhalten (T-22).
    if (event.repeat && !['left', 'right', 'up', 'down'].includes(id)) {
      return;
    }
    onKey(id);
  });

  const body = h(
    'div',
    'device__body',
    h('div', 'device__brand', 'WTR-Trainer'),
    h('div', 'device__lcd-window', lcd.element),
    keypad.element,
  );
  const device = h('section', 'device', body);
  device.setAttribute('aria-label', 'Emulierter Rechner');
  roots.device.replaceChildren(device);

  if (roots.panel) {
    const info = roots.panel.querySelector('.panel__info');
    const lastKeyRow = h('p', 'panel__lastkey', 'Zuletzt gedrückt: ', lastKey);
    panel.sections.firstElementChild?.append(lastKeyRow);
    roots.panel.insertBefore(panel.sections, info);
  }
  roots.app.append(panel.toolbar);

  // N-22: Hinweis auf eine neue Version (main.ts meldet sie).
  document.addEventListener('wtr-trainer:update', () => {
    panel.setStatus('Eine neue Version ist geladen und wird beim nächsten Start verwendet.');
  });

  applySettings();
  restartBlink();
  render();
}
