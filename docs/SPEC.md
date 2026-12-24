# Cluedo - Spezifikation

## Datenmodell (State)

### Spielstatus (`GameState`)
- `phase`: "ROLL" | "MOVE" | "SUGGEST" | "ACCUSE" | "GAME_OVER"
- `currentPlayer`: Index des Spielers am Zug
- `players`: Array von Player-State-Objekten
- `board`: Object mit Raum-Layout (Räume, Verbindungen, geheime Passagen)
- `deck`: { characters: string[], weapons: string[], rooms: string[], clue: string[] }
- `caseFile`: { character: string, weapon: string, room: string } (versteckt)
- `notebook`: Array von Sets – für jeden Spieler welche Karten er schon ausschließen konnte
- `turnCount`: Anzahl der insgesamt durchgeführten Züge

### Player-State
- `id`: eindeutige ID
- `name`: Spielername
- `token`: Charakterfigur-Name
- `hand`: Array von Karten (Charakter, Waffe, Raum) – verborgen für andere
- `notebook`: Set von Karten, die dieser Spieler bereits ausschließt

### Board-Layout
- `rooms`: Array der 9 Raum-Namen (Küche, Konservatorium, Bibliothek, Studie, Halle, Garten, Garage, Gästehaus, Speisekammer)
- `connections`: Map von Raum zu verbundenen Räumen (für normales Bewegen)
- `secretPassages`: Map von Raum zu gegenüberliegendem Raum (Küche↔Studie, Konservatorium↔Lounge)
- `startSpaces`: Map von Spieler-Index zu Start-Feld

## Zustandsautomat (Phasen/Züge)

### Phasen-Übergangstabelle

| Aktuelle Phase | Aktion | Nächste Phase |
|---------------|--------|---------------|
| ROLL | Würfeln | MOVE |
| MOVE | Token bewegen | SUGGEST (wenn im Zimmer) / MOVE (wenn nicht) |
| SUGGEST | Suggestion machen | MOVE (Zugende) |
| ACCUSE | Vermutung abgeben | GAME_OVER (wenn richtig) / GAME_OVER (wenn falsch) |
| GAME_OVER | Spiel neustarten | ROLL |

### Aktionen im Detail

#### Aktion: ROLL_DICE
- Würfle 2 Würfel (je 1–6, Magnifying-Glass = 1)
- Ergebnis: `number` (1–6, wobei Magnifying-Glass 1 zählt), `icons` (Anzahl Magnifying-Glass-Symbole)
- Wenn `icons >= 1`: ziehe Hinweis-Karte (maximal 1 Karte, auch wenn 2 Symbole)
- Phase wechsle zu MOVE

#### Aktion: MOVE_TOKEN
- Bewege Token um `number` Felder
- Gültige Bewegungen: horizontal/vertikal, keine Diagonalen, keine Wiederholung desselben Feldes, nicht auf besetztes Feld
- Wenn Token endet im Zimmer → Phase wechsle zu SUGGEST
- Wenn Token nutzt geheime Passage → Bewegung als erledigt markieren, Phase wechsle zu SUGGEST

#### Aktion: MAKE_SUGGESTION
- Vorschlag: `character`, `weapon`, `room` (aktuelles Zimmer)
- Prüfen ob Spieler im Raum ist (voraussetzung)
- Spieler links zeigt Karte (falls vorhanden) → Notebook aktualisieren
- Phase wechsle zu MOVE (Zugende)

#### Aktion: MAKE_ACCUSATION
- Vorschlag: `character`, `weapon`, `room`
- Vergleich mit `caseFile`
- Wenn alle 3 übereinstimmen → GAME_OVER (Sieg)
- Wenn nicht → GAME_OVER (Ausschiedener Spieler, Spiel fortgesetzt)

## Validierungsregeln

### Beweggültigkeit
1. Anzahl der zu bewegenden Felder ≤ gewürfelte Zahl
2. Keine Diagonalbewegung
3. Kein Überqueren desselben Feldes zweimal pro Zug
4. Nicht auf Feld landen, auf dem bereits ein Token steht
5. Türen dürfen nicht durchquert werden, wenn besetzt

