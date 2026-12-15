# Offene Fragen (Abgleich mit dem echten Gerät)

Regeln (SPEC.md, Abschnitt 0):

- Was weder SPEC.md noch das Handbuch eindeutig festlegen, wird **nicht geraten**.
- Jede offene Frage bekommt eine ID, eine konkrete Tastenfolge zum Prüfen am Gerät und die Stellen im Code, die betroffen sind.
- Vorläufige Implementierungen sind im Code mit `// UNVERIFIED: OQ-xx` markiert. Suche: `grep -rn "UNVERIFIED" src`.
- Das Ergebnis am Gerät wird in `docs/abgleich.md` protokolliert und als Test mit `verified: geraet` übernommen. Danach wird die Frage hier als **erledigt** markiert und die Markierung im Code entfernt.

Tastenfolgen werden mit den Aufdrucken der Tasten geschrieben, Zweitfunktionen als `[2nd][…]`.

## Übersicht

| ID | Thema | Status | Betroffene Stellen |
|---|---|---|---|
| OQ-01 | Position aller Zweitbelegungen | erledigt (Foto, SPEC 3.2) | – |
| OQ-02 | Platzbedarf von FORMULAPR-Elementen (Zeilen, Zeichen); Pixelauflösung zweitrangig | **offen** (Prüfliste B12) | `src/formulapr/layout.ts`, `homeScreen` in `src/core/screen.ts` |
| OQ-03 | Interne Genauigkeit, Zahlenbereich | erledigt (Gerät: 16 Stellen, abgeschnitten; Auslöschung unter 10^(e−11) → 0; Overflow ab 1ᴇ100, Unterlauf → 0); **offen**: Abschneiden auch bei ×, +; Rundung von ans (Handbuch: 13 Stellen) | `src/core/numbers.ts` |
| OQ-04 | Reihenfolge der Multi-Tap-Zyklen, ► beendet den Zyklus | erledigt (Handbuch: sin → sin⁻¹ → sinh → sinh⁻¹, ln → log → logBASE, e□ → 10□, ! → nCr, π → e → i; Gerät: Umlauf nach dem letzten Eintrag – ln 4×, e□ 3×, π 4×, ! 3×, sin 5×; ► beendet nur den Zyklus – `[sin] ► [sin]` → `sin(sin(`) | `MULTI_TAP_CYCLES` in `src/core/keys.ts`, `multiTap` und `reduce` in `src/core/state.ts` |
| OQ-05 | Gibt es invNormal? | erledigt (Gerät: nein, DISTR hat genau fünf Einträge) | `src/core/menus.ts` |
| OQ-06 | Kehrwert-Vorlage `1/□` | teilweise erledigt (Gerät: `[2nd][1/□] 2` → 1/2, `77 [2nd][1/□]` → 1/77; Handbuch: leerer Nenner + `[enter]` → `1/ans`); **offen**: Zähler änderbar?, CLASSIC (B9) | `insertReciprocal`, `fillReciprocal` in `src/core/state.ts` |
| OQ-07 | Exakte Ergebnisformen (Wurzel, π, Trig-Werte) | erledigt (Gerät: √8 → 2√2, 1/√2 → √2/2, sin(45) → √2/2, cos(150) → ⁻√3/2; Sitzung E: √12÷3 → 2√3/3, √2×√3 → √6, 2π/3, π/2+π/3 → 5π/6, √(1/4) → 1/2, ³√27 → 3, ³√⁻8 → ⁻2, cos(45) → √2/2, tan(60) → √3, tan(30) → √3/3, sin(15) → (√6−√2)/4, cos(75) → (√6−√2)/4, tan(15) → 2−√3, sin(18) dezimal, sin⁻¹(0.5) → 30, RAD sin⁻¹(1/2) → π/6, GRAD sin(50) → √2/2; Handbuch: 2π, 144π, π/4, sin(30) → 1/2, 5cos(π/4) → 5√2/2, √58 auch in FIX) | `src/core/exact.ts`, `src/core/result.ts`, `trig` in `src/core/functions.ts` |
| OQ-08 | Anzeige nach Reset/Einschalten | **offen** | `src/core/state.ts`, `MEMORY_CLEARED_LINES` in `src/core/screen.ts` |
| OQ-09 | `[clear]` bei leerer Zeile, Rücksprung aus Fehlern | erledigt (`[2nd][quit]` → leere Zeile; Sitzung E: zweites `[clear]` leert den Bildschirm; `[clear]` im Fehler: Syntax → Cursor auf der Fehlerstelle; Rechenfehler → an der Stelle, die die Rechnung auslöst – `12+1÷0` und `9ᴇ99×10` am Zeilenende, `5+ln(0)` auf der `)`); **offen**: Fehler mitten in der Zeile (`1÷0+5`), Fehler in Vorlagen | `clearLine`, `reduceError` in `src/core/state.ts` |
| OQ-10 | Werte der 20 Konstanten | erledigt (Tabelle der Lehrkraft vom 30.11.2026, CODATA 2018; das deutsche Handbuch nennt ältere Werte); **offen**: Kontrolle `[2nd][constants] 3 [enter]` → `6.62607015ᴇ⁻34` (C3); Menütexte siehe OQ-47 | `src/core/constants.ts` |
| OQ-11 | Bildschirme von expr-eval, constants, complex, random, set op/op | teilweise erledigt (Handbuch-Abbildungen: RANDOM, NAMES/UNITS, op-Editor, „Operation set!“, Zähler n=1); Gerät: Titel `COMPLEX`); **offen**: expr-eval (Phase 4) | `src/core/menus.ts`, `setOpScreen` in `src/core/screen.ts` |
| OQ-12 | Kontrast: Richtung von `[2nd][−]`/`[2nd][+]`, Anzahl Stufen | erledigt (`[2nd][−]` = heller, Gerät; 8 Stufen, Festlegung der Lehrkraft); **offen**: Startstufe, Verhalten bei Reset | `DEFAULT_CONTRAST`, `reset` in `src/core/state.ts` |
| OQ-13 | Winkelumrechnung (DMS, ° r g) vorhanden? | erledigt (Gerät: keine Winkelumrechnung) | – |
| OQ-14 | Auto-Repeat: welche Tasten, Verzögerung, Takt | teilweise erledigt (Gerät, Sitzung E: nur die Pfeiltasten wiederholen); **offen**: Verzögerung und Takt | `REPEAT_*` in `src/ui/keypad.ts` |
| OQ-15 | Länge des Verlaufs, maximale Eingabelänge | teilweise erledigt (Gerät, Sitzung E: 102 Ziffern in der Eingabezeile, auch beim Einfügen aus dem Verlauf – es wird nur eingefügt, was passt, ohne Meldung; Verlauf durch Speicher begrenzt – 36 Einträge `ans+1`, 24 Einträge `ans+1−1+1−1+1−1+1`; die App bildet das mit einem Speichermodell nach, das beide Messungen trifft); **offen**: genaues Speichermodell, Eingabegrenze bei Funktionen und Vorlagen, wann `Expression is too long` erscheint | `HISTORY_MEMORY`, `HISTORY_ENTRY_COST`, `MAX_INPUT_CELLS` in `src/core/state.ts` |
| OQ-16 | `[2nd]` vor einer Taste ohne Zweitfunktion (T-03) | erledigt (Gerät: `[2nd][7]`, `[2nd][sin]` – nichts, 2ND erlischt; Sitzung E: `[2nd][enter]` rechnet wie `[enter]`); **offen**: `[2nd] ▲/▼` außerhalb eines Bruchs | `resolveAction` in `src/core/state.ts` |
| OQ-17 | Implizite Multiplikation vor Ziffer nach Variable (`x2`) und vor `(−)` (`2⁻3`) | erledigt (Gerät: `x2` = 10, `2⁻3` = ⁻6) | Tests TF-210, TF-213 |
| OQ-18 | Zahlenformat: Wechsel in SCI, FIX mit vielen Stellen, Null, ENG, Verlauf nach Moduswechsel | teilweise erledigt (FLOAT/NORMAL: 10 Ziffern inkl. führender Nullen, dezimal bis 1ᴇ⁻9; SCI/FIX 2: `⁻6.00ᴇ0`, `0.00ᴇ0`, `1.23ᴇ19`; FIX 2 groß: `1.23ᴇ11`; Gerät; Sitzung E: FIX zeigt höchstens 10 Ziffern – FIX 9 12345.678 → 12345.67800; FIX 0/3, SCI, ENG mit vier Beispielen wie in der App; der Verlauf behält nach einem Moduswechsel seine Darstellung); **offen**: 0 in SCI | `src/core/format.ts` |
| OQ-19 | Wie lange bleibt der Einfügemodus aktiv? | erledigt (Gerät: ► und `[2nd] ◄` beenden den Einfügemodus) | `src/core/editor.ts` |
| OQ-20 | `[enter]` bei leerer Eingabezeile | erledigt (Handbuch: wiederholt die letzte Eingabe, EE-Beispiel) | Test TF-152 |
| OQ-21 | Genauigkeit beim Einfügen von Ergebnissen (Verlauf) und Werten (RECALL VAR) | teilweise erledigt (Verlauf: wie angezeigt, Gerät); **offen**: RECALL VAR | `selectMenuItem` in `src/core/state.ts` |
| OQ-22 | Aufbau des Fehlerbildschirms | teilweise erledigt (Zeile 1 „Error“, Zeile 2 Meldung, Gerät; Sitzung E: `◄` und Ziffern bleiben ohne Wirkung); **offen**: lange Meldungen | `errorScreen` in `src/core/screen.ts`, `reduceError` in `src/core/state.ts` |
| OQ-23 | Fehlende schließende Klammern werden ergänzt (C-61) | erledigt (Gerät: `4(2+3` → 20) | Test TF-186 |
| OQ-24 | `sto→` am Zeilenanfang | erledigt (Handbuch-Abbildung „ans→y“) | Test TF-126 |
| OQ-25 | Navigation im Mode-Bildschirm (Umlauf, Cursor beim Zeilenwechsel) | **offen** | `reduceMode` in `src/core/state.ts` |
| OQ-26 | Menüs: Umlauf am Ende, „↑“ bei Einträgen oberhalb | erledigt (Gerätefotos RECALL VAR) | Tests TF-214, TF-215 |
| OQ-27 | Verlaufseinträge länger als eine Zeile | erledigt (Gerätefoto: 15 Zeichen und „▶“) | Test TF-216 |
| OQ-28 | Statuszeile: Positionen von 2ND/FIX, Bedeutung von ▲/▼; Abstand Eingabe–Ergebnis | teilweise erledigt (Reihenfolge und Lage von 2ND, FIX, SCI, DEG, ▲▼ aus Gerätefotos; Ergebnis in derselben Zeile nur mit mindestens zwei Zeichen Abstand; Sitzung E: ▲ solange der Verlauf nach oben weitergeht, ▼ beim Blättern und direkt nach `[enter]`); **offen**: RAD/GRAD, L1–L3 | `STATUS_POSITIONS` in `src/lcd/compose.ts`, `src/core/screen.ts` |
| OQ-29 | Blinkfrequenz des Cursors (C-24) | erledigt (Gerät: etwa zweimal pro Sekunde; Festlegung der Lehrkraft: halbe Frequenz, einmal pro Sekunde) | `CURSOR_BLINK_MS` in `src/ui/app.ts` |
| OQ-30 | Liefert `÷` mit ganzen Zahlen im FORMULAPR-Modus einen Bruch? | erledigt (Gerät: `1÷4` → `0.25`) | Test TF-200 |
| OQ-31 | Leere Eingabezeile nach `[enter]` bei vollem Bildschirm | erledigt (Gerät: unten das letzte Ergebnis) | Test TF-208 |
| OQ-32 | Eingabezeile beim Blättern: Markierungen und Schwelle | teilweise erledigt (Anzeige wechselt bei zu langer Eingabe, Gerät); **offen**: „◀“/„▶“ in der Eingabezeile, Schwelle 15 oder 16 Zeichen | `src/core/editview.ts` |

