import {
  ARROW_KEY_IDS,
  KEYS,
  isArrowKey,
  isPrimaryKeyId,
  type ArrowKeyId,
  type KeyDef,
  type PrimaryKeyId,
} from '../core/keys';
import { h } from './dom';
import { dpadDirection } from './dpad';
import { accessibleKeyName, ariaLabelFor, primaryLabel, secondLabel } from './keyLabels';

/**
 * Tastenfeld des emulierten Rechners (SPEC 3.1, 3.2, 3.5).
 *
 * - Reagiert auf `pointerdown` ohne Verzögerung (T-20).
 * - Zeigt den gedrückten Zustand (T-21).
 * - Pfeiltasten wiederholen bei langem Drücken (T-22).
 * - Kein Scrollen, Markieren oder Kontextmenü auf den Tasten (T-23).
 * - Eine physische Taste löst pro Berührung genau eine Eingabe aus, auch bei
 *   mehreren gleichzeitigen Berührungen (T-25).
 */

// Gerät (Sitzung E): Nur die Pfeiltasten wiederholen beim Gedrückthalten.
// UNVERIFIED: OQ-14 – Verzögerung und Takt des Auto-Repeats am Gerät messen.
export const REPEAT_DELAY_MS = 500;
// UNVERIFIED: OQ-14
export const REPEAT_INTERVAL_MS = 100;
/** Mindestdauer der Drück-Darstellung, damit auch kurze Tipper sichtbar sind. */
export const PRESS_MIN_VISIBLE_MS = 120;
/** V-02: Die gedrückte Taste leuchtet am Beamer gut sichtbar auf (300–500 ms). */
export const FLASH_MS = 400;

export type KeyHandler = (id: PrimaryKeyId) => void;

interface ActivePress {
  /** Element, das die physische Taste darstellt (Button oder Steuerkreuz). */
  readonly keyElement: HTMLElement;
  /** Element, das gedrückt dargestellt wird. */
  readonly visual: HTMLElement;
  readonly pressedAt: number;
  repeatTimer?: number;
}

function createKeyButton(key: KeyDef): HTMLButtonElement {
  // Sichtbare Aufdrucke sind für Hilfstechnologien verborgen; der Name steht als
  // Text in der Taste und beginnt mit dem Aufdruck (WCAG 2.5.3 „Label in Name“).
  const second = h('span', 'key__second', ...(key.second ? secondLabel(key.second.id, key.second.label) : []));
  const cap = h('span', 'key__cap', h('span', 'key__label', ...primaryLabel(key.id, key.label)));
  second.setAttribute('aria-hidden', 'true');
  cap.setAttribute('aria-hidden', 'true');
  const button = h('button', `key key--${key.group}`, second, cap, h('span', 'visually-hidden', accessibleKeyName(key.id, key.label, key.second)));
  button.type = 'button';
  button.dataset['key'] = key.id;
  button.style.gridRow = String(key.row);
  button.style.gridColumn = String(key.col);
  return button;
}

const ARROW_ARIA: Readonly<Record<ArrowKeyId, string>> = {
  left: ariaLabelFor('left'),
  up: ariaLabelFor('up'),
  down: ariaLabelFor('down'),
  right: ariaLabelFor('right'),
};

function createDpad(): HTMLElement {
  const arrows = ARROW_KEY_IDS.map((id) => {
    const arrow = h('button', `dpad__arrow dpad__arrow--${id}`);
    arrow.type = 'button';
    arrow.dataset['key'] = id;
    arrow.setAttribute('aria-label', ARROW_ARIA[id]);
    return arrow;
  });
  const pad = h('div', 'dpad', ...arrows);
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'Steuerkreuz');
  const cell = h('div', 'dpad-cell', pad);
  return cell;
}

export interface Keypad {
  readonly element: HTMLElement;
  /** V-02: Taste kurz aufleuchten lassen (auch bei Eingabe über die PC-Tastatur). */
  flash(id: PrimaryKeyId): void;
  /** Entfernt alle Ereignis-Handler und Timer. */
  destroy(): void;
}

