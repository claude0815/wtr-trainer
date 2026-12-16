import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { KEYS } from '../../src/core/keys';
import { LCD_HEIGHT, LCD_WIDTH } from '../../src/lcd/geometry';

/** Liest die Anzeige „Zuletzt gedrückt“ der Seitenleiste (Phase 0). */
async function lastKey(page: Page): Promise<{ key: string | undefined; presses: number; text: string }> {
  return page.locator('#last-key').evaluate((el: HTMLOutputElement) => ({
    key: el.dataset['key'],
    presses: Number(el.dataset['presses'] ?? '0'),
    text: el.value,
  }));
}

const DPAD_POSITION: Readonly<Record<string, readonly [number, number]>> = {
  left: [0.15, 0.5],
  up: [0.5, 0.15],
  right: [0.85, 0.5],
  down: [0.5, 0.85],
};

/** Drückt Tasten wie mit der Maus; Pfeile über das Steuerkreuz. */
async function pressKeys(page: Page, keys: readonly string[]): Promise<void> {
  for (const key of keys) {
    const dpad = DPAD_POSITION[key];
    if (dpad) {
      const box = await page.locator('.dpad').boundingBox();
      if (!box) throw new Error('Steuerkreuz nicht sichtbar');
      await page.mouse.click(box.x + box.width * dpad[0], box.y + box.height * dpad[1]);
    } else {
      await page.locator(`.key[data-key="${key}"]`).click();
    }
  }
}

/** Löst synthetische Pointer-Ereignisse aus (mehrere Finger gleichzeitig). */
async function pointer(page: Page, type: 'pointerdown' | 'pointerup', selector: string, pointerId: number) {
  await page.locator(selector).evaluate(
    (el, init) => {
      const rect = el.getBoundingClientRect();
      el.dispatchEvent(
        new PointerEvent(init.type, {
          bubbles: true,
          cancelable: true,
          pointerId: init.pointerId,
          pointerType: 'touch',
          isPrimary: init.pointerId === 1,
          button: 0,
          clientX: rect.left + rect.width / 2,
          clientY: rect.top + rect.height * 0.75,
        }),
      );
    },
    { type, pointerId },
  );
}