| OQ-33 | Wann sind Ergebnisse exakt (Bruch, Wurzel, π) und wann dezimal? | erledigt (Gerät: `1÷4` → 0.25, `1÷4+1/2` → 3/4, `2⁻¹` → 1/2, `√2÷2` → √2/2; Sitzung E: `1/4÷2` → 1/8, `6÷4` → 1.5, `1/3+0.5` → 0.833333333; Handbuch: `10⁻²` → 1/100, Dezimalzahl → dezimal). Regel: Bruchvorlage, Potenz, Wurzel machen exakt, Dezimalzahlen dezimal; **offen**: x², ans, Variablen | `src/core/exact.ts`, `src/core/parser.ts` |
| OQ-34 | Grenzen der Bruchdarstellung (größter Zähler/Nenner) | erledigt (Gerät: Nenner ≤ 1000 und Betrag < 1000; Sitzung E: Radikand nach dem Vereinfachen ≤ 1000 – √1001 dezimal, √2000 → 20√5); **offen**: Grenze für π-Vielfache | `MAX_DENOMINATOR`, `MAX_RADICAND` in `src/core/result.ts` |
| OQ-35 | `[◄►≈]` und `[2nd][f◄►d]`: Reihenfolge beim mehrfachen Drücken, Eintrag im Verlauf | erledigt (Gerät: neue Zeile `3/4◂▸ 0.75`, zweites `[◄►≈]` ohne Wirkung, `1÷3` → 1/3, `0.75 ▸f◂▸d` → 3/4); **offen**: `[◄►≈]` bei nicht leerer Eingabezeile | `toggleResult` in `src/core/state.ts`, `src/core/result.ts` |
| OQ-36 | Verschachtelung über 4 Ebenen (C-41) | erledigt (Gerät: fünfte `[n/d]` ohne Wirkung) | Test TF-343 |
| OQ-37 | Navigation in Vorlagen mit ◄ ► ▲ ▼ (C-42) | erledigt (Gerät: ► wechselt vom Zähler in den Nenner; Sitzung E: `[n/d] 1 ▼ 2 ► 3` → 3 hinter dem Bruch, `2 [x□] 3 ► 4` → 32, ◄ aus dem Nenner – auf der 3, hinter der 2 im Zähler, auf der 2; Handbuch: ▲/▼) | `moveRight`, `moveLeft`, `moveVertical` in `src/core/editor.ts` |
| OQ-38 | Was wird bei `[n/d]`, `[x□]`, `[2nd][ⁿ√]` nach einer Eingabe übernommen? | erledigt (Gerät: `2+3 [n/d] 4` → 11/4, `(1+2) [n/d] 4` → 3/4, `77 [2nd][1/□]` → 1/77; Sitzung E: `2+3 [x□] 2` → 11, `[2nd][ⁿ√]` am Zeilenanfang → leerer Wurzelexponent; Handbuch: `6 [2nd][ⁿ√] 64`); **offen**: Variable, ans | `precedingOperand` in `src/core/editor.ts` |
| OQ-39 | `[x²]`, `[x□]`, `[2nd][√]` am Zeilenanfang (ans?) | erledigt (Gerät: `[x²]` → ans², `[x□] 3` → ans³; Sitzung E: `[2nd][√]` am Zeilenanfang → leere Wurzel ohne ans) | `insertPower`, `x2` in `src/core/state.ts` |
| OQ-40 | Darstellung im CLASSIC-Modus (Bruch, Potenz, Wurzel) | teilweise erledigt (Handbuch: dicker Bruchstrich in der Zeile); **offen** im Übrigen | `src/core/result.ts`, Tokens in `src/core/tokens.ts` |
| OQ-41 | `[delete]` in und an Vorlagen | erledigt (Gerät, Sitzung E: im Zähler wird ein Zeichen gelöscht; hinter einer Vorlage leert `[delete]` ihren letzten Platz – 2³ → 2□ mit Cursor im Kästchen, 1/2 → 1/□; in einem leeren Platz löst `[delete]` die Vorlage auf, der übrige Inhalt bleibt – 2□ → 2, 1/□ → 1; vor einer Vorlage am Zeilenanfang ohne Wirkung); **offen**: Vorlage mitten in der Zeile, Cursor nach dem Auflösen | `deleteAtCaret` in `src/core/editor.ts` |
| OQ-42 | Schreibweise von e^, 10^, abs, sum, prod im CLASSIC-Modus | teilweise erledigt (Gerät: `e^(`); **offen**: 10^, abs, sum, prod (C9) | `FUNCTION_TEXT` in `src/core/tokens.ts` |
| OQ-43 | Σ- und Π-Vorlage: Laufvariable fest x?, nicht ganzzahlige Grenzen, sehr viele Summanden | teilweise erledigt (Gerät: Laufvariable fest x; Dezimalgrenze → Einerschritte, Σ x von 1.5 bis 3 = 4); **offen**: Höchstzahl der Summanden | `SERIES_VARIABLE` in `src/core/parser.ts`, `series` in `src/core/evaluate.ts` |
| OQ-44 | Definitionsbereiche: cosh⁻¹, tanh⁻¹, logBASE mit Basis 1, nCr mit r > n, mod mit negativen Zahlen und 0, round-Stellen | teilweise erledigt (Gerät: cosh⁻¹(0.5) → Domain, log₁(5) → Division by 0, 3 nCr 5 → 0, mod nur ganze Zahlen ≥ 0 mit Divisor ≥ 1, round(1.5,10) → Domain); **offen**: tanh⁻¹(1), Basis ≤ 0, negative round-Stellen | `src/core/functions.ts` |
| OQ-45 | Komplexe Zahlen: Meldung bei Funktionen mit komplexem Argument, Schreibweise (`i` statt `1i`), Potenzen | teilweise erledigt (Gerät: sin(i) → Invalid data type, `1+i`); **offen**: Potenz mit Dezimalexponent, √ im Modus a+bi (C7 b, e) | `src/core/complex.ts`, `imaginaryRow` in `src/core/result.ts` |
| OQ-46 | Zufallszahlen: Startwert nach Reset, Startwert 0, `randint(` mit A > B | teilweise erledigt (Generator passt zur Handbuch-Abbildung; Gerät: nach dem Reset jedes Mal eine andere Zahl – die Oberfläche setzt einen zufälligen Startwert); **offen**: Startwert 0, `randint(` mit A > B (C4 b–d) | `RANDOM_*` in `src/core/functions.ts`, `withRandomSeed` in `src/core/state.ts`, `src/ui/app.ts` |
| OQ-47 | Konstanten-Menü: Texte der Einträge 4–20 in NAMES und UNITS, Nummerierung ab 10 | erledigt (Einträge 1–3 laut Handbuch-Abbildung; 4–20 Festlegung der Lehrkraft vom 30.11.2026: eigene Texte im selben Stil statt Fotos) | `PHYSICAL_CONSTANTS` in `src/core/constants.ts` |
| OQ-48 | Menüs mit Registern: Titel des Complex-Menüs, Umlauf mit ◄ ►, Cursor nach Registerwechsel | teilweise erledigt (Gerät: Titel `COMPLEX`); **offen**: Umlauf mit ◄ ►, Cursor nach Registerwechsel (C8 b, c) | `src/core/menus.ts`, `reduceTabbedMenu` in `src/core/state.ts` |
| OQ-50 | Verteilungen: Stellenzahl von `VALUE=`, Standardwerte von TRIALS und P(SUCCESS), Bedienung der Ergebnisseite (STORE, SOLVE AGAIN, QUIT) | teilweise erledigt (Gerät: `VALUE=0.6826894808738` – 13 Stellen, Normalcdf mit der Näherung A&S 26.2.17); **offen**: Standardwerte TRIALS/P, Bedienung der Ergebnisseite | `src/core/distributions.ts`, `reduceFormResult` in `src/core/tools.ts`, `formResultScreen` in `src/core/toolscreens.ts` |
| OQ-51 | 1-VAR/2-VAR STATS: nur n, Σx, Σx² (Σy, Σy², Σxy) wie im Handbuch, oder weitere Kennzahlen (x̄, Sx, σx, Quartile)? | erledigt (Gerät: nur n, Σx, Σx²) | `src/core/stats.ts` |
| OQ-52 | Listen L1–L3 in Rechnungen am Hauptbildschirm (Meldung) | **offen** (D4) | `evaluate` in `src/core/evaluate.ts` |
| OQ-53 | Masken: Feldtexte von 2-VAR STATS, Normalcdf (μ, σ), Poisson, Sort; Bedienung mit ▲ ▼ und [enter] | erledigt (Gerät: 2-VAR `xDATA`/`yDATA`/`FREQ`; Normalcdf `μ=0`, `σ=1`, `LOWERbnd`, `UPPERbnd`; Poisson `μ=1`, `x=0`; Sort `SORT LIST`, `→LIST`, `SORT`; Eingabe ersetzt den Wert; [enter] Feld für Feld bis CALC) | `src/core/forms.ts`, `reduceForm` in `src/core/tools.ts` |
| OQ-54 | Dateneditor und Tabelle: Zellformat (ᴇ oder E, ⁻ oder −), [◄►≈] auf einer Zelle, [enter] auf einer markierten Zelle, Kennzeichen von Formellisten, untere Zeile der Tabelle in den Spalten f(x), g(x) | teilweise erledigt (Gerät: `⁻1`, `1.230ᴇ⁻5`; [◄►≈] 1/4 ↔ 0.25; [enter] bearbeitet den Wert; `f(x)=0`); **offen**: Kennzeichen von Formellisten, Schrift | `src/core/tools.ts`, `src/core/toolscreens.ts` |
| OQ-55 | Exakte Summen aus Bruch und Wurzel bzw. zwei Wurzeln | erledigt (Gerät: `1/2+√3` → `(1+2√3)/2`; Sitzung E: zwei verschiedene Wurzeln bleiben exakt – √2+√3 → √3+√2, √2+3√3 → 3√3+√2, 3√2+√3 → √3+3√2, √2−√3 → ⁻√3+√2, 3+√2 und √2+3 → 3+√2; drei Glieder werden dezimal – 1+√2+√3, √2+√3+√5. Umgesetzt als (a√q+b√r)/d: rationaler Teil zuerst, dann die größere Wurzel); **offen**: Grenzen der Darstellung, CLASSIC-Schreibweise | `linearCombination`, `add`, `multiply` in `src/core/exact.ts`, `surdRow` in `src/core/result.ts` |
| OQ-49 | Gespeicherte Operation: Meldung ohne Operation, Taste nach „Operation set!“, leere Operation, `[2nd][quit]` im Editor, op ohne Verlauf | teilweise erledigt (Gerät: `Error` / `[2nd][set op]:` / `Operation` / `is not defined.`; die Taste nach „Operation set!“ wirkt; `[2nd][quit]` speichert nicht); **offen**: leere Operation speichern, op ohne Verlauf (C10 c, e) | `applyOperation`, `reduceSetOp` in `src/core/state.ts`, `MESSAGE_LINES` in `src/core/screen.ts` |