### Suggestion-Gültigkeit
1. Spieler muss sich im Raum befinden
2. Charakter und Waffe werden temporär in den Raum "verschoben" (für die Dauer der Suggestion)
3. Mindestens ein Spieler links muss Karte zeigen, falls er sie besitzt

### Accusation-Gültigkeit
1. Spieler muss im Raum sein
2. Nur eine Accusation pro Spiel erlaubt
3. Alle drei Karten müssen im caseFile vorhanden sein

## Bot-Konzept

### Schwierigkeitsstufen
1. **Einfach**: Wählt zufällig einen legalen Zug aus `getLegalActions(state, player)`
2. **Mittel**: Heuristik-basiert – bewertet Züge basierend auf:
   - Wie viele mögliche Lösungen noch übrig sind
   - Wie viele Karten der Bot schon ausschließen kann
   - Nähe zu unbetretenen Räumen
3. **Schwer**: MCTS (Monte Carlo Tree Search) mit Zeitlimit < 1,5 Sekunden
   - Simulationen von zufälligen Folgezügen
   - UCT-Formel für Knoten-Auswahl
   - Zeitlimit im Web Worker, damit UI nicht blockiert wird

### Bot-Implementierung
- Alle Bots nutzen ausschließlich `getLegalActions`, kein Cheating
- Kleine Denkpause ("denkt nach…") Anzeige
- Anzahl und Schwierigkeit pro Platz einstellbar

## UI-Konzept

### Modi
- **Solo vs. Bots**: Einer gegen 2–5 Bots
- **Hot-Seat (Lokal)**: Wechselnd auf demselben Gerät
- **Online-Multiplayer** (optional): per Raumcode, optional Node-Server via WebSocket

### UI-Komponenten
- **Aktueller Spieler**: Anzeige, wer am Zug ist
- **Legale Züge**: Hervorhebung derfelder, auf die der Token bewegt werden kann
- **Punktestand/Notizblatt**: Digitale Version des Detektiv-Blatts
- **Zug-Log/Historie**: Aufgezeichnete Würfe, Suggestion, Karten, die gezeigt wurden
- **Regel-Hilfe**: Overlay mit Kurzregeln aus RULES.md
- **Tutorial/Hinweise**: Einblendung bei erstmaligem Spiel

### Design-Anforderungen
- Mobile-first (ab 360 px)
- Touch-Bedienung (Tap/Drag), große Tap-Ziele ≥44 px
- Portrait & Landscape Unterstützung
- Safe-Areas, kein versehentliches Zoomen/Scrollen
- Hell/Dunkel-Modus
- Stimmiges Farbthema (z.B. dunkles Mahagoni-Holz-Design, grüne Akzente)
- SVG-Grafiken für Figuren, Karten, Brett
- Emojis als Icons/Marker
- Weiche Schatten, klare Typografie
- Animationen (CSS/WAAPI, 60 fps, prefers-reduced-motion respektieren)
- Karten ziehen/umdrehen, Figuren bewegen, Würfelwurf, Punkte-Zähler
- Hervorhebung legaler Züge
- Konfetti beim Sieg
- Sound (stummschaltbar, Standard: aus)
- Klare Anzeige: wer ist dann, legale Züge, Punktestand

### Mehrsprachigkeit
- i18n-Dateien für Deutsch und Englisch
- Standard: Deutsch

### Barrierefreiheit
- ARIA-Labels auf allen interaktiven Elementen
- Kontrast nach WCAG AA
- Nicht nur Farbe als Informationsübermittlung (auch Symbole/ Texte)

## Technische Anforderungen an die Engine

- `state = reduce(state, action)` – deterministisch, seedbarer RNG
- `getLegalActions(state, player)` – gibt alle legalen Aktionen zurück
- `isGameOver(state)` – prüft, ob das Spiel beendet ist
- `getScores(state)` – gibt aktuellstand/ Sieg zurück

## PWA & Deployment
- Manifest + Service Worker für Offline-Fähigkeit und Installierbarkeit
- Lighthouse: Performance, Accessibility, PWA ≥ 90 (mobil)