# Anforderungskatalog: Web-Emulation eines wissenschaftlichen Schulrechners (WTR)

**Version:** 0.9 (Entwurf zur Umsetzung)
**Stand:** 30.11.2026
**Zielsystem:** Statische Web-App (läuft vollständig im Browser), Deployment über GitHub Pages
**Hauptzweck:** Lehrkraft erklärt die Bedienung des Taschenrechners am Beamer/Whiteboard
**Hauptgerät:** Tablet (Touch), zusätzlich Desktop mit Computertastatur

---

## 0. Hinweise für Claude Code (bitte zuerst lesen)

1. **Verhaltenstreue vor allem anderen.** Die App soll den echten Rechner exakt nachbilden: gleiche Tasten, gleiche Tastenfolgen, gleiche Anzeige, gleiche Menüs, gleiche Fehlermeldungen. Sie soll **alles können, was der Rechner kann, und nichts darüber hinaus**.
2. **Nichts erfinden.** Wo dieser Katalog oder das offizielle Handbuch ein Verhalten nicht eindeutig festlegt, wird **nicht geraten**. Stattdessen:
   - einen Eintrag in `docs/OPEN_QUESTIONS.md` anlegen (ID, Frage, konkrete Tastenfolge zum Prüfen am Gerät),
   - eine vorläufige, deutlich markierte Implementierung wählen (`// UNVERIFIED: OQ-xx`),
   - die Lehrkraft prüft am **vorhandenen echten Gerät** und trägt das Ergebnis als Testfall ein.
3. **Anforderungen mit dem Vermerk ⚠ VERIFIZIEREN** beruhen auf Handbuch-Auswertung oder Ableitung und müssen am echten Gerät bestätigt werden, bevor sie als erledigt gelten.
4. **Testgetrieben arbeiten.** Jedes Verhalten wird als Tastenfolgen-Test beschrieben (Abschnitt 9). Ein Feature gilt erst als fertig, wenn seine Tests grün sind.
5. **In Phasen liefern** (Abschnitt 11). Nach jeder Phase muss eine lauffähige, deploybare Version auf GitHub Pages stehen.
6. **Referenzmaterial** liegt nur lokal unter `docs/reference/` (siehe 1.3), das Abgleich-Protokoll unter `docs/abgleich.md`. Das deutsche Handbuch ist die primäre schriftliche Quelle, das echte Gerät die letzte Instanz.

---

## 1. Ausgangslage und Ziele

### 1.1 Kontext
Das Vorbild-Gerät ist ein wissenschaftlicher Schulrechner (WTR). Laut Hersteller entspricht es den Richtlinien der Länder zur Verwendung digitaler Hilfsmittel im Mathematik-Abitur ab dem Prüfungsjahr 2030. Seine Funktionen sind bewusst eingeschränkt (siehe 4.14). Schülerinnen und Schüler müssen die Bedienung sicher beherrschen. Die Lehrkraft braucht dafür eine Darstellung, die am Beamer gut sichtbar ist und per Tablet bedient wird.

### 1.2 Ziele
| ID | Ziel |
|---|---|
| Z-1 | Die Lehrkraft kann jede Tastenfolge des echten Rechners am Tablet vorführen und das Ergebnis erscheint am Beamer genau so, wie es die Schülerinnen und Schüler auf ihrem Gerät sehen. |
| Z-2 | Die Schülerinnen und Schüler können nachvollziehen, welche Tasten gedrückt wurden (Vorführhilfen, Abschnitt 6). |
| Z-3 | Die App ist datenschutzfreundlich: kein Login, kein Tracking, keine externen Anfragen, alle Daten bleiben lokal im Browser. |
| Z-4 | Die App lässt sich ohne Server-Infrastruktur über GitHub Pages bereitstellen. |

### 1.3 Referenzquellen
| Datei | Inhalt | Status |
|---|---|---|
| `docs/reference/handbuch-de.pdf` | Offizielles deutsches Handbuch des Vorbild-Geräts (Download beim Hersteller) | Lehrkraft legt lokal ab |
| `docs/reference/tastatur-foto.jpg` | Frontalfoto der Tastatur des echten Geräts | lokal vorhanden, in 3.1/3.2 eingearbeitet |
| `docs/reference/screens/` | Fotos von Bildschirmen des echten Geräts (Mode-Menü, Menüs, Statistik-Ausgabe, Tabelle, Fehlermeldungen …) | wächst mit dem Abgleich |
| `docs/abgleich.md` | Protokoll: Tastenfolge → beobachtete Anzeige am echten Gerät | wächst mit dem Abgleich |

> Das Handbuch und die Fotos dienen nur als **Referenz für die Entwicklung**. Sie werden **nicht** in die ausgelieferte App eingebunden (siehe 7.4). `docs/reference/` ist per `.gitignore` ausgeschlossen (das Repository ist öffentlich).

---

## 2. Begriffe

| Begriff | Bedeutung |
|---|---|
| **Core** | Reine Rechner-Logik (Zustandsautomat). Kennt keine Oberfläche. |
| **LCD** | Emulierte Pixel-Anzeige des Rechners. |
| **Chrome** | Alles um den emulierten Rechner herum: Vorführhilfen, Einstellungen der App. Gehört nicht zum Rechner. |
| **Primärfunktion** | Aufdruck auf der Taste. |
| **Zweitfunktion (2nd)** | Funktion über der Taste, erreichbar mit `[2nd]`. Laut Hersteller sind Tasten höchstens doppelt belegt. |
| **Mehrfachbelegung (Multi-Tap)** | Taste, die bei wiederholtem Drücken durch mehrere Funktionen schaltet (z. B. sin → sin⁻¹ → sinh → sinh⁻¹). |
| **Tastenfolge** | Liste von Tasten-IDs (Abschnitt 3.3), z. B. `["2nd","x2","2","5","enter"]`. |

---

## 3. Tastatur

### 3.1 Tastenfeld (Primärbelegung) – **MUSS**

Die Anordnung ist am Foto des echten Geräts (`docs/reference/tastatur-foto.jpg`) geprüft: 9 Reihen × 5 Spalten. Die vier Pfeiltasten bilden **ein gemeinsames quadratisches Steuerkreuz** rechts oben, das die Spalten 4–5 der Reihen 1–2 einnimmt. Es reagiert je nach Berührungspunkt auf ◄ ▲ ▼ ►.

Optische Gruppierung wie am Gerät (Farben eigenständig gewählt, siehe N-30):
- `2nd` in der Akzentfarbe, alle Zweitbeschriftungen in derselben Akzentfarbe,
- Zifferntasten `0`–`9` und `.` hell,
- alle übrigen Tasten dunkel, Operatoren `÷ × − +`, `◄►≈`, `enter` in der rechten Spalte.

| Reihe | Sp. 1 | Sp. 2 | Sp. 3 | Sp. 4 | Sp. 5 |
|---|---|---|---|---|---|
| 1 | `2nd` | `mode` | `delete` | ◄ | ▲ |
| 2 | `ln log` | `math` | `data` | ▼ | ► |
| 3 | `e□ 10□` | `EE` | `! nCr` | `table` | `clear` |
| 4 | `π e i` | `sin sin⁻¹` | `cos cos⁻¹` | `tan tan⁻¹` | `÷` |
| 5 | `x□` | `n/d` (Bruch) | `(` | `)` | `×` |
| 6 | `x²` | `7` | `8` | `9` | `−` |
| 7 | `x yzt abcd` (Variablen) | `4` | `5` | `6` | `+` |
| 8 | `sto→` | `1` | `2` | `3` | `◄►≈` (Ergebnis umschalten) |
| 9 | `on` | `0` | `.` | `(−)` | `enter` |