**fett** = bereits vorläufig implementiert und im Code markiert.

## Wann klären?

Gebündelt in je einer Sitzung am Gerät, **während** der Phase, die die Antworten braucht. Die Entwicklung wartet nicht: Sie setzt vorläufig um (`UNVERIFIED`), die Sitzung bestätigt oder korrigiert, danach gilt die Phase als abgeschlossen (SPEC 10).

| Sitzung | Zeitpunkt | Fragen und Serien (SPEC 9.3) |
|---|---|---|
| A | Phase 1 (Rechnen) | am 30.11.2026 größtenteils geklärt; Rest: Prüfliste A1–A16 |
| B | Phase 2 (FORMULAPR) | Prüfliste B1–B12 |
| C | Phase 3 (Funktionen) | am 30.11.2026 größtenteils geklärt; Rest: Prüfliste C1–C10 |
| D | Phase 4 (Werkzeuge) | am 01.12.2026 größtenteils geklärt; Rest: Prüfliste D4 d |
| E | Phase 5 (Vorführung) | Prüfliste E1 |


## Prüfliste: was am Gerät noch zu klären ist

Bereits geklärte Punkte stehen mit Datum in `docs/abgleich.md`. Hier steht nur noch, was offen ist – jeweils mit genauer Tastenfolge, was zu beobachten ist und was die App derzeit annimmt.

**Vorbereitung vor jedem Punkt:** `[2nd][quit]`, `[clear]`, `[clear]`. Modus: Standard (DEGREE, NORMAL, FLOAT, REAL, FORMULAPR), außer es ist anders angegeben. Am einfachsten jeden genannten Bildschirm fotografieren; Dateiname mit der Nummer (z. B. `B04.jpg`).

### Sitzung A – Rest (Phase 1)

**A1 · OQ-08 · Anzeige nach dem Zurücksetzen**
- Tasten: `[2nd][off/reset]`, dann `[on]`.
- Beobachten: Foto der Anzeige. Danach `5` drücken: Verschwindet die Meldung? Steht dann `5` in der Eingabezeile oder ist sie leer?
- App derzeit: „MEMORY CLEARED“ (darunter „WTR-Trainer“); die nächste Taste schließt die Meldung ohne weitere Wirkung.