test.describe('App', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.keypad')).toBeVisible();
  });

  test('lädt mit Titel, CSP und ohne Fehler oder externe Anfragen (N-12, N-15)', async ({ page, baseURL }) => {
    const problems: string[] = [];
    const requests: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        problems.push(msg.text());
      }
    });
    page.on('pageerror', (error) => problems.push(String(error)));
    page.on('request', (request) => requests.push(request.url()));

    await page.reload();
    await expect(page.locator('.keypad')).toBeVisible();
    await page.locator('.key[data-key="7"]').click();

    await expect(page).toHaveTitle('WTR-Trainer');
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self'");

    expect(problems).toEqual([]);
    const origin = new URL(baseURL ?? '').origin;
    expect(requests.length).toBeGreaterThan(0);
    for (const url of requests) {
      expect(new URL(url).origin, url).toBe(origin);
    }
  });

  test('zeigt alle 45 Tasten mit Primär- und Zweitbeschriftung (T-01)', async ({ page }) => {
    for (const key of KEYS) {
      await expect(page.locator(`[data-key="${key.id}"]`), key.id).toHaveCount(1);
    }
    await expect(page.locator('[data-key]')).toHaveCount(45);

    const mode = page.locator('.key[data-key="mode"]');
    await expect(mode.locator('.key__cap')).toHaveText('mode');
    await expect(mode.locator('.key__second')).toHaveText('quit');
    await expect(page.locator('.key[data-key="data"] .key__second')).toHaveText('stat/distr');
    await expect(page.locator('.key[data-key="neg"] .key__second')).toHaveText('answer');
    await expect(page.locator('.key[data-key="enter"] .key__second')).toHaveText('');
    await expect(mode).toHaveAccessibleName('mode, 2nd quit');
    await expect(page.locator('.key[data-key="x2"]')).toHaveAccessibleName('x² (x Quadrat), 2nd √ (Quadratwurzel)');
  });

  test('ordnet die Tasten im Raster 9 × 5 an, Steuerkreuz rechts oben', async ({ page }) => {
    const box = async (selector: string) => {
      const result = await page.locator(selector).boundingBox();
      expect(result, selector).not.toBeNull();
      return result ?? { x: 0, y: 0, width: 0, height: 0 };
    };
    const second = await box('.key[data-key="2nd"]');
    const mode = await box('.key[data-key="mode"]');
    const lnlog = await box('.key[data-key="lnlog"]');
    const enter = await box('.key[data-key="enter"]');
    const clear = await box('.key[data-key="clear"]');
    const dpad = await box('.dpad');

    expect(mode.x).toBeGreaterThan(second.x);
    expect(Math.abs(mode.y - second.y)).toBeLessThan(2);
    expect(lnlog.y).toBeGreaterThan(second.y);
    expect(Math.abs(lnlog.x - second.x)).toBeLessThan(2);
    expect(enter.y).toBeGreaterThan(clear.y);
    expect(Math.abs(enter.x - clear.x)).toBeLessThan(2);
    // Steuerkreuz über der Spalte von table/clear und oberhalb von Reihe 3.
    expect(dpad.x).toBeGreaterThanOrEqual((await box('.key[data-key="table"]')).x - 2);
    expect(dpad.y + dpad.height).toBeLessThanOrEqual(clear.y + 2);
  });

  test('löst eine Taste mit der Maus genau einmal aus und zeigt sie gedrückt (T-20, T-21)', async ({ page }) => {
    const key = page.locator('.key[data-key="x2"]');
    const box = await key.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;

    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.75);
    await page.mouse.down();
    await expect(key).toHaveClass(/is-pressed/);
    expect(await lastKey(page)).toEqual({ key: 'x2', presses: 1, text: '[x²]' });
    await page.mouse.up();
    await expect(key).not.toHaveClass(/is-pressed/);
    expect((await lastKey(page)).presses).toBe(1);
  });

  test('ignoriert die rechte Maustaste und unterdrückt das Kontextmenü (T-23)', async ({ page }) => {
    await page.locator('.key[data-key="5"]').click({ button: 'right' });
    expect((await lastKey(page)).presses).toBe(0);
    const prevented = await page.locator('.key[data-key="5"]').evaluate((el) => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(prevented).toBe(true);
  });

  test('wertet das Steuerkreuz nach Berührungspunkt aus (SPEC 3.1)', async ({ page }) => {
    const pad = await page.locator('.dpad').boundingBox();
    expect(pad).not.toBeNull();
    if (!pad) return;
    const at = async (fx: number, fy: number) => {
      await page.mouse.click(pad.x + pad.width * fx, pad.y + pad.height * fy);
      return (await lastKey(page)).key;
    };
    expect(await at(0.15, 0.5)).toBe('left');
    expect(await at(0.5, 0.15)).toBe('up');
    expect(await at(0.85, 0.5)).toBe('right');
    expect(await at(0.5, 0.85)).toBe('down');

    const before = (await lastKey(page)).presses;
    await page.mouse.click(pad.x + pad.width / 2, pad.y + pad.height / 2);
    expect((await lastKey(page)).presses).toBe(before);
  });

  test('wiederholt Pfeiltasten bei langem Drücken (T-22)', async ({ page }) => {
    const pad = await page.locator('.dpad').boundingBox();
    expect(pad).not.toBeNull();
    if (!pad) return;
    await page.mouse.move(pad.x + pad.width * 0.85, pad.y + pad.height / 2);
    await page.mouse.down();
    await expect(page.locator('.dpad__arrow--right')).toHaveClass(/is-pressed/);
    await expect.poll(async () => (await lastKey(page)).presses, { timeout: 3000 }).toBeGreaterThanOrEqual(4);
    await page.mouse.up();
    const after = (await lastKey(page)).presses;
    await page.waitForTimeout(400);
    expect((await lastKey(page)).presses).toBe(after);
    expect((await lastKey(page)).key).toBe('right');
  });

  test('wiederholt andere Tasten nicht', async ({ page }) => {
    const key = page.locator('.key[data-key="delete"]');
    const box = await key.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.75);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
    expect((await lastKey(page)).presses).toBe(1);
  });

  test('löst bei mehreren gleichzeitigen Berührungen keine Doppeleingaben aus (T-25)', async ({ page }) => {
    await pointer(page, 'pointerdown', '.key[data-key="7"]', 1);
    await pointer(page, 'pointerdown', '.key[data-key="7"]', 2);
    await pointer(page, 'pointerdown', '.key[data-key="7"]', 1);
    expect(await lastKey(page)).toMatchObject({ key: '7', presses: 1 });

    await pointer(page, 'pointerdown', '.key[data-key="8"]', 3);
    expect(await lastKey(page)).toMatchObject({ key: '8', presses: 2 });

    for (const id of [1, 2]) await pointer(page, 'pointerup', '.key[data-key="7"]', id);
    await pointer(page, 'pointerup', '.key[data-key="8"]', 3);
    await pointer(page, 'pointerdown', '.key[data-key="7"]', 4);
    expect(await lastKey(page)).toMatchObject({ key: '7', presses: 3 });
  });

  test('lässt sich per Tastaturfokus bedienen (N-40)', async ({ page }) => {
    await page.locator('.key[data-key="enter"]').focus();
    await page.keyboard.press('Enter');
    expect(await lastKey(page)).toMatchObject({ key: 'enter', presses: 1 });
    await page.locator('.dpad__arrow--up').focus();
    await page.keyboard.press('Space');
    expect(await lastKey(page)).toMatchObject({ key: 'up', presses: 2 });
  });

  test('zeichnet das LCD pixelgenau (D-01, D-05)', async ({ page }) => {
    const canvas = page.locator('.lcd__canvas');
    await expect(canvas).toHaveAttribute('data-scale', /^[1-9]\d*$/);
    const info = await canvas.evaluate((el: HTMLCanvasElement) => {
      const ctx = el.getContext('2d');
      const data = ctx?.getImageData(0, 0, el.width, el.height).data ?? new Uint8ClampedArray();
      const colors = new Set<string>();
      for (let i = 0; i < data.length; i += 4) {
        colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
      }
      const rect = el.getBoundingClientRect();
      return {
        width: el.width,
        height: el.height,
        scale: Number(el.dataset['scale']),
        cssWidth: rect.width,
        dpr: window.devicePixelRatio,
        colors: colors.size,
      };
    });
    expect(info.width).toBe(LCD_WIDTH * info.scale);
    expect(info.height).toBe(LCD_HEIGHT * info.scale);
    expect(info.cssWidth * info.dpr).toBeCloseTo(info.width, 0);
    // Nur Pixel an und Hintergrund: keine Zwischentöne (pixelgenau), kein Gitter.
    expect(info.colors).toBe(2);
  });

  test('rechnet und zeigt das Ergebnis im LCD (Phase 1)', async ({ page }) => {
    const canvas = page.locator('.lcd__canvas');
    await pressKeys(page, ['1', 'add', '2', 'mul', '3', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /^1\+2\*3 +7\n/);
    await expect(canvas).toHaveAttribute('aria-label', /1\+2\*3 +7/);

    await pressKeys(page, ['1', 'div', '0', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /^Error\nDivision by 0/);
    await pressKeys(page, ['clear']);
    await expect(canvas).toHaveAttribute('data-screen', /\n1\/0/);
  });

  test('rechnet mit Brüchen im FORMULAPR-Modus (Phase 2)', async ({ page }) => {
    const canvas = page.locator('.lcd__canvas');
    await pressKeys(page, ['3', 'frac', '4', 'right', 'add', '1', 'frac', '2', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /^3\/4\+1\/2 +5\/4\n/);
    await pressKeys(page, ['toggle']);
    await expect(canvas).toHaveAttribute('data-screen', /\n5\/4◂▸ +1\.25/);
  });

  test('rechnet mit Funktionen, Menüs und Konstanten (Phase 3)', async ({ page }) => {
    const canvas = page.locator('.lcd__canvas');
    await pressKeys(page, ['sin', '3', '0', 'rparen', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /^sin\(30\) +1\/2\n/);
    await pressKeys(page, ['5', '2', 'fact', 'fact', '5', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /\n52 nCr 5\n +2598960\n/);
    await pressKeys(page, ['2nd', 'lparen']);
    await expect(canvas).toHaveAttribute('data-screen', /^NAMES UNITS\n1:c Speed Light/);
    await pressKeys(page, ['enter', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /c +299792458/);
  });

  test('Dateneditor, Statistik und Tabelle (Phase 4)', async ({ page }) => {
    const canvas = page.locator('.lcd__canvas');
    await pressKeys(page, ['data', '4', '5', 'down', '5', '5', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /^45 +\|-------/);
    await pressKeys(page, ['2nd', 'mode', '2nd', 'data', '2', 'down', 'down', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /^1-Var:L1,1\n1:n=2\n2:Σx=100/);
    await pressKeys(page, ['2nd', 'mode', 'table', '1', 'var', 'x2', 'enter', 'enter', 'enter', 'enter', 'enter', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /^x \| f\(x\)\n0 +\|0\n1 +\|1\n2 +\|4/);
  });

  test('öffnet das Mode-Menü und wählt SCI', async ({ page }) => {
    const canvas = page.locator('.lcd__canvas');
    await pressKeys(page, ['mode']);
    await expect(canvas).toHaveAttribute('data-screen', /^DEGREE RADIAN GRADIAN\nNORMAL SCI ENG/);
    await pressKeys(page, ['down', 'right', 'enter', 'clear', '2', 'ee', '5', 'enter']);
    await expect(canvas).toHaveAttribute('data-screen', /^2ᴇ5 +2ᴇ5/);
  });

  test('zeigt Datenschutz- und Prüfungshinweis (N-16, N-33)', async ({ page }) => {
    const info = page.locator('.panel__info');
    await info.locator('summary').click();
    await expect(info).toContainText('speichert nur lokal');
    await expect(info).toContainText('kein zugelassenes Hilfsmittel für Prüfungen');
    await expect(info.getByRole('link', { name: 'Impressum' })).toHaveAttribute('href', 'https://svscoding.de/impressum/');
    await expect(info.getByRole('link', { name: 'Datenschutz' })).toHaveAttribute('href', 'https://svscoding.de/datenschutz/');
  });
});

test.describe('Tablet (Touch, Querformat)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(!testInfo.project.use.hasTouch, 'nur im Touch-Projekt');
    await page.goto('./');
    await expect(page.locator('.keypad')).toBeVisible();
  });

  test('löst bei Antippen genau eine Eingabe aus (T-20, T-25)', async ({ page }) => {
    await page.locator('.key[data-key="9"]').tap();
    await page.locator('.key[data-key="2nd"]').tap();
    expect(await lastKey(page)).toMatchObject({ key: '2nd', presses: 2, text: '[2nd]' });
  });

  test('hat Touch-Flächen von mindestens 44 × 44 px (T-24)', async ({ page }) => {
    const sizes = await page.locator('.key').evaluateAll((elements) =>
      elements.map((el) => {
        const rect = el.getBoundingClientRect();
        return { id: (el as HTMLElement).dataset['key'], width: rect.width, height: rect.height };
      }),
    );
    expect(sizes).toHaveLength(41);
    for (const size of sizes) {
      expect(size.width, size.id).toBeGreaterThanOrEqual(44);
      expect(size.height, size.id).toBeGreaterThanOrEqual(44);
    }
    const pad = await page.locator('.dpad').boundingBox();
    expect(pad?.width ?? 0).toBeGreaterThanOrEqual(88);
    expect(pad?.height ?? 0).toBeGreaterThanOrEqual(88);
  });

  test('passt ohne Scrollen auf den Bildschirm (N-02)', async ({ page }) => {
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - window.innerWidth,
      y: document.documentElement.scrollHeight - window.innerHeight,
    }));
    expect(overflow.x).toBeLessThanOrEqual(0);
    expect(overflow.y).toBeLessThanOrEqual(0);
  });

  test('setzt touch-action gegen Zoom und Scrollen (T-20, T-23)', async ({ page }) => {
    const styles = await page.evaluate(() => ({
      body: getComputedStyle(document.body).touchAction,
      keypad: getComputedStyle(document.querySelector('.keypad') as Element).touchAction,
      userSelect: getComputedStyle(document.querySelector('.keypad') as Element).userSelect,
    }));
    expect(styles.body).toBe('manipulation');
    expect(styles.keypad).toBe('none');
    expect(styles.userSelect).toBe('none');
  });
});

test.describe('Vorführhilfen (Phase 5)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.keypad')).toBeVisible();
  });

  test('PC-Tastatur, Tastenprotokoll und Text kopieren (T-30, V-01, V-06)', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const canvas = page.locator('.lcd__canvas');
    await page.keyboard.press('q');
    await page.keyboard.press('l');
    await page.keyboard.type('25');
    await page.keyboard.press('Enter');
    await expect(canvas).toHaveAttribute('data-screen', /^√\(25\) +5\n/);
    await expect(page.locator('.keylog__key')).toHaveText(['2nd √', '2', '5', 'enter']);
    await page.getByRole('button', { name: 'Als Text kopieren' }).click();
    await expect(page.locator('.panel__status')).toHaveText('Kopiert: [2nd][√] 25 [enter]');
    await page.getByRole('button', { name: 'Leeren' }).click();
    await expect(page.locator('.keylog__key')).toHaveCount(0);
  });

  test('Taste leuchtet auf (V-02)', async ({ page }) => {
    await page.keyboard.press('7');
    await expect(page.locator('.key[data-key="7"]')).toHaveClass(/is-flash/);
    await expect(page.locator('.key[data-key="7"]')).not.toHaveClass(/is-flash/);
  });

  test('Ansichten und Zoom (V-03, V-04)', async ({ page }) => {
    const app = page.locator('#app');
    await page.locator('.panel').getByRole('button', { name: 'nur LCD' }).click();
    await expect(app).toHaveAttribute('data-layout', 'lcd');
    await expect(page.locator('.lcd__canvas-stage')).toBeVisible();
    await expect(page.locator('.keypad')).toBeHidden();
    await page.locator('.toolbar').getByRole('button', { name: 'LCD groß + Tastatur' }).click();
    await expect(page.locator('.keypad')).toBeVisible();
    await expect(page.locator('.device__lcd-window')).toBeHidden();
    // Ohne Seitenleiste: Impressum und Datenschutz direkt in der Leiste
    await expect(page.locator('.toolbar').getByRole('link', { name: 'Impressum' })).toBeVisible();
    await expect(page.locator('.toolbar').getByRole('link', { name: 'Datenschutz' })).toBeVisible();
    await page.locator('.toolbar').getByRole('button', { name: 'Rechner + Leiste' }).click();
    await expect(app).toHaveAttribute('data-layout', 'standard');
    const before = await page.locator('.device').boundingBox();
    await page.getByRole('button', { name: 'Verkleinern' }).click();
    await expect(page.locator('.panel__zoom')).toHaveText('90 %');
    const after = await page.locator('.device').boundingBox();
    expect(after && before && after.width < before.width).toBe(true);
  });

  test('Zustand bleibt nach dem Neuladen erhalten (C-83)', async ({ page }) => {
    await page.keyboard.type('6*7');
    await page.keyboard.press('Enter');
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', /^6\*7 +42/);
    await page.waitForTimeout(600);
    await page.reload();
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', /^6\*7 +42/);
    await page.getByRole('button', { name: 'Alle lokalen Daten löschen …' }).click();
    await page.getByRole('button', { name: 'Ja' }).click();
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', '\n\n\n');
  });

  test('Zurücksetzen mit Rückfrage (V-07)', async ({ page }) => {
    await page.keyboard.type('5');
    await page.getByRole('button', { name: 'Zurücksetzen …' }).click();
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', /^5/);
    await page.getByRole('button', { name: 'Zurücksetzen …' }).click();
    await page.getByRole('button', { name: 'Ja' }).click();
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', /MEMORY CLEARED/);
  });

  test('APD schaltet nach 3 Minuten ab (C-142, V-08)', async ({ page }) => {
    await page.clock.install();
    await page.reload();
    await page.keyboard.type('12');
    await page.clock.fastForward('03:01');
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', '');
    await page.keyboard.press('v');
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', /^12/);
    await page.getByLabel('Automatisch abschalten nach 3 Minuten (APD)').uncheck();
    await page.clock.fastForward('05:00');
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', /^12/);
  });

  test('LCD als Bild und Zustand als Datei (V-05, V-10)', async ({ page }) => {
    await page.keyboard.type('3+4');
    await page.keyboard.press('Enter');
    const image = page.waitForEvent('download');
    await page.getByRole('button', { name: 'LCD als Bild speichern' }).click();
    expect((await image).suggestedFilename()).toMatch(/^wtr-trainer-\d{8}-\d{6}\.png$/);
    const exported = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Zustand speichern' }).click();
    const file = await exported;
    const path = await file.path();
    await page.getByRole('button', { name: 'Zurücksetzen …' }).click();
    await page.getByRole('button', { name: 'Ja' }).click();
    await page.locator('.panel__file').setInputFiles(path);
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', /^3\+4 +7/);
  });

  test('Übersicht der PC-Tastatur (V-09)', async ({ page }) => {
    await page.getByRole('button', { name: 'PC-Tastatur' }).click();
    const dialog = page.getByRole('dialog', { name: 'PC-Tastenbelegung' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('tbody tr')).toHaveCount(31);
    await dialog.getByRole('button', { name: 'Schließen' }).click();
    await expect(dialog).toBeHidden();
  });
});