### 3.2 Zweitbelegungen – **MUSS** (am Gerätefoto geprüft)

Beschriftung wörtlich wie auf dem Gerät:

| Taste (primär) | Zweitfunktion | Tasten-ID 2nd |
|---|---|---|
| `mode` | `quit` | `quit` |
| `delete` | `insert` | `insert` |
| `data` | `stat/distr` | `statdistr` |
| `! nCr` | `random` | `random` |
| `table` | `expr-eval` | `expreval` |
| `π e i` | `complex` | `complex` |
| `x□` | `□√` (n-te Wurzel) | `nroot` |
| `n/d` (Bruch) | `1/□` (Kehrwert-Vorlage: Bruch mit festem Zähler 1, Cursor im Nenner; `2` ergibt `1/2`, `77` ergibt `1/77`) | `recip` |
| `(` | `constants` | `constants` |
| `)` | `op` | `op` |
| `×` | `set op` | `setop` |
| `x²` | `√` | `sqrt` |
| `−` | `◄◐` (Kontrast heller/dunkler) | `contrastDown` ⚠ Richtung |
| `+` | `◐►` (Kontrast) | `contrastUp` ⚠ Richtung |
| `x yzt abcd` | `clear var` | `clearvar` |
| `sto→` | `recall` | `recall` |
| `◄►≈` | `f◄►d` | `fd` |
| `on` | `off/reset` | `offreset` |
| `.` | `,` (Komma als Argumenttrenner, z. B. in `round(x,2)`, `sum(…)`) | `comma` |
| `(−)` | `answer` | `ans` |

Keine Zweitfunktion haben: `2nd`, `ln log`, `math`, `e□ 10□`, `EE`, `sin`, `cos`, `tan`, `÷`, `clear`, Ziffern `0`–`9`, `enter`, Pfeiltasten. Das MATH-Menü erreicht NUM über `[math]` ►. Mehrfachfunktionen liegen auf den Multi-Tap-Tasten (3.4).

**Anforderungen:**
- **T-01** Jede Taste zeigt Primär- und Zweitbeschriftung wie am Gerät (Zweitbeschriftung oberhalb, in eigener Farbe).
- **T-02** `[2nd]` setzt den Indikator **2ND** in der Statuszeile. Erneutes `[2nd]` hebt ihn auf. Nach Ausführen einer Zweitfunktion erlischt 2ND.
- **T-03** Tasten ohne Zweitfunktion ignorieren den 2nd-Zustand so wie am Gerät. **⚠ VERIFIZIEREN:** Bleibt 2ND aktiv oder wird es aufgehoben, und wird die Primärfunktion ausgeführt?

### 3.3 Tasten-IDs
Jede Taste und jede Zweitfunktion bekommt eine stabile, sprechende ID (z. B. `x2`, `2nd`, `sqrt` = 2nd+x2, `frac`, `toggle`, `fd`, `sto`, `var`). Die IDs werden in Tests, im Tastenprotokoll und für die Computertastatur verwendet. Sie werden in `src/core/keys.ts` als einzige Quelle definiert.

### 3.4 Tasten mit Mehrfachbelegung – **MUSS**
| Taste | Zyklus (Annahme, **⚠ VERIFIZIEREN** Reihenfolge) |
|---|---|
| `x yzt abcd` | x → y → z → t → a → b → c → d |
| `sin` | sin → sin⁻¹ → sinh → sinh⁻¹ |
| `cos` | cos → cos⁻¹ → cosh → cosh⁻¹ |
| `tan` | tan → tan⁻¹ → tanh → tanh⁻¹ |
| `ln log` | ln → log → log mit beliebiger Basis `log□(□)` (Vorlage mit Basis als Index, z. B. `log₃(9)` = 2; am Gerätefoto sichtbar). Reihenfolge ⚠ |
| `e□ 10□` | e^□ → 10^□ ⚠ |
| `! nCr` | ! → nCr |
| `π e i` | π → e → i ⚠ |

- **T-10** Wiederholtes Drücken ersetzt das zuletzt eingefügte Element durch das nächste im Zyklus. Nach dem letzten folgt wieder das erste.
- **T-11** Während des Zyklus erscheint das Multi-Tap-Symbol in der Anzeige.
- **T-12** `►` oder jede andere Taste beendet den Zyklus.

### 3.5 Bedienung per Touch – **MUSS**
- **T-20** Tasten reagieren auf `pointerdown` ohne Verzögerung (kein 300-ms-Klickverzug, kein Doppeltipp-Zoom, `touch-action: manipulation`).
- **T-21** Sichtbares Drück-Feedback (Taste „gedrückt“ dargestellt).
- **T-22** Pfeiltasten wiederholen bei langem Drücken wie am Gerät (Auto-Repeat). **⚠ VERIFIZIEREN:** gilt Auto-Repeat am Gerät auch für weitere Tasten (z. B. `delete`)?
- **T-23** Kein versehentliches Scrollen, Markieren von Text oder Kontextmenü beim Tippen auf Tasten.
- **T-24** Mindestgröße der Touch-Fläche 44 × 44 CSS-px bei Tablet-Querformat.
- **T-25** Mehrere gleichzeitige Berührungen lösen keine Doppeleingaben aus.

### 3.6 Computertastatur – **SOLL**
- **T-30** Zuordnung wie in der offiziellen Emulator-Software des Herstellers (damit Lehrkräfte, die sie kennen, sich zurechtfinden):

| PC-Taste | Rechner-Taste | PC-Taste | Rechner-Taste |
|---|---|---|---|
| Q | 2nd | W | mode |
| Entf/Delete | delete | Pfeiltasten | ◄ ▲ ▼ ► |
| R | ln log | T | math |
| Y (dt. Layout: siehe T-31) | data | U | e□ 10□ |
| I | EE | P | ! nCr |
| A | table | Backspace | clear |
| D | π e i | F | sin |
| G | cos | H | tan |
| J | x□ | K | n/d |
| ( ) | ( ) | / * - + | ÷ × − + |
| L | x² | Z | x yzt abcd |
| X | sto→ | C | ◄►≈ |
| V | on | B | (−) |
| 0–9 . | Ziffern, Punkt | Enter | enter |

- **T-31** Zuordnung über `KeyboardEvent.code` (physische Position), damit sie auf QWERTZ-Tastaturen funktioniert (`KeyY` usw.). Ziffern und Rechenzeichen zusätzlich über `KeyboardEvent.key`, damit der Ziffernblock funktioniert.
- **T-32** Eine einblendbare Übersicht der Tastenzuordnung (Chrome).

---

## 4. Rechner-Logik (Core)