**A2 · OQ-28 · Indikator 2ND**
- Tasten: `[2nd]`.
- Beobachten: Foto der Statuszeile mit leuchtendem 2ND.
- App derzeit: 2ND ganz links (Lage aus den ausgeschalteten Segmenten auf den bisherigen Fotos).

**A3 · OQ-16 · `[2nd]` vor weiteren Tasten ohne Zweitfunktion** – *Stand 01.12.2026: a) nichts b) `[2nd][enter]` rechnet (umgesetzt); c, d offen*
- Tasten: a) `[2nd][sin]` b) `1 [2nd][enter]` c) `1 + 1 [enter]`, dann `[2nd] ▲` d) danach `[2nd] ▼`.
- Beobachten: a) Erscheint `sin(`? b) Wird gerechnet? c/d) Wird im Verlauf geblättert? Bleibt 2ND jeweils an?
- App derzeit: a) nichts, 2ND erlischt (wie bei `[2nd][7]`) b) rechnet wie `[enter]`; c/d) wie ▲ bzw. ▼.

**A4 · OQ-25 · Bewegen im Mode-Menü**
- Tasten: `[mode]`, `► ►` (Cursor auf GRADIAN), dann `▼`.
- Beobachten: Wo steht der Cursor nach `▼` – auf NORMAL (gewählte Option), auf ENG (gleiche Spalte) oder auf SCI (gleiche Position)? Dann `◄` mehrmals bis zum Zeilenanfang und noch einmal `◄`: springt der Cursor ans Zeilenende oder in die Zeile darüber? Ebenso `►` am Zeilenende.
- App derzeit: Cursor springt auf die gewählte Option der neuen Zeile; kein Umlauf.

**A5 · OQ-18 · FIX bei normaler Notation** – *Stand 01.12.2026: teilweise geklärt (1.23ᴇ11 bestätigt; FIX 9: `12345.67800` – höchstens 10 Ziffern; `0` in FIX 2 offen)*
- Tasten: Mode FIX 2 wählen, `[clear]`, dann `1 ÷ 3 [enter]`, `123456789 × 1000 [enter]`, `0 [enter]`. Danach FIX 9: `12345.678 [enter]`.
- Beobachten: genaue Anzeige jedes Ergebnisses (Foto).
- App derzeit: `0.33`, `123456789000.00` → als `1.23ᴇ11`, `0.00`; FIX 9: `12345.678000000` (ohne Begrenzung auf 10 Ziffern).

**A6 · OQ-18 · SCI und ENG ohne FIX** – *Stand 01.12.2026: teilweise geklärt (1÷3 in SCI und ENG wie App, Sitzung E); `0` in SCI und `123456` in ENG offen*
- Tasten: Mode SCI (FLOAT): `1 ÷ 3 [enter]`, `0 [enter]`. Mode ENG (FLOAT): `1 ÷ 3 [enter]`, `123456 [enter]`.
- Beobachten: genaue Anzeige (Anzahl Ziffern der Mantisse).
- App derzeit: SCI `3.333333333ᴇ⁻1`, `0ᴇ0`; ENG `333.3333333ᴇ⁻3`, `123.456ᴇ3`.

**A7 · OQ-18 · Verlauf nach Moduswechsel** – *Stand 01.12.2026: geklärt – bleibt `0.333333333` (wie App)*
- Tasten: `1 ÷ 3 [enter]` (FLOAT), dann Mode FIX 2, `[clear]` (Modusbildschirm verlassen).
- Beobachten: Steht im Verlauf weiterhin `0.333333333` oder jetzt `0.33`?
- App derzeit: Verlaufszeilen behalten ihre Darstellung.

**A8 · OQ-03 · Überlauf und Unterlauf** – *Stand 30.11.2026: geklärt (Overflow / 0)*
- Tasten: a) `9 [EE] 99 × 10 [enter]` b) `1 [EE] [(−)] 99 ÷ 10 [enter]`.
- Beobachten: Fehlermeldung oder Ergebnis (genau).
- App derzeit: a) `Overflow` b) `0`.

**A9 · OQ-03 · Rundung der 13. Stelle** – *Stand 30.11.2026: geklärt: 0 – intern 16 Stellen, Auslöschung → 0 (siehe abgleich.md)*
- Tasten: `2 ÷ 3 − 0.666666666666 [enter]` (zwölf Sechsen).
- Beobachten: `7ᴇ⁻13` (gerundet) oder `6ᴇ⁻13` (abgeschnitten)?
- App derzeit: wie am Gerät – `0` (16 Stellen intern, Auslöschung → 0).

**A10 · OQ-09, OQ-22 · Fehlerbildschirm** – *Stand 01.12.2026: geklärt: a/b) nichts c) Cursor am Zeilenende (umgesetzt; Syntaxfehler: Cursor auf der Fehlerstelle)*
- Tasten: `12 + 1 ÷ 0 [enter]`, dann a) `◄` b) `5` c) `[clear]`.
- Beobachten: a/b) Passiert etwas? c) Foto: Wo steht der Cursor (auf `÷`, auf der `0`, am Ende)?
- App derzeit: a/b) nichts; c) Cursor am Zeilenende.

**A11 · OQ-09 · `[clear]` bei leerer Zeile** – *Stand 01.12.2026: geklärt: Bildschirm leer (wie App); `▲` nicht geprüft*
- Tasten: `1 + 1 [enter]`, `[clear]`, `[clear]`, dann `▲`.
- Beobachten: Ist der Bildschirm nach dem zweiten `[clear]` leer? Erscheint `1+1  2` mit `▲` wieder?
- App derzeit: leer; mit ▲ wieder sichtbar.

**A12 · OQ-28 · Pfeile in der Statuszeile** – *Stand 01.12.2026: geklärt – a) keine b) ▲▼ (korrigiert) c) ▲▼ d) ▼ e) ▲▼ f) ▲*
- Tasten: a) nach dem Zurücksetzen (A1) b) `1 + 1 [enter]` c) `▲` d) `▲` e) `▼` f) `▼`.
- Beobachten: Foto der Statuszeile nach jedem Schritt (▲, ▼ oder beide?).
- App derzeit: a) keine b) ▲▼ c) ▲▼ d) ▼ e) ▲▼ f) ▲.

**A13 · OQ-15 · Maximale Eingabelänge** – *Stand 01.12.2026: geklärt: 102 Ziffern (umgesetzt)*
- Tasten: `1` so lange drücken, bis keine weitere Ziffer mehr erscheint (mitzählen).
- Beobachten: Anzahl der Ziffern; Foto des Cursors am Ende.
- App derzeit: 102 Zeichen, danach Schachbrett-Cursor.

**A14 · OQ-21 · Wert aus RECALL VAR einfügen**
- Tasten: `2 ÷ 3 [sto→] [x yzt abcd] [enter]`, dann `[2nd][recall] [enter]`.
- Beobachten: Was steht in der Eingabezeile: `0.666666667`, `0.6666666666667` oder `x`?
- App derzeit: `0.666666667`.

**A15 · OQ-32 · Lange Eingabezeile**
- Tasten: a) 15 Ziffern `123456789012345` b) eine 16. Ziffer `6` c) `[2nd] ◄`.
- Beobachten: Foto nach jedem Schritt: Ab wann wechselt die Anzeige? Welche Markierung erscheint links bzw. rechts?
- App derzeit: a) alle 15 Ziffern sichtbar b) `◀` links, dahinter die letzten 14 Ziffern c) die ersten 15 Ziffern, `▶` rechts.

**A16 · OQ-19 · Einfügemodus und Sprung an den Anfang** – *Stand 30.11.2026: geklärt (923)*
- Tasten: `123 [2nd][insert] [2nd] ◄ 9`.
- Beobachten: `9123` (Einfügen bleibt) oder `923` (überschrieben)?
- App derzeit: `923`.

### Sitzung B – Phase 2 (FORMULAPR)

