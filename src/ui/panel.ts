import type { KeyLogEntry } from '../core/keylog';
import { h } from './dom';
import { keyboardHints } from './keyboard';
import { LAYOUTS, ZOOM_MAX, ZOOM_MIN, type Layout, type Settings } from './settings';

/**
 * Seitenleiste mit den Vorführhilfen (SPEC 6). Liegt außerhalb des Gehäuses und
 * erweitert den Funktionsumfang des Rechners nicht.
 */

export interface PanelActions {
  readonly clearLog: () => void;
  readonly copyLog: () => void;
  readonly setLayout: (layout: Layout) => void;
  readonly zoom: (delta: number) => void;
  readonly fullscreen: () => void;
  readonly setHighContrast: (on: boolean) => void;
  readonly setHighlight: (on: boolean) => void;
  readonly setApd: (on: boolean) => void;
  readonly setScreenshotScale: (scale: number) => void;
  readonly screenshot: () => void;
  readonly reset: () => void;
  readonly exportState: () => void;
  readonly importState: (file: File) => void;
  readonly clearAll: () => void;
}

export interface Panel {
  /** Abschnitte, die vor den Hinweisen in die Seitenleiste kommen. */
  readonly sections: HTMLElement;
  /** Kleine Leiste für Ansichten ohne Seitenleiste. */
  readonly toolbar: HTMLElement;
  /** Dialog mit der PC-Tastenbelegung. */
  readonly keyboardDialog: HTMLDialogElement;
  /** Rückfrage vor dem Zurücksetzen bzw. Löschen. */
  confirm(message: string): Promise<boolean>;
  /** Text zum Kopieren anzeigen, wenn die Zwischenablage nicht verfügbar ist. */
  showText(text: string): void;
  setLog(entries: readonly KeyLogEntry[]): void;
  setSettings(settings: Settings): void;
  setStatus(message: string): void;
}

function button(label: string, onClick: () => void, className = 'panel__button'): HTMLButtonElement {
  const element = h('button', className, label);
  element.type = 'button';
  element.addEventListener('click', onClick);
  return element;
}

/** Impressum und Datenschutzhinweis liegen zentral auf der Startseite. */
export const IMPRESSUM = 'https://svscoding.de/impressum/';
export const DATENSCHUTZ = 'https://svscoding.de/datenschutz/';

function legalLink(label: string, href: string): HTMLAnchorElement {
  const element = h('a', 'toolbar__button toolbar__link', label);
  element.href = href;
  element.target = '_blank';
  element.rel = 'noopener';
  return element;
}

function checkbox(label: string, onChange: (on: boolean) => void): { row: HTMLLabelElement; input: HTMLInputElement } {
  const input = h('input');
  input.type = 'checkbox';
  input.addEventListener('change', () => {
    onChange(input.checked);
  });
  return { row: h('label', 'panel__check', input, label), input };
}

function section(title: string, id: string, ...children: Node[]): HTMLElement {
  const heading = h('h2', 'panel__heading', title);
  heading.id = id;
  const element = h('section', 'panel__card', heading, ...children);
  element.setAttribute('aria-labelledby', id);
  return element;
}