### 4.1 Grundsätze – **MUSS**
- **C-01** Der Core ist ein deterministischer Zustandsautomat: `next = reduce(state, keyId)`. Keine Abhängigkeit von DOM oder Zeit, außer über injizierte Dienste (Uhr für APD, Zufallsquelle für `rand`).
- **C-02** Zahlen werden **dezimal** gerechnet, nicht mit JavaScript-`number`, damit Rundung und Anzeige mit dem Gerät übereinstimmen. Laut Handbuch wird `ans` mit 13 Stellen Genauigkeit gespeichert. Interne Genauigkeit: **13 signifikante Stellen** (Annahme, ⚠ VERIFIZIEREN). Empfehlung: `decimal.js` (lokal gebündelt).
- **C-03** Angezeigt werden **10 signifikante Stellen** (am Gerätefoto: `0.8555555556`), gerundet. Verhalten bei sehr großen/kleinen Zahlen und Umschalten in die wissenschaftliche Darstellung: ⚠ Serie 3/4.
- **C-04** Gültiger Zahlenbereich, Überlauf (`Overflow`) und Unterlauf wie am Gerät. **⚠ VERIFIZIEREN** Grenzen (vermutlich ±9.999999999×10⁹⁹).

### 4.2 Modi – **MUSS**
Aufruf mit `[mode]`, Auswahl mit Pfeiltasten und `[enter]`, verlassen mit `[clear]` oder `[2nd][quit]`. Standardwerte **fett**.

| Einstellung | Optionen |
|---|---|
| Winkel | **DEGREE**, RADIAN, GRADIAN |
| Notation | **NORMAL**, SCI, ENG |
| Dezimalstellen | **FLOAT**, 0 … 9 |
| Komplex | **REAL**, a+bi |
| Darstellung | **FORMULAPR**, CLASSIC |

- **C-10** Bildschirmaufbau, Reihenfolge, Hervorhebung und Bezeichnungen des Mode-Bildschirms exakt wie am Gerät. ⚠ Foto `screens/mode.jpg`.
- **C-11** Indikatoren in der Statuszeile: 2ND, FIX, SCI, ENG, DEG, RAD, GRAD, L1, L2, L3, Pfeile ▲/▼ für weitere Einträge, Multi-Tap-Symbol, Beschäftigt-Anzeige. Welche Indikatoren in welchem Zustand sichtbar sind: ⚠ VERIFIZIEREN.
- **C-12** Die Notation betrifft nur die Anzeige. Werte werden mit voller Genauigkeit gespeichert.

### 4.3 Hauptbildschirm und Eingabe – **MUSS**
- **C-20** Anzeige: 4 Zeilen à 16 Zeichen (Textraster). FORMULAPR-Elemente können mehr als eine Zeilenhöhe beanspruchen.
- **C-21** Ist die Eingabe länger als die Anzeige, wird horizontal geblättert (◄ ►).
- **C-22** Ergebnisse erscheinen rechtsbündig, je nach Platz in derselben oder in der nächsten Zeile.
- **C-23** Verlauf: Mit ▲/▼ durch frühere Eingaben und Ergebnisse blättern. `[enter]` auf einem markierten Eintrag übernimmt ihn in die Eingabezeile. ⚠ VERIFIZIEREN: Anzahl gespeicherter Einträge, Übernahmeverhalten bei Eingaben und bei Ergebnissen.
- **C-24** Cursorarten: normal (überschreibt), insert (fügt ein), Limit (Eingabe voll), Platzhalter-Kästchen (leere Vorlage), FORMULAPR-Cursor (in einem Element). Darstellung und Blinken wie am Gerät. ⚠ Blinkfrequenz.
- **C-25** `[2nd] ◄` / `[2nd] ►` springen an Anfang bzw. Ende der Eingabe. `[2nd] ▲` vom Nenner eines Bruchs aus in den Verlauf (laut Handbuch). ⚠ VERIFIZIEREN.
- **C-26** Automatisches `ans`: Beginnt eine Eingabe mit einem binären Operator, wird `ans` vorangestellt.
- **C-27** Implizite Multiplikation wie am Gerät (z. B. `2π`, `3(4)`).

### 4.4 Löschen und Korrigieren – **MUSS**
- **C-30** `[clear]`: löscht die Eingabezeile. Bei leerer Eingabezeile löscht es den Bildschirm (nicht den Verlauf). Beendet Fehlermeldungen. ⚠ VERIFIZIEREN des genauen Verhaltens.
- **C-31** `[delete]`: löscht das Zeichen am Cursor.
- **C-32** `[2nd][insert]`: schaltet in den Einfügemodus.
- **C-33** `[2nd][clear var]`: löscht alle Variablen (mit Bestätigungsmenü, falls am Gerät vorhanden ⚠).

### 4.5 FORMULAPR – **MUSS** (Kernfunktion)
- **C-40** Darstellung im Lehrbuchformat für: Brüche, Quadratwurzel, n-te Wurzel, Potenzen `x□`, `x²`, `e^□`, `10^□`, `sum(`, `prod(`, `abs(`. Eingabe und Ergebnis.
- **C-41** Verschachtelungstiefe **maximal 4 Ebenen**. Verhalten bei Überschreitung wie am Gerät ⚠ VERIFIZIEREN.
- **C-42** Navigation in Vorlagen: ► / ◄ wechseln zwischen Platzhaltern (z. B. Zähler → Nenner) und verlassen die Vorlage. ▼ / ▲ wechseln im Bruch zwischen Zähler und Nenner. ⚠ VERIFIZIEREN der genauen Regeln.
- **C-43** Bruchtaste: Wird vorher eine Zahl eingegeben, wird sie zum Zähler. Wird zuerst die Bruchtaste gedrückt, entsteht eine leere Vorlage. Im FORMULAPR-Modus dürfen Zähler und Nenner Operatoren, Funktionen und komplexe Zahlen enthalten.
- **C-44** Ergebnisse von Brüchen werden automatisch gekürzt und als **unechte Brüche** ausgegeben, solange kein Dezimalbruch in der Eingabe vorkommt und die Darstellungsgrenzen eingehalten werden. Eine Umwandlung in gemischte Zahlen gibt es **nicht**.
- **C-45** Exakte Ergebnisse, soweit das Gerät sie liefert: Brüche, Wurzelterme, Vielfache von π. Welche Formen genau (z. B. `a√b/c`, `aπ/b`, Kombinationen): ⚠ VERIFIZIEREN mit einer Testserie (Abschnitt 9.3).
- **C-46** Rangfolge der Potenzen: Im **FORMULAPR**-Modus ist `2^3^2 = 2^(3^2) = 512`. Im **CLASSIC**-Modus ist `2^3^2 = (2^3)^2 = 64`.
- **C-47** CLASSIC-Modus: einzeilige Darstellung. Bruchtaste ohne Operatoren oder Funktionen in Zähler und Nenner. Alle Unterschiede zu FORMULAPR exakt nachbilden.

### 4.6 Ergebnis umschalten – **MUSS**
- **C-50** `[◄►≈]` schaltet das letzte Ergebnis, sofern möglich, um zwischen: Bruch ↔ Dezimal, exakter Wurzelterm ↔ Näherung, exakter π-Wert ↔ Näherung.
- **C-51** `[2nd][f◄►d]` wandelt Bruch ↔ Dezimal innerhalb der Bruchgrenzen.
- **C-52** Umschalten funktioniert auch für markierte Zellen in Dateneditor und Funktionstabelle.
- **C-53** Reihenfolge der Zustände bei mehrfachem Drücken: ⚠ VERIFIZIEREN.

