# Abgleich-Protokoll: Tastenfolge → Anzeige am echten Gerät

Hier trägt die Lehrkraft ein, was das echte Gerät bei einer Tastenfolge anzeigt (SPEC 1.3, 9.3, A-01).
Jeder Eintrag wird anschließend als Tastenfolgen-Test mit `verified: geraet` übernommen.

Fotos der Bildschirme liegen nur lokal unter `docs/reference/screens/` (Dateiname = Datum + Kurzbeschreibung, nicht im Repository).

| Datum | Kürzel | OQ / Test | Tastenfolge | Beobachtete Anzeige | Foto |
|---|---|---|---|---|---|
| 30.11.2026 | Lehrkraft (Chat) | OQ-30, TF-200 | `1 ÷ 4 [enter]` (FORMULAPR) | `0.25` (dezimal) | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-18, TF-201 | `0.0001 [enter]` | `0.0001` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-18, TF-202/203 | `1 [EE] [(−)] n [enter]` für n = 5 … 11 | bis n = 9 dezimal, ab n = 10 mit ᴇ | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-18, TF-204 | `1 ÷ 7 ÷ 1000 [enter]` | `0.000142857` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-18, TF-205 | `1 ÷ 77 [enter]` | `0.012987013` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-23, TF-186 | `4 ( 2 + 3 [enter]` | `20` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-03, TF-206 | `2 ÷ 3 − 0.6666666666 [enter]` | `6.67ᴇ⁻11` (13 Stellen intern) | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-16, TF-207 | `[2nd] [7]` | nichts, 2ND erlischt | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-22, TF-011 | `1 ÷ 0 [enter]` | Zeile 1 `Error`, Zeile 2 `Division by 0` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-09, TF-181 | `1 ÷ 0 [enter] [2nd][quit]` | Hauptbildschirm, Eingabezeile leer | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-31, TF-208 | `1 + 1 [enter]` fünfmal | unten das letzte Ergebnis, keine leere Zeile sichtbar | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-21, TF-209 | `2 ÷ 3 [enter] ▲ [enter]` | `0.666666667` eingefügt | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-17, TF-210 | `5 [sto→] x [enter]`, `x 2 [enter]` | `10` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-12 | `[2nd][−]` mehrmals | Anzeige wird heller | – |
| 30.11.2026 | Lehrkraft (Foto) | OQ-19, TF-211 | `123 ◄ ◄ [2nd][insert] 9 ► 8` | `1928` – nach ► wird wieder überschrieben | `screens/2026-11-30-F13-einfuegen-1928.jpg` |
| 30.11.2026 | Lehrkraft (Foto) | OQ-17, OQ-18, TF-213 | SCI, FIX 2: `2 [(−)] 3 [enter]` | `2⁻3` und `⁻6.00ᴇ0` | `screens/2026-11-30-F12-2neg3-sci-fix2.jpg` |
| 30.11.2026 | Lehrkraft (Foto) | OQ-26, TF-214 | SCI, FIX 2: `[2nd][recall] ▼ ▼ ▼ ▼` | `3↑z=0.00ᴇ0`, `4:t=0.00ᴇ0`, `5↓a=0.00ᴇ0`, „5↓“ invertiert | `screens/2026-11-30-F11-recall-runter.jpg` |
| 30.11.2026 | Lehrkraft (Foto) | OQ-26, TF-215 | weiter `▲` bis zum ersten Eintrag, noch einmal `▲` | Umlauf: `6↑b=…`, `7:c=…`, `8:d=…`, „8:“ invertiert | `screens/2026-11-30-F11-recall-umlauf.jpg` |
| 30.11.2026 | Lehrkraft (Foto) | OQ-27, TF-216 | SCI, FIX 2: `12345678901234567890 + 1 [enter]` | `123456789012345▶`, darunter `1.23ᴇ19` | `screens/2026-11-30-F10-lange-eingabe.jpg` |
| 30.11.2026 | Lehrkraft (Foto) | OQ-28 | Statuszeile (alle Fotos, ausgeschaltete Segmente schwach sichtbar) | von links: ▪, 2ND, FIX, (Segment), (Segment), SCI, (Segment), DEG, …, ▲▼ | alle obigen |
| 30.11.2026 | Lehrkraft (Chat) | OQ-29 | Cursor beobachten | blinkt etwa zweimal pro Sekunde | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-32, OQ-15 | lange Zahl eintippen | ab etwa dem 15. Zeichen wechselt die Anzeige und zeigt, dass die Eingabe nicht mehr passt; weitere Ziffern sind möglich | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-15 | 30 Rechnungen, dann ▲ | 30 Einträge erreichbar | – |
| 30.11.2026 | Lehrkraft (Festlegung) | OQ-12 | – | 8 Kontraststufen verwenden | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-33, TF-350 | `1 ÷ 4 + 1 [n/d] 2 [enter]` | `3/4` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-33, TF-351 | `2 [x□] [(−)] 1 [enter]` | `1/2` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-07, TF-323 | `[2nd][√] 8 [enter]` | `2√2` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-34, TF-352/353 | `1 [n/d] 999 … 1000000` | `1/1000` Bruch, `1/1001` dezimal | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-34, TF-354/355 | `1000 [n/d] 3`, `1001 [n/d] 3`, `9999 [n/d] 7`, `10001 [n/d] 7`, `99999 [n/d] 7`, `2999 [n/d] 3`, `3001 [n/d] 3`, `1999 [n/d] 2`, `2001 [n/d] 2` | Bruch: 1000/3, 1001/3, 2999/3, 1999/2; dezimal: 9999/7, 10001/7, 99999/7, 3001/3, 2001/2 (1001/7 → 143) | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-35, TF-320/321 | `3 [n/d] 4 ► [enter] [◄►≈] [◄►≈]` | neue Zeile `3/4◂▸ 0.75`; zweites `[◄►≈]` bewirkt nichts | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-35, TF-322 | `1 ÷ 3 [enter] [◄►≈]` | neue Zeile mit `1/3` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-35, TF-356 | `0.75 [enter] [2nd][f◄►d] [enter]` | `ans▸f◂▸d  3/4` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-38, TF-340 | `2 + 3 [n/d] 4 [enter]` | `11/4` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-39, TF-344 | `5 [enter] [x²] [enter]` | `25` (ans²) | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-37, TF-341 | `[n/d] 1 ► 2 [enter]` | `1/2` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-06, TF-357 | `77 [2nd][1/□] [enter]` | `1/77` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-36, TF-343 | `[n/d]` fünfmal | fünftes Mal ohne Wirkung | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-33, OQ-07 | `[2nd][√] 2 ► ÷ 2 [enter]`; `1 [n/d] [2nd][√] 2 [enter]` | `√2/2`; `√2/2` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-38 | `( 1 + 2 ) [n/d] 4 [enter]` | `3/4` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-39 | `2 [enter] [x□] 3 [enter]` | `8` (ans³) | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-03, TF-206 | `2 ÷ 3 − 0.666666666` / `0.6666666666` / `0.66666666666` / `0.666666666666` | `6.666666ᴇ⁻10` / `6.66666ᴇ⁻11` / `6.6666ᴇ⁻12` / `0` – ersetzt die frühere Angabe `6.67ᴇ⁻11` (Auswahl aus Vorgaben); intern 16 Stellen, abgeschnitten | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-03, TF-206e/f | `1 − 0.9999999999`; `1 − 0.999999999999` | `1ᴇ⁻10`; `0` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-03, TF-206g/h | `9 [EE] 99 × 10`; `1 [EE] [(−)] 99 ÷ 10` | `Overflow`; `0` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-19 | `123 [2nd][insert] [2nd] ◄ 9` | `923` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-18 | FIX 2: `123456789 × 1000 [enter]` | `1.23ᴇ11` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-28, TF-484/485 | `123456 + 1 [enter]`; `1234567 + 1 [enter]` | Ergebnis in derselben Zeile; Ergebnis in der nächsten Zeile | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-07, TF-486/487 | `[sin] 45 ) [enter]`; `[cos] 150 ) [enter]` | `√2/2`; `⁻√3/2` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-04, TF-493 | `[ln log]` viermal | `ln(` (Zyklus beginnt von vorn) | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-48, TF-477 | `[2nd][complex]` | Titelzeile `COMPLEX` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-49, TF-488 | `[2nd][set op] + 1 [enter]`, dann `5` | Meldung verschwindet, `5` steht in der Eingabe | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-49, TF-489 | nach Reset `[2nd][op]` | `Error` / `[2nd][set op]:` / `Operation` / `is not defined.` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-49, TF-465 | `[2nd][set op] [clear] × 3 [2nd][quit] [2nd][set op]` | `op=` leer – nicht gespeichert | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-45, TF-466/467 | `[sin] i ) [enter]`; `1 + i [enter]` | `Error` / `Invalid data type`; `1+i` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-46 | nach Reset `[2nd][random] 1 [enter]` | jedes Mal eine andere Zahl | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-43, TF-469 | Σ-Vorlage: `x` unter Σ änderbar?; `[math] 1 1.5 ► 3 ► x [enter]` | nein, fest `x`; `4` (1.5 + 2.5) | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-44, TF-454 | `3 nCr 5 [enter]` | `0` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-44, TF-455–458 | `mod(5,0)`, `mod(⁻7,3)`, `mod(7.5,2)`, `mod(7,⁻3)` | jeweils `Error` / `Domain` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-44, TF-459/478/479 | `round(1.5,10)`; `log₁(5)`; `cosh⁻¹(0.5)` | `Domain`; `Division by 0`; `Domain` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-42, TF-468 | CLASSIC: `[e□ 10□]` | `e^(` | – |
| 30.11.2026 | Lehrkraft (Chat) | OQ-13 | alle Menüs nach °, ′, ″, r, g, ►DMS durchsehen | keine Winkelumrechnung vorhanden | – |
| 30.11.2026 | Lehrkraft (Tabelle) | OQ-10, TF-483, TF-484b | Konstanten, „Value used for calculations“ | 20 Werte nach CODATA 2018 (z. B. h = 6.62607015×10⁻³⁴, NA = 6.02214076×10²³, Cc = 8.987551792261×10⁹); ersetzen die älteren Werte des deutschen Handbuchs | – |
| 30.11.2026 | Lehrkraft (Festlegung) | OQ-47 | – | Menütexte der Konstanten 4–20 nicht abfotografieren, sondern im Stil der Einträge 1–3 selbst wählen | – |
| 01.12.2026 | Lehrkraft (Chat) | OQ-51, TF-505 | 1-VAR STATS mit 45, 55, 55, 55; nach `3:Σx²=11100` mehrmals `▼` | keine weiteren Einträge | – |
| 01.12.2026 | Lehrkraft (Chat) | OQ-05 | `[2nd][stat] ►`, alle Einträge | genau fünf: Normalcdf, Binomialpdf, Binomialcdf, Poissonpdf, Poissoncdf – kein invNormal | – |
| 01.12.2026 | Lehrkraft (Chat) | OQ-53 | `[2nd][stat] 3` | `xDATA:`, `yDATA:`, `FREQ:` | – |
| 01.12.2026 | Lehrkraft (Chat) | OQ-53, TF-565/566 | `[2nd][stat] ► 1`; dann `▼ ▼ [(−)] 1 ▼ 1 ▼ [enter]` | Felder `μ=0`, `σ=1`, `LOWERbnd=-1E99`, `UPPERbnd=1E99`, Eingabe ersetzt den Wert; `VALUE=0.6826894808738` (Näherung, exakt wäre 0.68268949213…) | – |
| 01.12.2026 | Lehrkraft (Chat) | OQ-53, TF-567 | `[2nd][stat] ► 4 [enter]` | `x: SINGLE LIST`, `μ=1`, `x=0` | – |
| 01.12.2026 | Lehrkraft (Chat) | OQ-53, TF-568 | `[data] ◄ 1` (Sort Sm-Lg...) | `SORT LIST: L1 L2 L3`, `→LIST: L1 L2 L3` (L1 und L2 vorgewählt), rechts unten `SORT` | – |
| 01.12.2026 | Lehrkraft (Chat) | OQ-54, TF-570/571 | Dateneditor: `⁻1`, `0.0000123`; `[◄►≈]` auf 1/4; `[enter]` auf markierter Zelle | `⁻1`, `1.230ᴇ⁻5`; Zelle zeigt 0.25; Wert wird bearbeitbar | – |
| 01.12.2026 | Lehrkraft (Chat) | OQ-54, TF-572 | Tabelle mit f(x)=x², Spalte f(x) | untere Zeile `f(x)=0`; Tabelle nach dem sechsten `[enter]` | – |
| 01.12.2026 | Lehrkraft (Chat) | OQ-55 | `1 [n/d] 2 ► + [2nd][√] 3 [enter]` | exakt `(1+2√3)/2` | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-07, TF-580–589 | `√12 ► ÷ 3`; `√2 ► × √3`; `2π [n/d] 3`; `π/2 + π/3`; `√(1/4)`; `3 ⁿ√ 27`; `3 ⁿ√ ⁻8`; `cos(45)`; `tan(60)`; `[◄►≈]` | `2√3/3` (→ 1.154700538), `√6`, `2π/3`, `5π/6`, `1/2`, `3`, `⁻2`, `√2/2`, `√3` | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-34, TF-590/591 | `√1001`; `√2000` | `31.63858404`; `20√5` – Grenze 1000 gilt für den Radikanden nach dem Vereinfachen | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-18, TF-592–595 | FIX 0, FIX 3, SCI, ENG mit `1÷3`, `123456789012`, `0.000012345`, `⁻2÷3` | FIX 0: `0`, `1ᴇ11`, `0`, `⁻1`; FIX 3: `0.333`, `1.235ᴇ11`, `0.000`, `⁻0.667`; SCI: `3.333333333ᴇ⁻1`, `1.23456789ᴇ11`, `1.2345ᴇ⁻5`, `⁻6.666666667ᴇ⁻1`; ENG: `333.3333333ᴇ⁻3`, `123.456789ᴇ9`, `12.345ᴇ⁻6`, `⁻666.6666667ᴇ⁻3` | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-18, TF-596/597 | FIX 9: `12345.678`; `1÷3` | `12345.67800`; `0.333333333` – höchstens 10 Ziffern (App zeigte `12345.678000000`, korrigiert) | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-03, TF-598 | `69 ! [enter]` | `1.711224524ᴇ98` | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-15 | `1 [enter]`, `+ 1 [enter]`, 38 × `[enter]`, dann ▲ bis oben | ältestes Ergebnis `5` (36 Einträge; App hatte fest 30, korrigiert) | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-15 | wie oben mit `+ 1 − 1 + 1 − 1 + 1 − 1 + 1` | ältestes Ergebnis `17` (24 Einträge) – der Verlauf ist durch Speicher begrenzt | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-15 | `1234567890` wiederholt eintippen | 102 Ziffern passen in die Eingabezeile (App hatte 80, korrigiert) | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-41, TF-599–602 | `[n/d] 12 ▼ 3 ▲ ◄ ◄ [delete]`; `2 [x□] 3 ► [delete]`, nochmals `[delete]`; `[n/d] 1 ▼ 2 ► [delete]` | `2/3`; `2□` (Cursor im leeren Exponenten), dann `2`; `1/□` (App löschte die ganze Potenz, korrigiert) | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-51, TF-603 | L1 = 2, 4, 4, 5, 7, 9, L2 = 1, 2, 1, 1, 2, 1, 1-VAR STATS mit FREQ L2 | `1-Var:L1,L2`, `n=8`, `Σx=42`, `Σx²=256` | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-54, TF-604 | Tabelle f(x)=x², g(x)=2x, Start −2, Step 0.5, Auto | x `⁻2`, `⁻1.5`, `⁻1`; f `4`, `2.25`, `1`; g `⁻4`, `⁻3`, `⁻2`; unten `x=⁻2` | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-14 | Tasten gedrückt halten | nur die Pfeiltasten wiederholen | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-07, TF-605–612 | `tan(30)`; `sin(15)`; `sin⁻¹(0.5)`; RAD `sin⁻¹(1/2)`; GRAD `sin(50)`; `tan(15)`; `cos(75)`; `sin(18)` | `√3/3`; `(√6−√2)/4`; `30`; `π/6`; `√2/2`; `2−√3`; `(√6−√2)/4`; `0.309016994` (App hatte sin(15) usw. dezimal, korrigiert) | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-55, TF-613–621 | `√2+√3`; `√3+√2`; `√2+3√3`; `3√2+√3`; `3+√2`; `√2+3`; `√2−√3`; `1+√2+√3`; `√2+√3+√5` | `√3+√2`; `√3+√2`; `3√3+√2`; `√3+3√2`; `3+√2`; `3+√2`; `⁻√3+√2`; `4.14626437`; `5.382332347` (App hatte zwei Wurzeln dezimal, korrigiert) | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-41, TF-346, TF-622 | `[n/d] 1 ▼ 2 ► [delete] [delete]`; `[n/d] 1 ▼ 2 ► + 1 [2nd] ◄ [delete]` | `1`; keine Wirkung (App hatte `1/□` bzw. `+1`, korrigiert) | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-15 | 60 Ziffern `[enter]`, dann `▲ ▲ [enter]` mehrmals | es wird nur eingefügt, was in die Zeile passt (102 Ziffern), keine Meldung; `[enter]` danach → `Overflow` (App meldete `Expression is too long`, korrigiert) | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-16, TF-623/624 | `[2nd][sin]`; `1 [2nd][enter]` | nichts; `1` wird berechnet (App: nichts, korrigiert) | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-09, OQ-22, TF-180, TF-180b, TF-625/626 | `12+1÷0 [enter]`, dann `◄`, `5`, `[clear]`; `1+×2 [enter] [clear]`; `1+1 [enter] [clear] [clear]` | `◄`/`5` ohne Wirkung; Cursor am Zeilenende (App: auf ÷, korrigiert); Cursor auf dem ×; Bildschirm leer | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-33, TF-627–629 | `1 [n/d] 4 ► ÷ 2`; `6 ÷ 4`; `1 [n/d] 3 ► + 0.5` | `1/8`; `1.5`; `0.833333333` | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-37, OQ-38, TF-630–632 | `2 + 3 [x□] 2`; `[n/d] 1 ▼ 2 ► 3`; `2 [x□] 3 ► 4`; `[n/d] 12 ▼ 3`, dreimal `◄` | `11`; `3/2`; `32`; Cursor auf der 3, hinter der 2, auf der 2 | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-04, TF-633–637 | `[e□ 10□]` 3×, `[π e i]` 4×, `[! nCr]` 3×, `[sin]` 5×; `[sin] ► [sin]` | `e^□`, `π`, `ans!`, `sin(`; `sin(sin(` | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-18, TF-638 | `1 ÷ 3 [enter]`, Mode FIX 2, `[clear]` | Verlauf bleibt `0.333333333` | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-28, TF-639–643 | Statuszeile: leer; `1 + 1 [enter]`; `▲`; `▲`; `▼`; `▼` | keine; ▲▼ (Cursor blinkt in der Zeile darunter); ▲▼; ▼; ▲▼; ▲ (App hatte nach `[enter]` nur ▲, korrigiert); im leeren Zustand kein Cursor sichtbar | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-39, OQ-38, TF-644/645 | `5 [enter] [2nd][√]`; `[clear] [2nd][ⁿ√]` | leere Wurzel ohne ans; `□√□`, Cursor im Wurzelexponenten | – |
| 01.12.2026 | Lehrkraft (Chat, Sitzung E) | OQ-09, TF-646/647 | `5 + ln(0) [enter] [clear]`; `9ᴇ99 × 10 [enter] [clear]` | Cursor auf der `)` hinter der 0; Cursor am Zeilenende (App: auf ln bzw. ×, korrigiert) | – |