**B1 · OQ-33 · Exakt oder dezimal?** – *Stand 01.12.2026: geklärt – a) 3/4 b) 1/8 c) 1/2 d) 1.5 e) 0.833333333 f) 2√2 g) √2/2 (wie App)*
- Tasten (je mit `[enter]`): a) `1 ÷ 4 + 1 [n/d] 2` b) `1 [n/d] 4 ÷ 2` c) `2 [x□] [(−)] 1` d) `6 ÷ 4` e) `1 [n/d] 3 + 0.5` f) `[2nd][√] 8` g) `[2nd][√] 2 ÷ 2`.
- Beobachten: Ergebnis als Bruch/Wurzel oder als Dezimalzahl (Foto).
- Bekannt: `1÷4` → 0.25 (Gerät); `10⁻²` → 1/100, `√49` → 7, `2*π` → 2π (Handbuch); Dezimalzahl in der Eingabe → dezimal (Handbuch).
- App derzeit: a) `3/4` b) `1/8` c) `1/2` d) `1.5` e) `0.833333333` f) `2√2` g) `√2/2` – Regel: Bruchvorlage, Potenz oder Wurzel machen das Ergebnis exakt; reine Ganzzahl-Division und Dezimalzahlen bleiben dezimal.

**B2 · OQ-34 · Grenzen der Bruchdarstellung** – *Stand 30.11.2026: geklärt: Nenner ≤ 1000 und Betrag < 1000*
- Tasten (je mit `[enter]`): `1 [n/d] 999`, `1 [n/d] 1000`, `1 [n/d] 9999`, `1 [n/d] 10000`, `1234 [n/d] 5678`, `[n/d]`-Ergebnis mit großem Zähler: `99999 [n/d] 7`.
- Beobachten: Bruch oder Dezimalzahl?
- App derzeit: wie am Gerät – Nenner ≤ 1000 und Betrag < 1000.

**B3 · OQ-07 · Exakte Formen (Serie 1)** – *Stand 01.12.2026: geklärt (Sitzung E; `√2 + √3` → `√3+√2`, umgesetzt)*
- Tasten (je mit `[enter]`, danach `[◄►≈]`): `[2nd][√] 8`, `[2nd][√] 12 ► ÷ 3`, `1 [n/d] [2nd][√] 2`, `[2nd][√] 2 ► × [2nd][√] 3`, `[2nd][√] 1 [n/d] 4`, `3 [2nd][ⁿ√] 27`, `3 [2nd][ⁿ√] [(−)] 8`, `[2nd][√] 2 ► + [2nd][√] 3`.
- Beobachten: Anzeige vor und nach `[◄►≈]` (Foto). Die π-Fälle folgen in Phase 3.
- App derzeit: `2√2`; `2√3/3`; `√2/2`; `√6`; `1/2`; `3`; `⁻2`; `√3+√2`.

**B4 · OQ-35 · Umschalten mit `[◄►≈]` und `[2nd][f◄►d]`** – *Stand 30.11.2026: geklärt: a) neue Zeile, zweites ◄►≈ ohne Wirkung b) 3/4 c) 1/3*
- Tasten: a) `3 [n/d] 4 [enter]`, dann `[◄►≈]`, noch einmal `[◄►≈]`, noch einmal `[◄►≈]` b) `0.75 [enter]`, dann `[2nd][f◄►d]` c) `1 ÷ 3 [enter]`, dann `[◄►≈]`.
- Beobachten: Was erscheint jeweils im Verlauf (neue Zeile? Text links? Ergebnis rechts?). Foto nach jedem Druck.
- Bekannt (Handbuch): `2π◂▸  6.283185307`, `ans▸f◂▸d  2.5ᴇ⁻1`.
- App derzeit: wie am Gerät – a) neue Zeile `3/4◂▸  0.75`, weiteres `[◄►≈]` ohne Wirkung b) `ans▸f◂▸d  3/4` c) `0.333333333◂▸  1/3`.

**B5 · OQ-38 · Was wird in den Zähler/die Basis übernommen?** – *Stand 01.12.2026: geklärt – a) 11/4 b) 3/4 c) 11 d) 1/77 e) leerer Wurzelexponent (wie App)*
- Tasten: a) `2 + 3 [n/d] 4 [enter]` b) `( 1 + 2 ) [n/d] 4 [enter]` c) `2 + 3 [x□] 2 [enter]` d) `77 [2nd][1/□] [enter]` e) `[2nd][ⁿ√]` am Zeilenanfang.
- Beobachten: Foto der Eingabe vor `[enter]` und das Ergebnis. a) 11/4 oder 5/4? b) 3/4? c) 11 oder 25? d) 1/77 oder 77·(1/□)?
- App derzeit: a) `11/4` b) `3/4` c) `11` d) `1/77` e) leerer Wurzelexponent, Cursor darin.

**B6 · OQ-37 · Bewegen in Vorlagen** – *Stand 01.12.2026: geklärt – a) 1/2 b) 3/2 c) auf der 3, hinter der 2, auf der 2 d) 32 (wie App)*
- Tasten: a) `[n/d] 1 ► 2` b) `[n/d] 1 ▼ 2 ► 3` c) `[n/d] 1 ▼ 2`, dann `◄` mehrmals d) `2 [x□] 3 ► 4`.
- Beobachten: Foto nach dem letzten Tastendruck: Wo landen die Ziffern? a) 2 im Nenner oder hinter dem Bruch? c) Weg des Cursors.
- App derzeit: a) 2 im Nenner (► wechselt vom Zähler in den Nenner) b) 3 hinter dem Bruch (1/2·3) c) ◄ geht vom Nenneranfang ans Ende des Zählers, dann nach links d) `2³·4` (Handbuch: ► verlässt den Exponenten).

**B7 · OQ-36 · Verschachtelung** – *Stand 30.11.2026: geklärt: ohne Wirkung*
- Tasten: `[n/d]` fünfmal hintereinander.
- Beobachten: Was passiert beim fünften Mal (nichts, Fehlermeldung, neue Ebene)? Foto.
- App derzeit: Die fünfte `[n/d]` wird ignoriert.

**B8 · OQ-39 · Vorlagen am Zeilenanfang** – *Stand 01.12.2026: geklärt – a) ans² = 25 b) ans³ c) leere Wurzel ohne ans (wie App)*
- Tasten: `5 [enter]`, dann je in einer neuen Zeile: a) `[x²] [enter]` b) `[x□] 3 [enter]` c) `[2nd][√]` (Foto der Eingabe).
- Beobachten: Erscheint `ans²`, `ans³`? Ergebnis?
- App derzeit: a) `ans²` → 25 b) `ans^3` → 125 c) leere Wurzel ohne ans.

**B9 · OQ-06 · Kehrwert-Vorlage**
- Tasten: a) `[2nd][1/□]` (Foto) b) dann `▲`: Kommt der Cursor auf die 1? `5`: lässt sich die 1 überschreiben? c) im CLASSIC-Modus `[2nd][1/□] 4 [enter]` (Foto).
- App derzeit: a) `1/□`, Cursor im Nenner b) `▲` setzt den Cursor in den Zähler, die 1 lässt sich ändern c) CLASSIC: `ans⁻¹` – Kehrwert-Zeichen hinter dem Argument; leerer Nenner + `[enter]` → `1/ans`.

**B10 · OQ-40 · CLASSIC-Darstellung**
- Tasten: Mode CLASSIC, `[clear]`, dann `3 [n/d] 4 + 2 [x□] 3 + [2nd][√] 4 + 5 [x²] [enter]`.
- Beobachten: Foto der Eingabe und des Ergebnisses.
- App derzeit: Eingabe `3⁄4+2^3+√(4+5²`, Ergebnis `14.13516481`.

**B11 · OQ-41 · `[delete]` an Vorlagen** – *Stand 01.12.2026: geklärt: a) `2/3` b) `2□`, Cursor im Kästchen, zweites `[delete]` → `2` (umgesetzt)*
- Tasten: a) `[n/d] 12 ▼ 3`, dann `▲`, `◄ ◄` (Cursor an den Anfang des Zählers), `[delete]` b) `2 [x□] 3`, Cursor hinter den Exponenten (`►`), dann `[delete]`.
- Beobachten: Foto nach `[delete]`: Was wird gelöscht – ein Zeichen, die ganze Vorlage?
- App derzeit: a) `2/3` (die 1 wird gelöscht) b) `2□`, Cursor im leeren Exponenten; zweites `[delete]` → `2`.

**B12 · OQ-02 · Platzbedarf**
- Tasten: wie unter „OQ-02“ unten (6 Fotos).

### Sitzung C – Phase 3 (Funktionen)