### 4.7 Rechenregeln (Rangfolge der Operationen) – **MUSS**
Rangfolge, höchste zuerst (laut Handbuch):
1. Ausdrücke in Klammern
2. Funktionen mit vorangestellter Klammer (z. B. `sin(`)
3. Funktionen hinter dem Argument (z. B. `x²`, `!`)
4. Potenzen und Wurzeln
5. Negation `(−)`
6. Brüche
7. nCr
8. Multiplikation, implizite Multiplikation, Division
9. Addition, Subtraktion
10. Umwandlungen
11. Speichern (`sto→`)
12. Auswerten

- **C-60** Innerhalb einer Stufe von links nach rechts, außer wo Handbuch oder Gerät anderes zeigen (Potenzen, siehe C-46).
- **C-61** Fehlende schließende Klammern werden ergänzt. ⚠ VERIFIZIEREN.
- **C-62** Unterschied `(−)` (Vorzeichen) und `−` (Subtraktion) wie am Gerät, inkl. `Syntax`-Fehler bei falscher Verwendung.

### 4.8 Funktionen – **MUSS**
| Bereich | Funktionen |
|---|---|
| Grundrechenarten | + − × ÷, Klammern, Vorzeichen |
| Potenzen, Wurzeln, Kehrwerte | x², x^□, √, ⁿ√, Kehrwert über `[2nd][1/□]` (FORMULAPR-Vorlage mit Zähler 1) |
| Wissenschaftliche Notation | `EE` |
| Logarithmus, Exponential | ln, log, log zu beliebiger Basis `log□(□)` (FORMULAPR-Vorlage), e^□, 10^□ |
| Trigonometrie | sin, cos, tan und Umkehrungen, Winkelmodus beachten |
| Hyperbelfunktionen | sinh, cosh, tanh und Umkehrungen |
| Konstanten | π, e, i |
| MATH-Menü | `1:sum(` (Syntax `sum(Ausdruck, Variable, untere, obere)`, in FORMULAPR als Σ-Vorlage), `2:prod(` |
| NUM-Menü | `1:abs(`, `2:round(`, `3:iPart(`, `4:fPart(`, `5:int(`, `6:mod(` |
| Wahrscheinlichkeit | `!` (0 ≤ n ≤ 69, ganzzahlig), `nCr`, `rand`, `randint(` |
| Komplexe Zahlen | Eingabe mit `i`, Modus a+bi, Menü `1:conjugate`, `2:real`, `3:imaginary` |

- **C-70** Menütexte **wörtlich** wie am Gerät (englische Bezeichner wie im Handbuch).
- **C-71** Menüs: Auswahl per Pfeiltasten + `[enter]` oder per Zifferntaste. Mehrere Menüs auf einer Taste werden mit ◄ ► gewechselt (z. B. MATH ↔ NUM). Titelzeile und Hervorhebung wie am Gerät.
- **C-72** `rand` nutzt eine Zufallsquelle, die für Tests deterministisch gesetzt werden kann. Speichern eines Startwerts (Seed) per `sto→ rand`: ⚠ prüfen, ob vorhanden.

### 4.9 Variablen, Speicher, `ans` – **MUSS**
- **C-80** 8 Variablen: x, y, z, t, a, b, c, d. Sie speichern reelle oder komplexe Zahlen.
- **C-81** `[sto→]` + Variablentaste speichert. `[2nd][recall]` zeigt das Menü RECALL VAR mit den Einträgen `1`–`8` und ihren Werten.
- **C-82** `ans` = letztes Ergebnis des Hauptbildschirms, 13 Stellen Genauigkeit.
- **C-83** Speicherinhalt, Verlauf, Modi und offene Eingaben bleiben beim automatischen Abschalten (APD) erhalten. In der Web-App bleiben sie zusätzlich beim Neuladen der Seite erhalten (lokal, siehe 7.2).

### 4.10 Gespeicherte Operationen – **MUSS**
- **C-90** `[2nd][set op]` definiert eine Operation (z. B. `+35`), bestätigt mit `[enter]`. Anschließend wird die Meldung `Operation set! [2nd][op] pastes to Home Screen` angezeigt (weiter mit beliebiger Taste).
- **C-91** `[2nd][op]` wendet die Operation auf die Eingabe oder das letzte Ergebnis an. Wird `op` direkt auf ein op-Ergebnis angewendet, zählt ein Iterationszähler (`n=1`, `n=2`, …) mit.
- **C-92** Löschen: `[2nd][set op]` dann `[clear]`. Fehlermeldung bei `op` ohne Definition: `[2nd][set op]: Operation is not defined.`

### 4.11 Statistik und Verteilungen – **MUSS**
**Dateneditor** (`[data]`)
- **C-100** Drei Listen L1, L2, L3 mit je bis zu 50 Elementen. Navigation mit Pfeiltasten, Werte eingeben, `[sto→]` speichert eine Zelle in eine Variable.
- **C-101** Menüs im Dateneditor (`[data]` erneut, dann ◄ ►):
  - CLEAR: `1: Clear L1`, `2: Clear L2`, `3: Clear L3`, `4: Clear ALL`
  - FORMULA: `1: Add/Edit Frmla`, `2: Clear L1 Frmla`, `3: Clear L2 Frmla`, `4: Clear L3 Frmla`, `5: Clear ALL`
  - OPS: `1: Sort Sm-Lg…`, `2: Sort Lg-Sm…`, `3: Sequence…`, `4: Sum List…`
  
  Wortlaut und Schreibweise genau wie am Gerät ⚠.
- **C-102** Listenformeln: Eine Liste wird aus einer Formel berechnet (z. B. `L2 = L1²`). Kennzeichnung im Spaltenkopf und Neuberechnung wie am Gerät.

**STAT-Menü** (`[2nd][stat]`)
- **C-103** `1: StatVars`, `2: 1-VAR STATS`, `3: 2-VAR STATS`. Eingabemasken für DATA- und FREQ-Liste (FREQ optional, auch nicht ganzzahlige Häufigkeiten).
- **C-104** Ergebnisse (Reihenfolge und Bezeichner wie am Gerät ⚠):
  - 1-Var: n, x̄, Sx, σx, Σx, Σx², minX, Q1, Med, Q3, maxX
  - 2-Var: zusätzlich ȳ, Sy, σy, Σy, Σy², Σxy, minY, maxY
  - Sx ist bei nicht ganzzahligen Häufigkeiten undefiniert (Anzeige wie am Gerät).
- **C-105** **Keine Regression.** 2-VAR STATS liefert nur Kennzahlen.

**DISTR-Menü** (`[2nd][stat]` ► ⚠)
- **C-106** `1: Normalcdf`, `2: Binomialpdf`, `3: Binomialcdf`, `4: Poissonpdf`, `5: Poissoncdf`
  - Normalcdf: LOWERbnd (Standard −1E99), UPPERbnd (Standard 1E99), μ (Standard 0), σ (Standard 1)
  - Binomialpdf: n, p, x mit Optionen SINGLE / LIST / ALL
  - Binomialcdf: n, p, x mit Optionen SINGLE / BOUNDS / LIST / ALL
  - Poissonpdf / Poissoncdf: μ (Standard 1, > 0), x mit Optionen SINGLE / LIST