export function createPanel(actions: PanelActions): Panel {
  // --- Tastenprotokoll (V-01, V-06) ---
  const log = h('ol', 'keylog');
  log.setAttribute('aria-label', 'Zuletzt gedrückte Tasten');
  const logEmpty = h('p', 'keylog__empty', 'Noch keine Taste gedrückt.');
  const status = h('p', 'panel__status');
  status.setAttribute('role', 'status');
  const logSection = section(
    'Tastenprotokoll',
    'log-title',
    log,
    logEmpty,
    h('div', 'panel__row', button('Als Text kopieren', actions.copyLog), button('Leeren', actions.clearLog)),
    status,
  );

  // --- Ansicht (V-03, V-04, D-07) ---
  const layoutButtons = LAYOUTS.map((layout) => {
    const element = button(layout.label, () => {
      actions.setLayout(layout.id);
    }, 'panel__segment');
    element.dataset['layout'] = layout.id;
    return element;
  });
  const zoomValue = h('output', 'panel__zoom');
  const zoomOut = button('−', () => {
    actions.zoom(-1);
  }, 'panel__button panel__button--square');
  zoomOut.setAttribute('aria-label', 'Verkleinern');
  const zoomIn = button('+', () => {
    actions.zoom(1);
  }, 'panel__button panel__button--square');
  zoomIn.setAttribute('aria-label', 'Vergrößern');
  const contrast = checkbox('Hoher Kontrast (LCD)', actions.setHighContrast);
  const highlight = checkbox('Gedrückte Taste hervorheben', actions.setHighlight);
  const viewSection = section(
    'Ansicht',
    'view-title',
    h('div', 'panel__segments', ...layoutButtons),
    h('div', 'panel__row', h('span', 'panel__label', 'Zoom'), zoomOut, zoomValue, zoomIn, button('Vollbild', actions.fullscreen)),
    contrast.row,
    highlight.row,
  );

  // --- Rechner und Daten (V-05, V-07 – V-10, N-13) ---
  const apd = checkbox('Automatisch abschalten nach 3 Minuten (APD)', actions.setApd);
  const scale = h('select', 'panel__select');
  for (const value of [4, 8, 12, 16]) {
    const option = h('option', undefined, `${value}×`);
    option.value = String(value);
    scale.append(option);
  }
  scale.setAttribute('aria-label', 'Vergrößerung des Bildes');
  scale.addEventListener('change', () => {
    actions.setScreenshotScale(Number(scale.value));
  });
  const fileInput = h('input', 'panel__file');
  fileInput.type = 'file';
  fileInput.accept = 'application/json,.json';
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) {
      actions.importState(file);
    }
    fileInput.value = '';
  });
  const keyboardDialog = createKeyboardDialog();
  const toolsSection = section(
    'Rechner und Daten',
    'tools-title',
    h('div', 'panel__row', button('LCD als Bild speichern', actions.screenshot), scale),
    h('div', 'panel__row', button('Zurücksetzen …', actions.reset), button('PC-Tastatur', () => {
      keyboardDialog.showModal();
    })),
    apd.row,
    h(
      'div',
      'panel__row',
      button('Zustand speichern', actions.exportState),
      button('Zustand laden', () => {
        fileInput.click();
      }),
      fileInput,
    ),
    h('div', 'panel__row', button('Alle lokalen Daten löschen …', actions.clearAll, 'panel__button panel__button--danger')),
  );

  // --- Leiste für Ansichten ohne Seitenleiste ---
  const toolbarLayouts = LAYOUTS.map((layout) => {
    const element = button(layout.label, () => {
      actions.setLayout(layout.id);
    }, 'toolbar__button');
    element.dataset['layout'] = layout.id;
    return element;
  });
  const toolbar = h(
    'nav',
    'toolbar',
    ...toolbarLayouts,
    button('Vollbild', actions.fullscreen, 'toolbar__button'),
    // Ohne Seitenleiste sind die Hinweise nicht zu sehen; Impressum und Datenschutz bleiben mit einem Klick erreichbar.
    legalLink('Impressum', IMPRESSUM),
    legalLink('Datenschutz', DATENSCHUTZ),
  );
  toolbar.setAttribute('aria-label', 'Ansicht');

  // --- Rückfrage und Textdialog ---
  const confirmText = h('p', 'dialog__text');
  confirmText.id = 'confirm-text';
  const confirmDialog = h(
    'dialog',
    'dialog',
    h('form', 'dialog__form', confirmText, h('div', 'panel__row dialog__actions', dialogButton('Abbrechen', 'cancel'), dialogButton('Ja', 'ok'))),
  );
  confirmDialog.querySelector('form')?.setAttribute('method', 'dialog');
  confirmDialog.setAttribute('aria-labelledby', 'confirm-text');
  const textArea = h('textarea', 'dialog__textarea');
  textArea.readOnly = true;
  textArea.setAttribute('aria-label', 'Tastenfolge');
  textArea.rows = 3;
  const textDialog = h(
    'dialog',
    'dialog',
    h('form', 'dialog__form', h('p', 'dialog__text', 'Tastenfolge zum Kopieren:'), textArea, h('div', 'panel__row dialog__actions', dialogButton('Schließen', 'close'))),
  );
  textDialog.querySelector('form')?.setAttribute('method', 'dialog');
  textDialog.setAttribute('aria-label', 'Tastenfolge kopieren');

  const sections = h('div', 'panel__sections', logSection, viewSection, toolsSection, keyboardDialog, confirmDialog, textDialog);

  return {
    sections,
    toolbar,
    keyboardDialog,
    confirm(message) {
      confirmText.textContent = message;
      confirmDialog.returnValue = '';
      confirmDialog.showModal();
      return new Promise((resolve) => {
        confirmDialog.addEventListener(
          'close',
          () => {
            resolve(confirmDialog.returnValue === 'ok');
          },
          { once: true },
        );
      });
    },
    showText(text) {
      textArea.value = text;
      textDialog.showModal();
      textArea.select();
    },
    setLog(entries) {
      log.replaceChildren(
        ...entries.map((entry) => {
          const item = h('li', `keylog__key${entry.second ? ' keylog__key--second' : ''}${entry.pending ? ' keylog__key--pending' : ''}`);
          if (entry.second) {
            item.append(h('span', 'keylog__2nd', '2nd'), ' ', entry.label);
          } else {
            item.append(entry.label);
          }
          return item;
        }),
      );
      logEmpty.hidden = entries.length > 0;
      log.lastElementChild?.scrollIntoView({ block: 'nearest', inline: 'end' });
    },
    setSettings(settings) {
      for (const element of [...layoutButtons, ...toolbarLayouts]) {
        element.setAttribute('aria-pressed', String(element.dataset['layout'] === settings.layout));
      }
      zoomValue.textContent = `${Math.round(settings.zoom * 100)} %`;
      zoomOut.disabled = settings.zoom <= ZOOM_MIN;
      zoomIn.disabled = settings.zoom >= ZOOM_MAX;
      contrast.input.checked = settings.highContrast;
      highlight.input.checked = settings.highlight;
      apd.input.checked = settings.apd;
      scale.value = String(settings.screenshotScale);
    },
    setStatus(message) {
      status.textContent = message;
    },
  };
}

