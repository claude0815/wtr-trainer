# WTR-Trainer

Web-Emulation eines wissenschaftlichen Taschenrechners (WTR) für den Unterricht am Beamer. Die Lehrkraft führt Tastenfolgen am Tablet vor.

Anforderungen: [`SPEC.md`](SPEC.md) · Offene Fragen zum Abgleich mit dem echten Gerät: [`docs/OPEN_QUESTIONS.md`](docs/OPEN_QUESTIONS.md)

## Stand

| Phase | Inhalt | Status |
|---|---|---|
| 0 – Gerüst | Vite/TS, Lint, Vitest, Playwright, GitHub Actions + Pages, CSP, leeres LCD-Canvas, Tastaturlayout mit Touch-Feedback | fertig |
| 1 – Rechnen | Core, Grundrechenarten, Rangfolge der Operationen, Verlauf, Modi, Fehler, Variablen, eigene Pixelschrift | umgesetzt, am Gerät abgeglichen (Sitzungen A, E) |
| 2 – FORMULAPR | Layout-Engine, Brüche, Potenzen, Wurzeln, exakte Ergebnisse, ◄►≈, f◄►d, CLASSIC | umgesetzt, am Gerät abgeglichen (Sitzungen B, E) |
| 3 – Funktionen | Trig mit Winkelmodus und exakten Sonderwerten, Hyperbelfunktionen, ln/log/logBASE, e□/10□, Multi-Tap, π e i, MATH/NUM (Σ, Π, abs, round, iPart, fPart, int, mod), !, nCr, rand, randint, set op/op, Konstanten, komplexe Zahlen | umgesetzt, am Gerät abgeglichen (Sitzungen C, E) |
| 4 – Werkzeuge | Dateneditor mit L1–L3, Listenformeln, CLR/FORMULA/OPS, STAT (1-Var, 2-Var, StatVars), DISTR (Normalcdf, Binomial, Poisson), Funktionstabelle f/g, expr-eval | umgesetzt, am Gerät abgeglichen (Sitzungen D, E) |
| 5 – Vorführung | Tastenprotokoll mit Text zum Kopieren, Tasten-Hervorhebung, Ansichten (Rechner groß, LCD groß + Tastatur, nur LCD), Vollbild, Zoom, LCD als PNG, Zurücksetzen, APD, Speichern im Browser, Export/Import, PC-Tastatur mit Übersicht, Hochkontrast | umgesetzt |
| 6 – Feinschliff | PWA (installierbar, offline, Hinweis auf neue Version), Barrierefreiheit (axe ohne Befund, Tastennamen nach WCAG 2.5.3), Reaktionszeit < 50 ms auch mit vierfach gedrosselter CPU, Übersicht der Abgleich-Serien | umgesetzt, Abgleich-Serien abgeschlossen (Sitzung E) |

## Bedienung im Unterricht

- **Tasten:** antippen, anklicken oder mit der PC-Tastatur (Übersicht unter „PC-Tastatur“ in der Seitenleiste).
- **Tastenprotokoll:** zeigt die zuletzt gedrückten Tasten; „Als Text kopieren“ liefert z. B. `[2nd][√] 25 [enter]` für Arbeitsblätter.
- **Ansicht:** „Rechner + Leiste“, „Rechner groß“, „LCD groß + Tastatur“, „nur LCD“, Zoom und Vollbild. In den Ansichten ohne Seitenleiste führt die Leiste oben rechts zurück.
- **Rechner und Daten:** LCD als PNG speichern, Zurücksetzen (wie `[2nd][off/reset]`), automatisches Abschalten nach 3 Minuten (abschaltbar), Zustand als Datei speichern und laden, alle lokalen Daten löschen.
- Der Zustand bleibt beim Neuladen erhalten; er wird nur im Browser gespeichert.

## Entwicklung

Voraussetzung: Node.js 22 (siehe `.nvmrc`).

```bash
npm install
```

```bash
npm run dev
```

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver (ohne CSP, mit Hot Reload) |
| `npm run build` | Produktions-Build nach `dist/` (mit CSP) |
| `npm run preview` | Produktions-Build lokal ansehen |
| `npm run typecheck` | TypeScript im strikten Modus |
| `npm run lint` | ESLint |
| `npm test` | Unit-Tests (Vitest) |
| `npm run test:coverage` | Unit-Tests mit Abdeckung (Core ≥ 90 % Zeilen) |
| `npm run test:e2e` | E2E-Tests (Playwright) gegen den Produktions-Build |
| `npm run check` | alles oben nacheinander |

Für die E2E-Tests einmalig den Browser installieren:

```bash
npx playwright install chromium
```

## Aufbau