- **C-107** ⚠ VERIFIZIEREN: Gibt es `invNormal` (Quantile)? Das Handbuch nennt in der Fehlertabelle `Enter 0<area<1`, im Menü fehlt der Eintrag. Entscheidung allein nach dem echten Gerät.
- **C-108** Ergebnisse von ALL und LIST werden in eine Liste geschrieben bzw. angezeigt wie am Gerät ⚠.
- **C-109** **Kein Normalpdf** für einen x-Wert.

### 4.12 Funktionstabelle und Ausdrücke – **MUSS**
- **C-110** `[table]`: Menü `1: Add/Edit Func`, `2: f(`, `3: g(`.
- **C-111** Zwei Funktionen f(x) und g(x). Einstellungen: Start, Step (positiv oder negativ), Auto oder Ask-x. Tabelle zeigt x, f(x) und g(x) gleichzeitig. Bei Ask-x werden x-Werte manuell eingetragen und können überschrieben werden.
- **C-112** `f(` und `g(` sind am Hauptbildschirm aufrufbar. Komplexe Funktionswerte nur am Hauptbildschirm.
- **C-113** `[2nd][expr]`: Ausdruck mit Variablen eingeben, der Rechner fragt die Werte der vorkommenden Variablen ab (vorbelegt mit gespeicherten Werten) und aktualisiert die Variablen. Übernahme eines Terms vom Hauptbildschirm bzw. aus dem Verlauf wie im Handbuch beschrieben. Verlassen mit `[2nd][quit]`.

### 4.13 Physikalische Konstanten – **MUSS**
- **C-120** Menü mit den Registern NAMES und UNITS (gleiche 20 Konstanten, unterschiedliche Anzeige), Wechsel mit ◄ ►.
- **C-121** Konstanten: c, g, h, NA, R, mₑ, mₚ, mₙ, mμ, G, F, a₀, rₑ, k, e, u, atm, ε₀, μ₀, Cc.
- **C-122** Zahlenwerte **exakt wie am Gerät** (nicht aus CODATA übernehmen). ⚠ VERIFIZIEREN: alle 20 Werte am Gerät ablesen und in `src/core/constants.ts` eintragen.

### 4.14 Bewusst NICHT enthalten – **MUSS NICHT** (darf nicht implementiert werden)
Folgende Funktionen hat das Gerät bewusst nicht. Sie dürfen auch nicht über Umwege (Chrome, Zusatzmenüs, versteckte Tasten) verfügbar sein:
- Termumformungen mit Variablen
- Gleichungs- und Gleichungssystemlöser
- Ableitungen, Integrale (auch numerisch)
- Funktionsgraphen
- Vektoren, Matrizen, Koordinatenrechnung
- Regressionen
- Normalpdf für einen x-Wert
- Umwandlung unechter Bruch ↔ gemischte Zahl
- Umwandlung kartesisch ↔ polar
- Zahlensysteme (bin, hex …), Logikoperationen
- Einheitenumrechnung
- Winkelumrechnung DMS (°′″) ⚠ VERIFIZIEREN: ist am Gerät wirklich keine Winkelumrechnung vorhanden?

### 4.15 Fehlermeldungen – **MUSS**
- **C-130** Fehler werden als eigener Bildschirm mit dem Text des Geräts angezeigt. `[clear]` (und ggf. ◄ ⚠) kehrt zur Eingabe zurück, Cursor an der Fehlerstelle ⚠.
- **C-131** Alle Meldungen laut Handbuch, Wortlaut **exakt wie am Gerät** (⚠ Schreibweise, Zeilenumbruch):

| Meldung | Auslöser (Beispiele) |
|---|---|
| Argument | falsche Anzahl Argumente; bei sum/prod untere Grenze > obere |
| Bounds: Enter LOWER ≤ UPPER | Normalcdf/Binomialcdf mit vertauschten Grenzen |
| Break | Berechnung mit `[on]` abgebrochen |
| Calculate 1-Var or 2-Var Stat | StatVars ohne vorherige Statistik |
| Dimension mismatch | Listen unterschiedlicher Länge |
| Division by 0 | Division durch 0 |
| Domain | Argument außerhalb des Definitionsbereichs (log x ≤ 0, sin⁻¹ mit \|x\| > 1, x! nicht ganzzahlig oder außerhalb 0–69 …) |
| Enter 0<area<1 | siehe C-107 |
| Enter sigma>0 | σ ≤ 0 |
| Expression is too long | Eingabe zu lang |
| Formula | Listenformel ohne Listennamen oder mit Selbstbezug |
| Frequency: Enter FREQ≥0 | negative Häufigkeit |
| Input must be non-negative Integer | ganzzahlige Eingabe erwartet |
| Input must be Real | reelle Eingabe erwartet |
| Invalid data type | falscher Datentyp |
| Invalid function | f/g vor Definition verwendet |
| List Dimension 1≤dim(list)≤50 | leere Liste bei Sum List; Sequenzlänge 0 oder > 50 |
| Mean: Enter mu>0 | μ ≤ 0 bei Poisson |
| Memory limit reached | Zirkelbezug, zu lange Berechnung |
| [2nd][set op]: Operation is not defined. | siehe C-92 |
| Overflow | Ergebnis zu groß |
| Probability: Enter 0≤p≤1 | p außerhalb [0;1] |
| Statistics | ungültiger Statistikaufruf, keine Daten |
| Step size must not be 0 | Schrittweite 0 bei Sequence |
| Syntax | falsch platzierte Funktion, Argument, Klammer oder Komma |
| TRIALS: Enter 0≤n≤49 | n außerhalb des Bereichs bei Binomial…/ALL |

### 4.16 Ein/Aus, Reset, APD – **MUSS**
- **C-140** `[on]` schaltet ein. Während einer Berechnung bricht `[on]` ab (`Break`).
- **C-141** `[2nd][off]` schaltet aus **und setzt zurück** (Besonderheit des Geräts für Prüfungssicherheit): Standardmodi, Variablen, Verlauf, Statistikdaten, Listen, gespeicherte Operationen, Funktionen und Ausdrücke werden gelöscht. Beim nächsten Einschalten erscheint die Anzeige, die das Gerät nach dem Reset zeigt (inkl. Betriebssystem-Anzeige) ⚠ Foto.
- **C-142** APD: Nach ca. 3 Minuten ohne Tastendruck schaltet das Gerät ab. Alles bleibt erhalten, `[on]` setzt fort. In der App wird das emuliert. In den App-Einstellungen (Chrome) lässt es sich für Vorführungen abschalten. Standard: **an**.
- **C-143** Kontrastverstellung wie am Gerät: `[2nd][−]` bzw. `[2nd][+]` (Beschriftung `◄◐` / `◐►`) verändern den Kontrast in Stufen. Im LCD wird das als hellere/dunklere Pixel dargestellt – **KANN** (geringe Relevanz am Beamer, aber die Tasten müssen etwas tun und dürfen keinen Fehler erzeugen).

---

## 5. Anzeige (LCD)