export function createKeypad(onKey: KeyHandler): Keypad {
  const buttons = KEYS.filter((key) => !isArrowKey(key.id)).map(createKeyButton);
  const element = h('div', 'keypad', createDpad(), ...buttons);
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Tastatur des Rechners');

  const active = new Map<number, ActivePress>();
  const releaseTimers = new Map<HTMLElement, number>();

  const isHeld = (keyElement: HTMLElement): boolean =>
    [...active.values()].some((press) => press.keyElement === keyElement);

  const showPressed = (visual: HTMLElement): void => {
    const pending = releaseTimers.get(visual);
    if (pending !== undefined) {
      window.clearTimeout(pending);
      releaseTimers.delete(visual);
    }
    visual.classList.add('is-pressed');
  };

  const hidePressed = (visual: HTMLElement, pressedAt: number): void => {
    const remaining = PRESS_MIN_VISIBLE_MS - (performance.now() - pressedAt);
    if (remaining <= 0) {
      visual.classList.remove('is-pressed');
      return;
    }
    releaseTimers.set(
      visual,
      window.setTimeout(() => {
        releaseTimers.delete(visual);
        visual.classList.remove('is-pressed');
      }, remaining),
    );
  };

  /** Ermittelt Taste und darzustellendes Element zu einem Zeigerereignis. */
  const resolve = (event: PointerEvent): { id: PrimaryKeyId; keyElement: HTMLElement; visual: HTMLElement } | null => {
    if (!(event.target instanceof Element)) {
      return null;
    }
    const pad = event.target.closest<HTMLElement>('.dpad');
    if (pad) {
      const rect = pad.getBoundingClientRect();
      const id = dpadDirection(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
      const visual = id ? pad.querySelector<HTMLElement>(`[data-key="${id}"]`) : null;
      return id && visual ? { id, keyElement: pad, visual } : null;
    }
    const button = event.target.closest<HTMLElement>('button[data-key]');
    const id = button?.dataset['key'];
    return button && id && isPrimaryKeyId(id) ? { id, keyElement: button, visual: button } : null;
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    const hit = resolve(event);
    if (!hit) {
      return;
    }
    // Verhindert Fokus, Textauswahl und Maus-Kompatibilitätsereignisse.
    event.preventDefault();
    if (active.has(event.pointerId) || isHeld(hit.keyElement)) {
      return;
    }
    try {
      hit.keyElement.setPointerCapture(event.pointerId);
    } catch {
      // Zeiger bereits beendet – Taste trotzdem auslösen.
    }
    const press: ActivePress = { keyElement: hit.keyElement, visual: hit.visual, pressedAt: performance.now() };
    active.set(event.pointerId, press);
    showPressed(hit.visual);
    onKey(hit.id);

    if (isArrowKey(hit.id)) {
      const id = hit.id;
      press.repeatTimer = window.setTimeout(() => {
        onKey(id);
        press.repeatTimer = window.setInterval(() => {
          onKey(id);
        }, REPEAT_INTERVAL_MS);
      }, REPEAT_DELAY_MS);
    }
  };

  const onPointerEnd = (event: PointerEvent): void => {
    const press = active.get(event.pointerId);
    if (!press) {
      return;
    }
    active.delete(event.pointerId);
    if (press.repeatTimer !== undefined) {
      // clearTimeout und clearInterval teilen sich denselben ID-Raum.
      window.clearTimeout(press.repeatTimer);
    }
    hidePressed(press.visual, press.pressedAt);
  };

  /** Aktivierung per Tastatur-Fokus oder Hilfstechnologie (click mit detail 0). */
  const onClick = (event: MouseEvent): void => {
    if (event.detail !== 0 || !(event.target instanceof Element)) {
      return;
    }
    const button = event.target.closest<HTMLElement>('button[data-key]');
    const id = button?.dataset['key'];
    if (button && id && isPrimaryKeyId(id)) {
      const pressedAt = performance.now();
      showPressed(button);
      onKey(id);
      hidePressed(button, pressedAt);
    }
  };

  const preventDefault = (event: Event): void => {
    event.preventDefault();
  };

  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('pointerup', onPointerEnd);
  element.addEventListener('pointercancel', onPointerEnd);
  element.addEventListener('lostpointercapture', onPointerEnd);
  element.addEventListener('click', onClick);
  element.addEventListener('contextmenu', preventDefault);
  element.addEventListener('selectstart', preventDefault);
  element.addEventListener('dblclick', preventDefault);

  const flashTimers = new Map<HTMLElement, number>();
  const flash = (id: PrimaryKeyId): void => {
    const target = element.querySelector<HTMLElement>(`[data-key="${id}"]`);
    if (!target) {
      return;
    }
    const pending = flashTimers.get(target);
    if (pending !== undefined) {
      window.clearTimeout(pending);
    }
    target.classList.add('is-flash');
    flashTimers.set(
      target,
      window.setTimeout(() => {
        flashTimers.delete(target);
        target.classList.remove('is-flash');
      }, FLASH_MS),
    );
  };

  return {
    element,
    flash,
    destroy() {
      for (const timer of flashTimers.values()) {
        window.clearTimeout(timer);
      }
      flashTimers.clear();
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointerup', onPointerEnd);
      element.removeEventListener('pointercancel', onPointerEnd);
      element.removeEventListener('lostpointercapture', onPointerEnd);
      element.removeEventListener('click', onClick);
      element.removeEventListener('contextmenu', preventDefault);
      element.removeEventListener('selectstart', preventDefault);
      element.removeEventListener('dblclick', preventDefault);
      for (const press of active.values()) {
        if (press.repeatTimer !== undefined) {
          window.clearTimeout(press.repeatTimer);
        }
      }
      active.clear();
      for (const timer of releaseTimers.values()) {
        window.clearTimeout(timer);
      }
      releaseTimers.clear();
    },
  };
}