function dialogButton(label: string, value: string): HTMLButtonElement {
  const element = h('button', 'panel__button', label);
  element.value = value;
  return element;
}

/** V-09: Übersicht der PC-Tastenbelegung. */
function createKeyboardDialog(): HTMLDialogElement {
  const rows = keyboardHints().map((hint) => h('tr', undefined, h('td', 'kbd-cell', hint.pc), h('td', undefined, hint.calculator)));
  const table = h(
    'table',
    'kbd-table',
    h('thead', undefined, h('tr', undefined, h('th', undefined, 'PC-Taste'), h('th', undefined, 'Rechner-Taste'))),
    h('tbody', undefined, ...rows),
  );
  const form = h(
    'form',
    'dialog__form',
    h('h2', 'panel__heading', 'Bedienung mit der PC-Tastatur'),
    h('p', 'dialog__text', 'Die Buchstaben gelten nach ihrer Lage auf der Tastatur (auch mit QWERTZ); Ziffern auch über den Ziffernblock.'),
    table,
    h('div', 'panel__row dialog__actions', dialogButton('Schließen', 'close')),
  );
  form.setAttribute('method', 'dialog');
  const dialog = h('dialog', 'dialog dialog--wide', form);
  dialog.setAttribute('aria-label', 'PC-Tastenbelegung');
  return dialog;
}