- **D-01** **MUSS** Pixelanzeige: Das LCD wird als Punktmatrix auf einem `<canvas>` gezeichnet. Jedes Pixel ist sichtbar (leichter Abstand/Gitter, LCD-typischer grünlich-grauer Hintergrund, dunkle Pixel).
- **D-02** **MUSS** Auflösung und Pixelgeometrie wie am echten Display. ⚠ VERIFIZIEREN: Pixelanzahl (Breite × Höhe) inkl. Statuszeile am Gerät bzw. auf Makrofoto auszählen. Bis dahin ist die Auflösung eine Konstante in `src/lcd/geometry.ts`.
- **D-03** **MUSS** Eigene Pixelschrift: Zeichen, Symbole und FORMULAPR-Elemente (Bruchstrich, Wurzelzeichen, Σ, Exponentenhöhe, kleine Schrift für Indizes) werden als eigene Bitmap-Glyphen in der App definiert. Sie werden so gestaltet, dass Form, Größe und Laufweite der Anzeige des Geräts **funktional** entsprechen (gleiche Zeilen- und Zeichenaufteilung, gleiche Platzverhältnisse). Die Glyphen werden **nicht** aus Software, Firmware oder Bildschirmfotos des Herstellers extrahiert.
- **D-04** **MUSS** Statuszeile mit den Indikatoren aus C-11.
- **D-05** **MUSS** Skalierung um ganzzahlige Faktoren bzw. pixelgenau (`image-rendering: pixelated`, devicePixelRatio beachten), damit die Pixel am Beamer scharf bleiben.
- **D-06** **MUSS** Darstellung im Verlauf: Eingaben linksbündig, Ergebnisse rechtsbündig, Trennung und Hervorhebung (invertiert) beim Blättern wie am Gerät.
- **D-07** **SOLL** Optionaler Hochkontrast-Modus für schlechte Beamer (z. B. schwarze Pixel auf weißem Grund). Nur Farben ändern sich, keine Inhalte. (Chrome-Einstellung)
- **D-08** **MUSS** Layout-Engine für FORMULAPR: Box-Modell (Breite, Höhe, Grundlinie) für verschachtelte Elemente, damit Brüche, Exponenten und Wurzeln korrekt gestapelt und abgeschnitten werden.

---

## 6. Vorführhilfen für den Unterricht (Chrome) – **SOLL**

Diese Funktionen gehören **nicht** zum Rechner. Sie liegen optisch klar getrennt außerhalb des Gehäuses und erweitern den Funktionsumfang des Rechners nicht.

| ID | Anforderung | Priorität |
|---|---|---|
| V-01 | **Tastenprotokoll:** Leiste, die die letzten gedrückten Tasten als Tastensymbole zeigt (z. B. `2nd` `√` `2` `5` `enter`), inkl. Zweitfunktion als „2nd + Aufdruck“. Löschen per Knopf. | MUSS |
| V-02 | **Tasten-Hervorhebung:** Die gedrückte Taste leuchtet am emulierten Gerät kurz auf (gut sichtbar am Beamer, ca. 300–500 ms). | MUSS |
| V-03 | **Vollbild-Modus** (Fullscreen API) und Layout-Varianten: „Rechner groß“, „LCD groß + Tastatur“, „nur LCD“. Eine Fernsteuerung (Tablet bedient, zweites Gerät zeigt an) ist nicht vorgesehen, siehe 12. | MUSS |
| V-04 | **Zoom** des Rechners stufenlos oder in Stufen, Layout bleibt stabil. | SOLL |
| V-05 | **Screenshot des LCD** als PNG herunterladen (lokal erzeugt, für Arbeitsblätter). Optional in ganzzahliger Vergrößerung. | SOLL |
| V-06 | **Tastenfolge als Text kopieren** (z. B. `[2nd][√] 25 [enter]`) für Arbeitsblätter. | KANN |
| V-07 | **Zurücksetzen** des Emulators per Knopf (entspricht C-141), mit Rückfrage. | MUSS |
| V-08 | **APD an/aus** (C-142). | MUSS |
| V-09 | **Übersicht der PC-Tastenbelegung** (T-32). | SOLL |
| V-10 | **Zustand exportieren/importieren** als lokale JSON-Datei (z. B. vorbereitete Listen L1–L3 für eine Stunde). Kein Upload. | KANN |

---

## 7. Nicht-funktionale Anforderungen

### 7.1 Plattform und Darstellung
- **N-01** **MUSS** Läuft in aktuellen Versionen von Safari (iPadOS), Chrome (Android, Windows, ChromeOS), Edge und Firefox.
- **N-02** **MUSS** Optimiert für Tablet im Querformat (Rechner links/mittig, Vorführhilfen daneben). Hochformat nutzbar.
- **N-03** **MUSS** Keine Verzögerung spürbar: Tastendruck bis Anzeige < 50 ms auf einem Mittelklasse-Tablet.
- **N-04** **SOLL** App-Oberfläche (Chrome) auf Deutsch. Texte im LCD so wie am Gerät.

### 7.2 Datenschutz – **MUSS**
- **N-10** Kein Login, keine Konten.
- **N-11** Kein Tracking, keine Analytics, keine Telemetrie, keine Fehlerberichte an Dritte.
- **N-12** **Keine externen Anfragen** zur Laufzeit: keine CDNs, keine Webfonts von Dritten, keine externen Skripte, Bilder oder APIs. Alles wird mitgebündelt.
- **N-13** Zustand wird nur lokal gespeichert (`localStorage` oder `IndexedDB`), mit `try/catch` abgesichert. Knopf „Alle lokalen Daten löschen“.
- **N-14** Keine Cookies.
- **N-15** Content-Security-Policy per `<meta http-equiv>`: `default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; connect-src 'none'` (für PWA-Service-Worker ggf. anpassen).
- **N-16** Kurzer Datenschutzhinweis in der App („Diese App speichert nur lokal in Ihrem Browser und sendet keine Daten“).

### 7.3 Betrieb
- **N-20** **MUSS** Rein statische Auslieferung. Deployment per GitHub Actions auf **GitHub Pages** bei Push auf `main`.
- **N-21** **MUSS** Relative Pfade bzw. konfigurierbarer `base`-Pfad, damit die App unter `https://<user>.github.io/<repo>/` läuft.
- **N-22** **SOLL** PWA: installierbar, offline nutzbar (Service Worker cacht alle Assets). Updates werden beim nächsten Start übernommen, mit Hinweis.

### 7.4 Rechtliches und Gestaltung – **MUSS**
- **N-30** Eigenständige Gestaltung des Gehäuses: kein Herstellerlogo, keine Herstellermarken im Gerätebild, kein nachgebautes Gehäusedesign, eigene Farben. Tastenanordnung und Tastenaufdrucke (mathematische Bezeichnungen) entsprechen dem Original, weil sie für die Bedienung nötig sind.
- **N-31** App-Name ohne Herstellermarke: „WTR-Trainer“. Kein Hinweis auf Hersteller oder Modell (Festlegung der Lehrkraft, 01.12.2026).
- **N-32** Kein Code, keine Firmware, keine Schriften, Grafiken oder Texte aus Software oder Handbüchern des Herstellers in der ausgelieferten App (außer kurzen Bezeichnern, die auf dem Gerät erscheinen, z. B. Menüeinträge und Fehlermeldungen).
- **N-33** Hinweis im Impressum/Info-Dialog: Die App ist ein Lernwerkzeug und **kein zugelassenes Hilfsmittel für Prüfungen**.
- **N-34** Vor einer öffentlichen Veröffentlichung klärt die Schule die Rechtslage (Marken, Design) bei Bedarf mit der Schulleitung bzw. dem Schulträger. Dieser Katalog ist keine Rechtsberatung.