**C1 · OQ-04 · Mehrfachbelegung: Umlauf und ►** – *Stand 01.12.2026: geklärt – a) `ln(` b) `e^□` c) `π` d) `ans!` e) `sin(` f) `sin(sin(` (wie App)*
- Tasten (je Zeile neu, `[clear]` dazwischen): a) `[ln log]` 4× b) `[e□ 10□]` 3× c) `[π e i]` 4× d) `[! nCr]` 3× e) `[sin]` 5× f) `[sin] ► [sin]`.
- Beobachten: Anzeige nach jedem Druck (Foto nach dem letzten). Beginnt der Zyklus nach dem letzten Eintrag von vorn? Beendet `►` den Zyklus, ohne den Cursor zu bewegen?
- Bekannt (Handbuch): Reihenfolgen sin → sin⁻¹ → sinh → sinh⁻¹, ln → log → logBASE, e□ → 10□, ! → nCr, π → e → i.
- App derzeit: a) `ln(` b) `e^□` c) `π` d) `ans!` (am Zeilenanfang steht ans davor) e) `sin(` (Umlauf) f) `sin(sin(` (► beendet nur den Zyklus).

**C2 · OQ-07 · Exakte Trigonometrie-Werte** – *Stand 01.12.2026: geklärt: a) √2/2 b) ⁻√3/2 c) √3/3 d) (√6−√2)/4 (umgesetzt) e) 30 f) π/6 g) √2/2*
- Tasten (je mit `[enter]`, danach `[◄►≈]`): a) `[sin] 45 )` b) `[cos] 150 )` c) `[tan] 30 )` d) `[sin] 15 )` e) `[sin][sin] 0.5 )` f) im Modus RADIAN `[sin][sin] 1 [n/d] 2 ) [enter]` g) im Modus GRADIAN `[sin] 50 )`.
- Beobachten: Ergebnis exakt (Wurzel, Bruch, π) oder dezimal?
- Bekannt (Handbuch): sin(30) → 1/2, tan(45) → 1, 5cos(60) → 5/2, tan⁻¹(1) → 45 bzw. π/4, 5cos(π/4) → 5√2/2.
- App derzeit: a) `√2/2` b) `⁻√3/2` c) `√3/3` d) `(√6−√2)/4` e) `30` f) `π/6` g) `√2/2`.

**C3 · OQ-47 · Konstanten-Menü** – *Stand 30.11.2026: Werte aus der Tabelle der Lehrkraft übernommen (CODATA 2018); Menütexte 4–20 nach Festlegung der Lehrkraft selbst gewählt (keine Fotos); Kontrolle: `[2nd][constants] 3 [enter]` muss `6.62607015ᴇ⁻34` zeigen (nicht `6.62607004ᴇ⁻34` wie nach dem deutschen Handbuch)*
- Tasten: `[2nd][constants]`, dann `▼` bis zum letzten Eintrag; danach `►` (UNITS) und wieder `▼` bis zum Ende.
- Beobachten: Fotos aller Seiten; Nummerierung ab dem 10. Eintrag; wo steht der Cursor nach `►`?
- Bekannt (Handbuch-Abbildung): `1:c Speed Light`, `2:g GravityAccel`, `3↓h Planck Const`, UNITS `1:c m/s`, `2:g m/s²`, `3↓h J s`.
- App derzeit: übrige Texte vorläufig (z. B. `4:Nₐ Avogadro`, `20:Cc Coulomb`), Nummern 10–20 zweistellig, Cursor nach `►` auf Eintrag 1.

**C4 · OQ-46 · Zufallszahlen** – *Stand 30.11.2026: a) jedes Mal eine andere Zahl (Gerät, umgesetzt); b–d offen*
- Tasten: a) nach `[2nd][off/reset]` und Einschalten: `[2nd][random] 1 [enter]` (Wert notieren) b) `0 [sto→] [2nd][random] 1 [enter]`, dann `[2nd][random] 1 [enter]` c) `[2nd][random] 2 5 [2nd][,] 3 ) [enter]` d) `1.5 [sto→] [2nd][random] 1 [enter]`.
- Beobachten: Werte bzw. Fehlermeldungen.
- Bekannt (Handbuch-Abbildung): `5→rand`, dann `rand` → `0.000093165`, dann `randint(3,5)` → `5`. Die App rechnet mit demselben Verfahren und erhält genau diese Werte.
- App derzeit: a) jedes Mal eine andere Zahl b) `0.230024033` (Startwert 0 wirkt wie 12345) c) Zahl zwischen 3 und 5 d) `Domain`.

**C5 · OQ-43 · Summe und Produkt** – *Stand 30.11.2026: c) 4 – Einerschritte ab 1.5 (Gerät, umgesetzt) d) fest x (Gerät); a, b offen*
- Tasten: a) `[math] 1` (Foto der leeren Vorlage) b) `[math] 1 1 ► 3 ► [x yzt abcd] [x²] [enter]` c) dasselbe mit `1.5` als unterer Grenze d) `[math] 1`, Cursor auf das `x` unter Σ bewegen: lässt sich die Variable ändern?
- App derzeit: a) Σ mit `x=□` unten, `□` oben, `(□)` b) `14` c) `8.5` (x = 1.5 und 2.5; am Gerät mit `x` statt `x²` bestätigt: 4) d) Laufvariable fest `x`.

**C6 · OQ-44 · Definitionsbereiche** – *Stand 30.11.2026: a) Domain c) Division by 0 d) 0 e) Domain f) Domain g) Domain (Gerät, umgesetzt); außerdem mod(7.5,2) und mod(7,⁻3) → Domain; b offen*
- Tasten (je mit `[enter]`): a) `[cos][cos][cos][cos] 0.5 )` b) `[tan][tan][tan][tan] 1 )` c) `[ln log]×3 1 ► 5` (logBASE mit Basis 1) d) `3 [! nCr][! nCr] 5` e) `[math] ► 6 [(−)] 7 [2nd][,] 3 )` f) `[math] ► 6 5 [2nd][,] 0 )` g) `[math] ► 2 1.5 [2nd][,] 10 )`.
- App derzeit: a) `Domain` b) `Domain` c) `Division by 0` d) `0` e) `Domain` f) `Domain` g) `Domain`.

**C7 · OQ-45 · Komplexe Zahlen** – *Stand 30.11.2026: a) Invalid data type c) 1+i (Gerät); b, d, e offen*
- Tasten: a) `[sin] [π e i]×3 ) [enter]` b) `[π e i]×3 [x□] 0.5 [enter]` c) `1 + [π e i]×3 [enter]` d) `[π e i]×3 [enter]` e) Mode `a+bi`: `[2nd][√] [(−)] 8 [enter]`.
- Beobachten: Fehlermeldung bzw. Schreibweise (Foto).
- App derzeit: a) `Invalid data type` b) `Invalid data type` c) `1+i` d) `i` e) `2√2i`.

**C8 · OQ-48 · Menüs mit Registern** – *Stand 30.11.2026: a) COMPLEX (Gerät); b, c offen*
- Tasten: a) `[2nd][complex]` (Foto der Titelzeile) b) `[math]`, dann `◄` c) `[math] ▼ ▼ ►`.
- App derzeit: a) Titel `COMPLEX` b) Umlauf zu NUM c) NUM mit Cursor auf Eintrag 1.

**C9 · OQ-42 · CLASSIC-Schreibweise** – *Stand 30.11.2026: `e^(` (Gerät); übrige offen*
- Tasten: Mode CLASSIC, dann je eine Zeile: `[e□ 10□]`, `[e□ 10□]×2`, `[math] ► 1`, `[math] 1`, `[ln log]×3` (Foto der Eingabezeile).
- App derzeit: `e^(`, `10^(`, `abs(`, `sum(`, `logBASE(`.

**C10 · OQ-49 · Gespeicherte Operation** – *Stand 30.11.2026: a) mit `Error` darüber, dann `[2nd][set op]:` / `Operation` / `is not defined.` b) die 5 steht in der Eingabe d) nicht gespeichert (Gerät, umgesetzt); c, e offen*
- Tasten: a) nach `[2nd][off/reset]`: `[2nd][op]` (Foto der Meldung) b) `[2nd][set op] + 1 [enter]`, dann `5` (Foto: erscheint die 5?) c) `[2nd][set op] [clear] [enter]`, dann `[2nd][op]` d) `[2nd][set op] × 3 [2nd][quit]`, dann `[2nd][set op]` (ist `×3` gespeichert?) e) nach Reset: `[2nd][set op] + 1 [enter] [clear] [2nd][op]`.
- App derzeit: a) `Error` / `[2nd][set op]:` / `Operation` / `is not defined.` b) Meldung verschwindet, die 5 steht in der Eingabe c) Operation gelöscht, Meldung wie a) d) nicht gespeichert e) `0+1  n=1 1`.

