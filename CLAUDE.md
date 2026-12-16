# CLAUDE.md – WTR-Trainer

Vorführ-Emulator eines wissenschaftlichen Schulrechners für den Unterricht am Beamer (Vite, TypeScript, PWA).
Die Anforderungen stehen in `SPEC.md` (zuerst Abschnitt 0 lesen), Aufbau und Stand im `README.md`.

## Befehle

```bash
npm ci              # Abhängigkeiten installieren
npm run dev         # Entwicklungsserver
npm run check       # Typprüfung, Lint, Unit-Tests mit Abdeckung, Build, E2E-Tests; muss vor jedem Commit grün sein
```

## Feste Regeln

- Die Content-Security-Policy (`vite.config.ts`, SPEC N-15) bleibt so streng, wie sie ist. Normale Links nach außen
  erlaubt sie.
- Der Hinweis „kein zugelassenes Hilfsmittel für Prüfungen“ bleibt in der App und im README.
- Änderungen per Pull Request; `main` wird nach grünen Tests auf GitHub Pages veröffentlicht.

## Veröffentlichung, Impressum und Datenschutz

Diese Seite läuft unter einer eigenen Subdomain von svscoding.de. Impressum und Datenschutzhinweis liegen zentral im
Repo `startseite`. Bei jeder Änderung gilt:

- Jede HTML-Seite hat im `<head>`: `<meta name="robots" content="noindex, nofollow">`
- `robots.txt` im Wurzelordner der ausgelieferten Seite ist eine Kopie von `src/robots.txt` aus `startseite`:
  Suchmaschinen dürfen abrufen (nur so sehen sie das `noindex`), KI-Trainings-Crawler sind ausgesperrt.
  Nie `Disallow: /` für alle.
- Pfade bleiben relativ, die Seite muss unter jeder Adresse laufen.
- Links „Impressum“ (`https://svscoding.de/impressum/`) und „Datenschutz“ (`https://svscoding.de/datenschutz/`)
  sind von jeder Ansicht aus in höchstens zwei Klicks erreichbar. Kein eigenes Impressum, keine eigene
  Datenschutzseite.
- Keine Anfragen an fremde Server zur Laufzeit: keine CDNs, keine Google Fonts, keine eingebetteten Videos, keine
  Statistik, keine Cookies. Normale Links nach außen sind erlaubt.
- Name, Anschrift und E-Mail-Adresse der verantwortlichen Person stehen nie im Repo, auch nicht in Commits, Issues,
  Pull Requests, Testdaten oder Screenshots.
- Die Adresse der Seite nicht in README, Repo-Beschreibung oder Website-Feld eintragen.
- Speichert die App etwas Neues auf dem Gerät oder nutzt sie neu Kamera, USB, Bluetooth o. Ä., muss der Eintrag
  `datenschutz` in `projekte.json` im Repo `startseite` angepasst werden.
- Die Links stehen unter „Hinweise“ in der Seitenleiste (`index.html`) und, für die Ansichten ohne Seitenleiste,
  in der Leiste aus `src/ui/panel.ts`.