### 7.5 Barrierefreiheit – **SOLL**
- **N-40** Tasten sind Buttons mit `aria-label` (z. B. „Zweitfunktion Quadratwurzel“).
- **N-41** Ausreichende Kontraste in der Chrome-Oberfläche (WCAG AA).

### 7.6 Qualität
- **N-50** **MUSS** TypeScript im strikten Modus.
- **N-51** **MUSS** Testabdeckung des Core ≥ 90 % (Zeilen).
- **N-52** **MUSS** Alle Tests laufen in GitHub Actions. Deployment nur bei grünen Tests.

---

## 8. Architektur und Tech-Stack (Empfehlung)

| Bereich | Empfehlung |
|---|---|
| Build | Vite + TypeScript |
| UI | Vanilla TS oder ein leichtgewichtiges Framework (Preact/Lit). Kein schweres Framework nötig. |
| Dezimalarithmetik | `decimal.js` (lokal gebündelt) |
| LCD | `<canvas>` 2D, eigener Pixel-Renderer |
| Tests | Vitest (Core, Layout, Renderer per Pixel-Snapshot), Playwright (UI, Touch, Tastatur) |
| PWA | `vite-plugin-pwa` (optional) |
| Deployment | GitHub Actions → GitHub Pages |

**Verzeichnisstruktur (Vorschlag)**
```
/src
  /core        Zustandsautomat, Parser, Auswertung, Menüs, Modi (keine DOM-Abhängigkeit)
    keys.ts    Tasten-IDs, Primär-/Zweitbelegung, Multi-Tap-Zyklen
    constants.ts
  /formulapr   Layout-Engine (Box-Modell) für FORMULAPR-Ausdrücke
  /lcd         Pixel-Glyphen, Geometrie, Renderer (State → Bitmap)
  /ui          Tastatur, Touch/Keyboard-Input, Vorführhilfen, Einstellungen
  /storage     lokale Persistenz
/tests
  /sequences   Tastenfolgen-Tests (JSON/YAML), siehe Abschnitt 9
/docs
  OPEN_QUESTIONS.md
  /reference   (siehe 1.3, nicht ausgeliefert)
.github/workflows/deploy.yml
```

**Datenfluss:** `Eingabe (Touch/Tastatur) → keyId → core.reduce(state, keyId) → neuer State → formulapr.layout → lcd.render → Canvas`. Vorführhilfen hören auf dieselben keyIds.

---

## 9. Abnahme: Tastenfolgen-Tests

### 9.1 Format
Jeder Test beschreibt Ausgangszustand, Tastenfolge und erwartete Anzeige bzw. erwarteten Zustand:

```yaml
- id: TF-001
  title: Quadratwurzel
  setup: reset            # reset | keep
  keys: [2nd, x2, "2", "5", enter]
  expect:
    result: "5"           # Text des letzten Ergebnisses
    # optional: screen: [Zeile1, Zeile2, Zeile3, Zeile4]  (Textabbild)
    # optional: indicators: [DEG]
    # optional: error: "Domain"
  verified: handbuch      # handbuch | geraet | offen
```

- **A-01** `verified: geraet` bedeutet: am echten Gerät geprüft (Datum und Kürzel der Lehrkraft in `abgleich.md`).
- **A-02** Zusätzlich Pixel-Snapshot-Tests für ausgewählte Bildschirme. Referenzbilder werden aus der eigenen App erzeugt, nachdem sie visuell mit Fotos des Geräts abgeglichen wurden.

### 9.2 Start-Testfälle (aus Handbuch abgeleitet)
| ID | Tastenfolge (sinngemäß) | Erwartung | Status |
|---|---|---|---|
| TF-001 | `[2nd][√] 25 [enter]` | 5 | Handbuch |
| TF-002 | FORMULAPR: `2 [x□] 3 [x□] 2 [enter]` | 512 | Handbuch |
| TF-003 | CLASSIC: `2 ^ 3 ^ 2 [enter]` | 64 | Handbuch |
| TF-004 | `3 [n/d] 4 ► + 1 [n/d] 2 [enter]` | 5/4 (unechter Bruch, FORMULAPR) | Handbuch-Regel |
| TF-005 | danach `[◄►≈]` | 1.25 | Handbuch-Regel |
| TF-006 | `0.5 [n/d] 2 [enter]` | Dezimalergebnis 0.25 | Handbuch-Regel |
| TF-007 | `[π] 12 [x²] [enter]` | 144π, nach `[◄►≈]` 452.3893421 ⚠ Stellen | Handbuch |
| TF-008 | `[2nd][set op] + 35 [enter]`, `0 [2nd][op]` 8× | 280, Zähler n=8 | Handbuch |
| TF-009 | `[2nd][op]` ohne Definition | Fehler `[2nd][set op]: Operation is not defined.` | Handbuch |
| TF-010 | `[ln] 0 ) [enter]` ⚠ | Fehler `Domain` | Handbuch |
| TF-011 | `1 ÷ 0 [enter]` | Fehler `Division by 0` | Handbuch |
| TF-012 | `70 [!] [enter]` | Fehler `Domain` | Handbuch |
| TF-013 | `[sin]` 2× | `sin⁻¹(` eingefügt, Multi-Tap aktiv | Handbuch |
| TF-014 | `[x yzt abcd]` 3× | `z` eingefügt | Handbuch |
| TF-015 | Modus DEGREE: `[sin] 30 ) [enter]` | 0.5 oder 1/2 ⚠ | offen |
| TF-016 | `5 [sto→] [x] [enter]`, dann `[2nd][recall]` | x = 5 in RECALL VAR | Handbuch |
| TF-017 | `[2nd][off]`, `[on]` | alle Standardmodi, Variablen leer, Verlauf leer | Hersteller |
| TF-018 | Normalcdf mit Standardwerten, LOWER −1, UPPER 1 | 0.6826894921 ⚠ Stellen | offen |
| TF-019 | Binomialpdf n=10, p=0.5, x=5 | 0.24609375 ⚠ Darstellung | offen |
| TF-020 | Binomialcdf ALL mit n=50 | Fehler `TRIALS: Enter 0≤n≤49` | Handbuch |
| TF-021 | `[ln log]` bis `log□(□)`, Basis 3, ►, 9 `[enter]` | Eingabe `log₃(9)`, Ergebnis `2` rechtsbündig | Gerät (Foto) |
| TF-022 | Ergebnis mit 10 Stellen, z. B. `0.77 ÷ 0.9 [enter]` (Dezimaleingabe erzwingt Dezimalergebnis) | `0.8555555556` | Gerät (Foto, Rechnung vermutet) |
| TF-024 | `[2nd][1/□] 2 [enter]` | Eingabe `1/2` als Bruch, Ergebnis `1/2` | Gerät (Lehrkraft) |
| TF-025 | `[2nd][1/□] 77 [enter]`, dann `[◄►≈]` | `1/77`, dann `0.01298701299` (10 signifikante Stellen) | Gerät (Lehrkraft), Dezimalwert ⚠ |
| TF-023 | `[math] ► 2` (`round(`) `1.2345 [2nd][,] 2 ) [enter]` | `1.23` | Handbuch-Regel |