test.describe('Feinschliff (Phase 6)', () => {
  test('ist installierbar und läuft offline (N-22)', async ({ page, context }) => {
    await page.goto('./');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', './manifest.webmanifest');
    const manifest = await page.evaluate(async () => {
      const response = await fetch('./manifest.webmanifest');
      return (await response.json()) as { name: string; icons: { sizes: string }[] };
    }).catch(() => null);
    // connect-src 'none' verbietet fetch() aus der Seite; das Manifest lädt der Browser selbst.
    expect(manifest).toBeNull();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.keypad')).toBeVisible();
    await page.keyboard.type('2+2');
    await page.keyboard.press('Enter');
    await expect(page.locator('.lcd__canvas')).toHaveAttribute('data-screen', /^2\+2 +4/);
    await context.setOffline(false);
  });

  test('hat keine Verstöße gegen WCAG 2.1 AA laut axe (N-40, N-41)', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.keypad')).toBeVisible();
    await page.locator('.panel__info summary').click();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const summary = results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`);
    expect(summary).toEqual([]);
  });

  test('reagiert auch mit gedrosselter CPU in unter 50 ms (N-03)', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium');
    await page.goto('./');
    await expect(page.locator('.keypad')).toBeVisible();
    // Vierfach langsamere CPU als Näherung für ein Mittelklasse-Tablet.
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const keys = '1 add 2 frac 3 right enter 2nd x2 8 enter sin 3 0 rparen enter data 1 enter 2 enter 2nd mode'.split(' ');
    const times = await page.evaluate(async (list) => {
      const result: number[] = [];
      for (const key of list) {
        const element = document.querySelector(`[data-key="${key}"]`);
        if (!element) {
          continue;
        }
        const rect = element.getBoundingClientRect();
        const init = { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', isPrimary: true, button: 0 };
        const start = performance.now();
        element.dispatchEvent(new PointerEvent('pointerdown', { ...init, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height * 0.75 }));
        result.push(performance.now() - start);
        element.dispatchEvent(new PointerEvent('pointerup', init));
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      return result;
    }, keys);
    const sorted = [...times].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
    expect(median).toBeLessThan(50);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  });

  test('Dialoge haben Namen und sind barrierefrei', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Zurücksetzen …' }).click();
    const dialog = page.getByRole('dialog', { name: /Rechner zurücksetzen/ });
    await expect(dialog).toBeVisible();
    const results = await new AxeBuilder({ page }).include('dialog[open]').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
  });
});