```
src/
  core/      Rechner-Logik, ohne DOM (keys.ts: einzige Quelle der Tasten-IDs;
             expr/editor: Eingabe als Baum; exact: exakte Arithmetik)
  formulapr/ Layout-Engine (Box-Modell) für FORMULAPR-Darstellung
  lcd/       Punktmatrix: Geometrie, eigene Pixelschriften, Bildschirmaufbau, Skalierung, Renderer
  ui/        Tastenfeld, Steuerkreuz, LCD-Ansicht, App-Aufbau
  styles/    CSS
tests/
  sequences/ Tastenfolgen-Tests (YAML, SPEC 9.1)
  unit/      Vitest
  e2e/       Playwright
docs/
  OPEN_QUESTIONS.md   offene Fragen mit Prüf-Tastenfolgen
  abgleich.md         Protokoll: Tastenfolge → Anzeige am echten Gerät
  reference/          Handbuch, Fotos (nur lokal, per .gitignore ausgeschlossen)
```

Datenfluss: Eingabe → Tasten-ID → `core.reduce(state, keyId)` → Bildschirm-Modell mit FORMULAPR-Layout (`core/screen.ts`, `formulapr/layout.ts`) → Punktmatrix (`lcd/compose.ts`) → Canvas.

## Tastenfolgen-Tests

Jede Datei in `tests/sequences/` ist eine Liste von Fällen im Format aus SPEC 9.1:

```yaml
- id: TF-011
  title: Division durch 0
  keys: ["1", div, "0", enter]
  expect:
    error: Division by 0
  verified: handbuch     # handbuch | geraet | offen
```

Tasten-IDs stehen in `src/core/keys.ts`. Weitere Erwartungen: `result`, `screen` (Textzeilen), `indicators`, `vars`, `ans`, `modes`, `view`, `cursor`. Fälle mit einer `phase` über der umgesetzten laufen als „todo“, bis die Phase umgesetzt ist. Nach dem Abgleich am Gerät wird `verified: geraet` eingetragen.

Vorläufige Annahmen sind im Code mit `// UNVERIFIED: OQ-xx` markiert und in `docs/OPEN_QUESTIONS.md` beschrieben.

**Stand des Abgleichs (01.12.2026):** 156 Tastenfolgen sind am Gerät geprüft. Alles, was im Unterricht bei normalen Rechnungen auffällt, ist abgeglichen. Bewusst offen bleiben seltener genutzte Funktionen und Details, die nur mit Fotos zu klären wären (Liste in `docs/OPEN_QUESTIONS.md`, Abschnitt „Abschluss“). Die App verhält sich dort plausibel; die Stellen sind markiert und lassen sich später nachprüfen.

## Deployment

Der Workflow `.github/workflows/deploy.yml` führt bei jedem Push Typecheck, Lint, Unit- und E2E-Tests aus. Bei einem Push auf `main` wird nach grünen Tests auf GitHub Pages veröffentlicht.

Einmalig im Repository einrichten: **Settings → Pages → Build and deployment → Source: GitHub Actions**. GitHub Pages für private Repositories setzt einen kostenpflichtigen GitHub-Plan voraus.

Die App nutzt relative Pfade und läuft daher unter jeder Adresse, auch unter einer eigenen Subdomain. Bei Bedarf lässt sich der Basispfad beim Build setzen, z. B. `BASE_PATH=/<repo>/ npm run build`.

## Datenschutz und Rechtliches

- Kein Login, kein Tracking, keine Cookies, keine externen Anfragen. Die Content-Security-Policy verbietet Netzwerkzugriffe zur Laufzeit.
- Die App ist ein Lernwerkzeug und **kein zugelassenes Hilfsmittel für Prüfungen**.
- Privates, nicht kommerzielles Projekt. Es besteht keine Verbindung zu einem Hersteller von Taschenrechnern.
- Impressum und Datenschutzhinweis liegen zentral im Repo `startseite`. Die App verlinkt sie unter „Hinweise“ in der Seitenleiste und in der Leiste der Ansichten ohne Seitenleiste.
- Gehäuse, Farben und Schrift sind eigenständig gestaltet. Handbuch und Fotos des Vorbild-Geräts liegen nur lokal unter `docs/reference/` (per `.gitignore` ausgeschlossen); sie dienen der Entwicklung und sind weder im Repository noch in der App (SPEC 1.3). Das Abgleich-Protokoll steht in `docs/abgleich.md`.

## Lizenz

MIT, siehe [LICENSE](LICENSE). Die App enthält [decimal.js](https://github.com/MikeMcl/decimal.js) (ebenfalls MIT). Beide Lizenztexte werden mit der App als `lizenzen.txt` ausgeliefert.