### 9.3 Abgleich-Serien am echten Gerät (von der Lehrkraft durchzuführen)
Claude Code erzeugt für jede offene Frage eine Tastenfolge. Die Lehrkraft tippt sie am echten Gerät ein, fotografiert die Anzeige oder notiert sie, und das Ergebnis wird als Test mit `verified: geraet` übernommen. Mindestens folgende Serien:

1. **Exakte Ergebnisse:** √8, √12/3, 1/√2, √2·√3, 2π/3, π/2+π/3, √(1/4), ³√27, ³√−8, sin(30), cos(45), tan(60) (DEG), sin(π/6) (RAD), jeweils mit mehrfachem `[◄►≈]`.
2. **Bruchgrenzen:** Brüche mit großen Zählern/Nennern, wann wird dezimal ausgegeben?
3. **Anzeigeformate:** FLOAT/FIX 0–9/SCI/ENG mit 1/3, 123456789012, 0.000012345, −2/3.
4. **Grenzwerte:** 10^99·10, 69!, sehr kleine Zahlen.
5. **Verlauf:** Anzahl der Einträge, Verhalten von `[enter]` auf Ergebnis/Eingabe.
6. **Cursor und Bearbeiten:** delete/insert in FORMULAPR-Vorlagen, Verschachtelungsgrenze 4.
7. **Alle Menüs:** Foto jedes Menübildschirms.
8. **Alle Fehlermeldungen:** Foto jedes Fehlerbildschirms.
9. **Statistik:** Beispieldatensatz (z. B. 2, 4, 4, 5, 7, 9 mit Häufigkeiten) → alle Kennzahlen und deren Reihenfolge.
10. **Konstanten:** alle 20 Werte (NAMES und UNITS).
11. **Tabelle:** f(x)=x², g(x)=2x, Start −2, Step 0.5, Auto und Ask-x.

---

## 10. Definition of Done (pro Anforderung)
- Implementiert, Tests vorhanden und grün.
- Keine offenen `UNVERIFIED`-Markierungen für diese Anforderung **oder** der offene Punkt ist in `OPEN_QUESTIONS.md` dokumentiert.
- Am Tablet (Touch) und am Desktop (Tastatur) manuell geprüft.
- Auf GitHub Pages deployt.

---

## 11. Phasenplan

| Phase | Inhalt | Ergebnis |
|---|---|---|
| **0 – Gerüst** | Repo, Vite/TS, Lint, Vitest, Playwright, GitHub Actions + Pages, CSP, leeres LCD-Canvas, Tastaturlayout (3.1) mit Touch-Feedback | Leere, deploybare App mit klickbarer Tastatur |
| **1 – Rechnen** | Core: Ziffern, Grundrechenarten, Klammern, Rangfolge der Operationen, `ans`, Verlauf, clear/delete/insert, 2nd, Modus-Menü, Fehlerbildschirm, Variablen, Dezimalarithmetik | Rechnet korrekt in CLASSIC-ähnlicher Darstellung |
| **2 – FORMULAPR** | Layout-Engine, Pixel-Glyphen, Brüche, Wurzeln, Potenzen, exakte Ergebnisse, `◄►≈`, `f◄►d`, CLASSIC-Modus | Kernfunktion für den Unterricht |
| **3 – Funktionen** | Trig/Hyp, ln/log/e/10, Multi-Tap, π e i, MATH/NUM-Menü, sum/prod, Wahrscheinlichkeit, set op/op, Konstanten, Komplex | Vollständiger Hauptbildschirm |
| **4 – Werkzeuge** | Dateneditor, Listenformeln, OPS, STAT, DISTR, Funktionstabelle, expr | Vollständiger Funktionsumfang |
| **5 – Vorführung** | Tastenprotokoll, Hervorhebung, Vollbild, Layouts, Zoom, Screenshot, Reset, APD, Persistenz, PC-Tastatur | Unterrichtstauglich |
| **6 – Feinschliff** | PWA, Barrierefreiheit, Abgleich-Serien abarbeiten, Performance auf Tablets | Version 1.0 |

---

## 12. Außerhalb des Umfangs (Version 1)
- Fernsteuerung (Tablet steuert eine zweite Instanz am Beamer-Rechner). Annahme: Das Tablet wird direkt an den Beamer angeschlossen bzw. gespiegelt.
- Emulation anderer Rechnermodelle.
- Mehrsprachigkeit der App-Oberfläche.
- Aufgaben-/Übungsmodus, Lernstandserfassung.
- Jede Rechenfunktion, die das echte Gerät nicht hat (siehe 4.14).

---

## 13. Offene Punkte (Startliste für `docs/OPEN_QUESTIONS.md`)
| ID | Frage | Wie klären |
|---|---|---|
| OQ-01 | ~~Position aller Zweitbelegungen~~ **erledigt** (Foto, 3.2) | – |
| OQ-02 | Pixelauflösung des Displays, Statuszeile | Makrofoto, Pixel zählen |
| OQ-03 | Interne Genauigkeit, Zahlenbereich (Anzeige: 10 Stellen, erledigt) | Serie 3 + 4 |
| OQ-04 | Reihenfolge der Multi-Tap-Zyklen (ln/log/log□, e/10, π/e/i) | am Gerät durchtippen |
| OQ-05 | Gibt es invNormal? Wo? | DISTR-Menü fotografieren |
| OQ-06 | ~~Funktion über der Bruchtaste~~ **erledigt**: Kehrwert-Vorlage `1/□`. Offen: Wird eine **vorher** eingegebene Zahl (z. B. `77 [2nd][1/□]`) zum Nenner, oder entsteht `77·1/□`? Ist die 1 im Zähler mit dem Cursor erreichbar/änderbar? Verhalten im CLASSIC-Modus? | am Gerät testen |
| OQ-07 | Welche exakten Formen (Wurzel, π, Trig-Werte) liefert das Gerät? | Serie 1 |
| OQ-08 | Anzeige nach Reset/Einschalten (Betriebssystem-Anzeige) | Foto |
| OQ-09 | Verhalten von `[clear]` bei leerer Zeile, Fehlerrücksprung | am Gerät testen |
| OQ-10 | Werte der 20 Konstanten | Serie 10 |
| OQ-11 | Bildschirme und Bedienung von expr-eval, constants, complex, random, set op/op, clear var (Positionen erledigt) | Fotos der Bildschirme |
| OQ-12 | ~~Kontrastverstellung: welche Tasten?~~ **erledigt** (`[2nd][−]` / `[2nd][+]`); Anzahl Stufen offen | Gerät |
| OQ-13 | Winkelumrechnung (DMS, ° r g) vorhanden? | Gerät |
| OQ-14 | Auto-Repeat bei welchen Tasten? | Gerät |
| OQ-15 | Länge des Verlaufs, maximale Eingabelänge | Gerät |