**C11 · OQ-13 · Winkelumrechnung** – *Stand 30.11.2026: geklärt – keine Winkelumrechnung (Gerät)*
- Tasten: alle Menüs (`[math]`, `[2nd][…]`) nach °, ′, ″, r, g, ►DMS durchsehen.
- App derzeit: keine Winkelumrechnung.

**C12 · OQ-28 · Abstand zwischen Eingabe und Ergebnis** – *Stand 30.11.2026: geklärt – b) dieselbe Zeile, c) nächste Zeile (Gerät)*
- Tasten: a) `12345 + 1 [enter]` (zusammen 13 Zeichen) b) `123456 + 1 [enter]` (zusammen 14 Zeichen) c) `1234567 + 1 [enter]` (zusammen 15 Zeichen).
- Beobachten: Steht das Ergebnis in derselben Zeile?
- App derzeit: a) und b) dieselbe Zeile, c) nächste Zeile (mindestens zwei Zeichen Abstand).

### Sitzung D – Phase 4 (Werkzeuge)

**D1 · OQ-05 · invNormal** – *Stand 01.12.2026: geklärt – fünf Einträge, kein invNormal (Gerät)*
- Tasten: `[2nd][stat]`, `►` zu DISTR, mit `▼` bis zum letzten Eintrag.
- App derzeit: fünf Einträge Normalcdf, Binomialpdf, Binomialcdf, Poissonpdf, Poissoncdf (wie im Handbuch), kein invNormal.

**D2 · OQ-51 · Statistik-Ergebnisse** – *Stand 01.12.2026: geklärt – nur n, Σx, Σx² (Gerät)*
- Tasten: `[data]`, Werte `45 ▼ 55 ▼ 55 ▼ 55 [enter]`, `[2nd][quit]`, `[2nd][stat] 2 ▼ ▼ [enter]`, dann `▼` mehrmals.
- Beobachten: Gibt es nach `3:Σx²=11100` weitere Einträge (x̄, Sx, σx, minX, Q1, Med, Q3, maxX)? Foto jeder Seite.
- Bekannt (Handbuch): `1-Var:L1,1`, `1:n=4`, `2:Σx=210`, `3:Σx²=11100`; Mittelwert im Beispiel als Σx/n.
- App derzeit: nur n, Σx, Σx² (2-VAR zusätzlich Σy, Σy², Σxy).

**D3 · OQ-53 · Masken** – *Stand 01.12.2026: geklärt (Gerät, umgesetzt: Normalcdf beginnt mit μ, σ; Poisson x=0; Sortieren mit Ziel-Liste)*
- Tasten (je Foto): a) `[2nd][stat] 3` (2-VAR STATS) b) `[2nd][stat] ► 1` (Normalcdf) c) `[2nd][stat] ► 4` (Poissonpdf), dann `[enter]` d) `[data] ◄ 1` (Sort Sm-Lg...).
- App derzeit: a) `xDATA: L1 L2 L3`, `yDATA: L1 L2 L3`, `FREQ: ONE L1 L2 L3` b) `LOWERbnd=⁻1ᴇ99`, `UPPERbnd=1ᴇ99`, `μ=0`, `σ=1` c) `x: SINGLE LIST`, `μ=1`, `x=` d) `SORT LIST: L1 L2 L3` mit CALC.

**D4 · OQ-54 · Dateneditor** – *Stand 01.12.2026: a) b) c) geklärt (Gerät, umgesetzt); d) offen*
- Tasten: a) `[data]`, `[(−)] 1 [enter]`, `0.0000123 [enter]` (Foto der Spalte) b) Zelle mit `1/4` markieren, `[◄►≈]` c) Zelle markieren und `[enter]`: Wird der Wert bearbeitet oder geht der Cursor weiter? d) Gibt es am Hauptbildschirm einen Weg, L1 in eine Rechnung einzufügen (z. B. `[data]` während der Eingabe)?
- App derzeit: a) `⁻1`, `1.230ᴇ⁻5` b) keine Wirkung c) Bearbeiten des Werts d) nein – `[data]` öffnet den Dateneditor.

**D5 · OQ-50 · Ergebnisseite** – *Stand 01.12.2026: geklärt – `VALUE=0.6826894808738` (Gerät, umgesetzt)*
- Tasten: `[2nd][stat] ► 1`, `[(−)] 1 ▼ 1 ▼ ▼ ▼ [enter]` (Normalcdf von −1 bis 1); Foto.
- App derzeit: `VALUE=0.6826894921371`, darunter `STORE: No x y z t a b c d`, `SOLVE AGAIN  QUIT`.

**D6 · OQ-54 · Tabelle** – *Stand 01.12.2026: geklärt – `f(x)=0`, Tabelle nach dem sechsten [enter] (Gerät)*
- Tasten: `[table] 1 [clear] [x yzt abcd] [x²] [enter] [enter] [enter] [enter]`, dann `►` (Spalte f(x)).
- Beobachten: Was steht in der untersten Zeile?
- App derzeit: `f(x)=0`.

**D7 · OQ-55 · Summe aus Bruch und Wurzel** – *Stand 01.12.2026: Gerät zeigt exakt `(1+2√3)/2` (umgesetzt)*
- Tasten: `1 [n/d] 2 ► + [2nd][√] 3 [enter]`.
- Beobachten: exakt `(1+2√3)/2` oder dezimal?
- App derzeit: `(1+2√3)/2` (exakt, wie am Gerät).

### Sitzung E – Abgleich-Serien (SPEC 9.3, Phase 6)

Stand der elf Serien nach Sitzung E (01.12.2026). „✓“ = am Gerät oder im Handbuch geklärt (Tests mit `verified: geraet`/`handbuch`), „offen“ = noch am Gerät prüfen. Die App-Werte sind mit dem aktuellen Stand ermittelt.

| Serie | Stand | Noch zu prüfen (Tasten) | App derzeit |
|---|---|---|---|
| 1 Exakte Ergebnisse | ✓ (Handbuch, Gerät; Sitzung E: alle neun Folgen wie in der App, TF-580–589; zwei verschiedene Wurzeln und 15°-Werte exakt, korrigiert, TF-605–621) | – | – |
| 2 Bruchgrenzen | ✓ Nenner ≤ 1000, Betrag < 1000, Radikand nach dem Vereinfachen ≤ 1000 (TF-590/591) | – | – |
| 3 Anzeigeformate | ✓ FLOAT, SCI, ENG, FIX 0/2/3; FIX höchstens 10 Ziffern (FIX 9: `12345.67800`, korrigiert; TF-592–597) | – | – |
| 4 Grenzwerte | ✓ Overflow ab 1ᴇ100, Unterlauf → 0, 70! → Domain, 69! = `1.711224524ᴇ98` (TF-598) | – | – |
| 5 Verlauf | ✓ durch Speicher begrenzt: 36 kurze bzw. 24 lange Einträge (korrigiert, Modell); Eingabe 102 Ziffern | genaues Speichermodell (OQ-15) | Modell: 900 Einheiten, je Eintrag 20 + Tasten + Ergebniszeichen |
| 6 Cursor und Bearbeiten | ✓ Einfügemodus, Tiefe 4; `[delete]` an Vorlagen (korrigiert, TF-599–602, TF-346, TF-622) | `[delete]` auf einer Vorlage mitten in der Zeile | ohne Wirkung (wie am Zeilenanfang) |
| 7 Alle Menüs | Menütexte aus Handbuch und Sitzungen ✓; Konstanten 4–20 Festlegung | – | – |
| 8 Fehlermeldungen | Division by 0, Domain, Syntax, Argument, Overflow, Invalid data type, op-Meldung ✓; Einfügen über 102 Ziffern hinaus: keine Meldung, es wird nur eingefügt, was passt | Wann erscheint `Expression is too long`? | nie |
| 9 Statistik | ✓ n, Σx, Σx², auch mit FREQ L2 (TF-603) | – | – |
| 10 Konstanten | Werte (Tabelle), Menütexte (Festlegung) ✓ | – | – |
| 11 Tabelle | ✓ Bedienung, `f(x)=0`, f(x)=x² / g(x)=2x ab −2 in Schritten 0.5 (TF-604) | – | – |

### Abschluss (01.12.2026)

Festlegung der Lehrkraft: Abgeglichen wird nur, was im Unterricht bei normalen Rechnungen auffällt (Gruppe 1 – erledigt). Bewusst offen bleiben:

- **Gruppe 2 – seltener genutzt:** A1 (Anzeige nach dem Zurücksetzen), A3 c/d, A4 (Mode-Menü), A5/A6 (`0` in FIX 2 und SCI, `123456` in ENG), A11 (`▲` nach zweimal `[clear]`), A14 (RECALL VAR), A15 (Markierungen langer Eingaben), B9 a/b (Kehrwert-Vorlage), C3 (Kontrolle der Konstanten), C4 b–d (Zufallszahlen), C5 a/b (Σ-Vorlage), C6 b, C7 b/d/e (komplexe Zahlen), C8 b/c (Register), C10 c/e (gespeicherte Operation), D4 d (Listen am Hauptbildschirm), Cursor nach Fehlern mitten in der Zeile, `Expression is too long`.
- **Gruppe 3 – kaum relevant oder nur mit Foto/Video:** CLASSIC-Details (B9 c, B10, C9), B12 (Platzbedarf, 6 Fotos), A2 (Lage von 2ND), Verzögerung und Takt der Pfeil-Wiederholung (OQ-14), Kontrast-Startwert (OQ-12), Speichermodell des Verlaufs (OQ-15).

Die App verhält sich in diesen Fällen plausibel; die Stellen sind im Code mit `UNVERIFIED` markiert, die Tastenfolgen stehen oben in der Prüfliste.

### Spätere Phasen

| Nr. | Frage | Tasten | Phase |
|---|---|---|---|
| E1 | OQ-14 Auto-Repeat: nur Pfeiltasten (Sitzung E); offen: Verzögerung und Takt | `◄` gedrückt halten, Video mit Zeitstempel | 5 |

## Details

### OQ-02 – Platzbedarf von FORMULAPR-Elementen (C-20, D-02, D-03)

Gesichert (Handbuch): 4 Zeilen à 16 Zeichen, längere Eingaben werden mit `◄ ►` geblättert. Die genaue Pixelzahl ist zweitrangig (D-03). Eigene Festlegung der App: Punktmatrix 96 × 38 Pixel (Statuszeile 6 px, 4 Textzeilen à 8 px, Zeichenraster 6 × 8 px). Handbuch-Abbildungen: Brüche, Exponenten und Indizes in kleiner Schrift; Zeilen werden pixelweise geblättert, die oberste Zeile kann angeschnitten sein.

Fotos (je ganzes Display):
1. `1 + 1 [enter]`, `2 + 2 [enter]`, `3 + 3 [enter]`, `4 + 4 [enter]`.
2. Danach `3 [n/d] 4 [enter]`.
3. `[n/d] 1 [n/d] 2 [enter]` (Doppelbruch).
4. `2 [x□] 3 [enter]` und `[2nd][√] 2 [enter]`.
5. `[n/d] 123456789 ▼ 7 [enter]`.
6. `1 + 2 [n/d] 3 ► + 4 [n/d] 5 ► + 6 [n/d] 7 ► + 8 [n/d] 9` (ohne `[enter]`).

## Abweichungen und Präzisierungen gegenüber SPEC.md

| Stelle | SPEC.md | Umsetzung | Grundlage |
|---|---|---|---|
| 3.1 Farbgruppen | „Zifferntasten 0–9 und `.` hell, alle übrigen Tasten dunkel“ | Auch `(−)` ist hell. | Gerätefoto `docs/reference/tastatur-foto.jpg` |
| D-01 Pixelanzeige | „Jedes Pixel ist sichtbar (leichter Abstand/Gitter …)“ | Ausgeschaltete Pixel haben die Hintergrundfarbe (kein Gitter), eingeschaltete Pixel sind geschlossene Quadrate ohne Lücke. | Rückmeldung der Lehrkraft (01.12.2026): Die Anzeige war „sehr grob und von Linien durchzogen“, auch noch mit Lücken nur auf hochauflösenden Bildschirmen. |
| N-31 App-Name und Hinweise | App-Name ohne Herstellermarke, beschreibender Hinweis auf das Vorbild zulässig | App-Name „WTR-Trainer“; kein Hinweis auf Hersteller oder Modell in App, Code und Kommentaren. | Festlegung der Lehrkraft (01.12.2026): „Wer den Rechner sieht oder den Link hat, weiß, worum es geht.“ |
| Cursor-Blinken | wie am Gerät (etwa zweimal pro Sekunde) | Einmal pro Sekunde (Umschalten alle 500 ms). | Festlegung der Lehrkraft (01.12.2026): halbe Blinkfrequenz. |
| C-141 Anzeige nach Reset | Anzeige wie am Gerät | „MEMORY CLEARED“ wie am Gerät; statt Hersteller- und Modellzeilen steht „WTR-Trainer“. | N-30, N-31 (keine Herstellermarken im Gerätebild) |
| Anzeige × und ÷ | – | In der Anzeige erscheinen `*` und `/`. | Handbuch-Abbildungen (EE-Beispiele) |
| C-03 Anzeige | „10 signifikante Stellen (am Gerätefoto: 0.8555555556)“ | 10 Ziffern **inklusive** führender Nullen; das Foto zeigt `0.855555556`. | Gerät (Sitzung A), Nachzählen auf dem Foto, Handbuch („bis zu 10 Stellen“) |
| TF-022, TF-025 | `0.8555555556`, `0.01298701299` | `0.855555556`, `0.012987013` | wie C-03 |
| C-02 Genauigkeit | „Interne Genauigkeit: 13 signifikante Stellen (Annahme)“ | Gerechnet wird mit 16 Stellen (abgeschnitten); ans mit 13 Stellen (Handbuch); Auslöschung → 0 | Gerät (Sitzung A, Messreihe 2÷3 − 0.66…) |
| TF-015 | `sin(30)` → `0.5` (offen) | `1/2` | Handbuch-Abbildung (Abschnitt „Winkelmaße“) |
| TF-018 Normalcdf | `0.6826894921` (exakter Wert) | `0.6826894808738` | Gerät (Sitzung D): Näherung nach Abramowitz/Stegun 26.2.17, 13 Stellen |
| C-104 Statistik-Ergebnisse | 1-Var: n, x̄, Sx, σx, Σx, Σx², minX, Q1, Med, Q3, maxX; 2-Var zusätzlich ȳ, Sy, σy … | Nur n, Σx, Σx² (2-Var zusätzlich Σy, Σy², Σxy) | Handbuch: Tabelle „Statistikergebnisse“ und Abbildung „1-Var:L1,1“ mit drei Einträgen; Mittelwert im Beispiel als Σx/n; Gerät (Sitzung D) bestätigt |
| C-120 Konstanten-Menü | Texte wie am Gerät | Einträge 4–20 im Stil der Handbuch-Abbildung selbst gewählt (z. B. `4:Nₐ Avogadro`, `18:ε₀ Elec Const`) | Festlegung der Lehrkraft, 30.11.2026 |
| C-122 Konstanten | Werte wie am Gerät | Werte aus der Tabelle der Lehrkraft (CODATA 2018), nicht aus dem deutschen Handbuch (ältere Werte, z. B. h = 6.626070040×10⁻³⁴) | Tabelle der Lehrkraft, 30.11.2026 |
| C-22 Ergebnisposition | rechtsbündig in derselben Zeile, wenn Platz | Erst ab zwei Zeichen Abstand in derselben Zeile, sonst darunter. | Handbuch-Abbildungen „52 nCr 5“ / „2598960“, „rand“ / „0.000093165“, „2π◂▸ 6.283185307“ |
| TF-008 | Tastenfolge „wird in Phase 3 präzisiert“ | Nach „Operation set!“ wirkt die nächste Taste auf dem Hauptbildschirm; das zusätzliche `[enter]` in TF-008 schadet nicht. | Handbuch-Beispiele („enter“, dann „4 [2nd][op]“) |
| 11 Phase 1 | „Rechnet korrekt in CLASSIC-ähnlicher Darstellung“ | Alle Ergebnisse dezimal, auch im FORMULAPR-Modus. Brüche und exakte Ergebnisse folgen in Phase 2. | Phasenplan |
