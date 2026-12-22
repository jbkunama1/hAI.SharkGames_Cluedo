# Technische Spezifikation – Villa Enigma

## 1. Projektstruktur

```text
/src
  /engine        # Reine, deterministische Spiellogik (kein DOM, kein I/O)
    types.ts     # Alle Datenmodelle & Action-Typen
    catalog.ts   # Verdächtige, Waffen, Räume (IDs, Farben, Startfelder)
    board.ts     # 24×25 Spielplan, Türen, Geheimgänge, BFS-Wegfindung
    rng.ts       # Seedbarer PRNG (Mulberry32)
    reducer.ts   # createGame, reduce, getLegalActions, isGameOver, getScores
    index.ts     # Öffentliche Engine-API
  /bots          # KI-Gegner (strikt ohne Cheating über getLegalActions + eigene Deduktion)
    deduction.ts # Öffentlicher + eigener Wissensspeicher (kein Zugriff auf fremde Hände/Lösung)
    strategies.ts# easy (zufällig legal), medium (Heuristik), hard (Info-Gewinn + Ziel-Wegplanung)
    worker.ts    # Web Worker Wrapper (Zeitlimit < 1,5 s)
  /i18n          # Mehrsprachigkeit (de default, en)
    de.ts
    en.ts
    index.ts
  /ui            # React + TypeScript UI (Mobile-first, SVG-Brett, Animationen, PWA)
    App.tsx
    components/
      Board.tsx
      CardView.tsx
      Notebook.tsx
      ActionPanel.tsx
      RulesModal.tsx
      SetupScreen.tsx
      VictoryOverlay.tsx
      Confetti.tsx
    audio.ts     # Optionale Web-Audio-Sounds (Standard: aus)
    storage.ts   # localStorage Persistenz + Seed-URL-Sharing
    styles.css   # Hell/Dunkel-Theme, CSS-Variablen, Responsive, Reduced Motion
/tests           # Vitest Unit- & Simulationstests (inkl. 1000 Bot-Partien)
/docs            # RULES.md, SPEC.md
/public          # manifest.webmanifest, sw.js, icons (SVG)
/docker          # Nginx-Konfiguration, Healthcheck
```

---

## 2. Datenmodell (`src/engine/types.ts`)

- `SuspectId`: `'crimson' | 'gold' | 'ivory' | 'emerald' | 'cobalt' | 'violet'`
- `WeaponId`: `'candlestick' | 'dagger' | 'pipe' | 'revolver' | 'rope' | 'wrench'`
- `RoomId`: `'kitchen' | 'ballroom' | 'conservatory' | 'dining' | 'billiard' | 'library' | 'lounge' | 'hall' | 'study'`
- `CardId`: `SuspectId | WeaponId | RoomId`
- `Difficulty`: `'human' | 'easy' | 'medium' | 'hard'`
- `Coord`: `{ x: number; y: number }`
- `PawnPosition`:
  - `{ kind: 'hallway'; x: number; y: number }`
  - `{ kind: 'room'; room: RoomId }`
- `PlayerState`:
  - `index: number` (0..n-1)
  - `suspect: SuspectId`
  - `name: string`
  - `controller: Difficulty`
  - `hand: CardId[]` (geheim – Bots & UI dürfen nur die Hand des eigenen/aktiven Menschen sehen)
  - `eliminated: boolean`
  - `wasSummoned: boolean`
  - `turnsTaken: number`
  - `revealedCardsKnown: CardId[]` (nur Karten, die diesem Spieler explizit gezeigt wurden)
- `Solution`: `{ suspect: SuspectId; weapon: WeaponId; room: RoomId }`
- `SuggestionState`:
  - `asker: number`
  - `suspect: SuspectId`
  - `weapon: WeaponId`
  - `room: RoomId`
  - `currentResponder: number` (nächster Spieler im Uhrzeigersinn)
  - `passedPlayers: number[]`
  - `resolved: boolean`
  - `responder: number | null`
  - `shownCard: CardId | null`
- `GamePhase`:
  - `'awaiting_move'` — aktiver Spieler wählt Würfeln, Geheimgang, Bleiben (falls herbeigerufen) oder sofortige Anklage
  - `'awaiting_destination'` — nach dem Würfeln: Zielfeld / Raum wählen
  - `'awaiting_suggestion'` — im Raum angekommen: Verdacht äußern, direkt Anklage erheben oder Zug beenden
  - `'awaiting_disprove'` — ein anderer Spieler muss eine passende Karte wählen (oder passen, falls keine vorhanden – automatisch übersprungen, sobald kein Match)
  - `'awaiting_end_turn'` — nach Verdacht/Widerlegung: optionale Anklage oder Zug beenden
  - `'game_over'` — korrekte Anklage oder alle ausgeschieden
- `GameState`:
  - `seed: string`
  - `rngState: number` (deterministischer 32-Bit-Zustand für Mulberry32)
  - `turnNumber: number`
  - `activePlayer: number`
  - `phase: GamePhase`
  - `players: PlayerState[]`
  - `pawns: Record<SuspectId, PawnPosition>`
  - `weapons: Record<WeaponId, RoomId>`
  - `solution: Solution`
  - `publicCards: CardId[]` (Restkarten bei 4/5 Spielern)
  - `lastDice: [number, number] | null`
  - `reachableHallways: Coord[]`
  - `reachableRooms: RoomId[]`
  - `hasMovedThisTurn: boolean`
  - `hasSuggestedThisTurn: boolean`
  - `suggestion: SuggestionState | null`
  - `winner: number | null`
  - `endReason: 'correct_accusation' | 'all_eliminated' | null`
  - `log: LogEntry[]`
  - `undoStack: UndoSnapshot[]` (leer, sobald Zufall/Info aufgedeckt wurde)

---

## 3. Aktionen & Zustandsautomat

Alle Aktionen sind strikt typisierte Discriminated Unions:

1. `{ type: 'ROLL_DICE' }` (Phase: `awaiting_move`)
   - Wirft 2×W6 über `rngState`.
   - Berechnet mittels BFS exakt `reachableHallways` und `reachableRooms`.
   - Wenn erreichbare Ziele existieren → `awaiting_destination`.
   - Wenn komplett blockiert → `awaiting_suggestion` (wenn im Raum) oder `awaiting_end_turn`.
2. `{ type: 'USE_SECRET_PASSAGE' }` (Phase: `awaiting_move`, nur in Eckraum)
   - Versetzt Figur in den Partner-Eckraum → `awaiting_suggestion`.
3. `{ type: 'STAY_FOR_SUGGESTION' }` (Phase: `awaiting_move`, nur wenn `wasSummoned && pawn.kind === 'room'`)
   - Bleibt im Raum → `awaiting_suggestion`.
4. `{ type: 'MOVE_TO_HALLWAY'; x: number; y: number }` (Phase: `awaiting_destination`)
   - Prüft Mitgliedschaft in `reachableHallways` → versetzt Figur → `awaiting_end_turn`.
5. `{ type: 'MOVE_TO_ROOM'; room: RoomId }` (Phase: `awaiting_destination`)
   - Prüft Mitgliedschaft in `reachableRooms` → versetzt Figur → `awaiting_suggestion`.
6. `{ type: 'MAKE_SUGGESTION'; suspect: SuspectId; weapon: WeaponId; room: RoomId }` (Phase: `awaiting_suggestion`)
   - Prüft, dass `room` dem aktuellen Raum der eigenen Figur entspricht.
   - Versetzt genannten Verdächtigen (`wasSummoned = true` falls Spieler) und Waffe in `room`.
   - Sucht im Uhrzeigersinn ab `(activePlayer + 1) % n` den ersten Spieler mit mindestens einer passenden Karte.
   - Falls gefunden → `awaiting_disprove` (mit `currentResponder`).
   - Falls keiner eine Karte hat → markiert `resolved = true`, `responder = null` → `awaiting_end_turn`.
7. `{ type: 'DISPROVE_SUGGESTION'; card: CardId }` (Phase: `awaiting_disprove`, von `currentResponder`)
   - Prüft, dass `card` in der Hand von `currentResponder` und Teil des Verdachts ist.
   - Trägt `card` in `players[asker].revealedCardsKnown` ein.
   - Schließt `suggestion` ab → `awaiting_end_turn`.
8. `{ type: 'MAKE_ACCUSE'; suspect: SuspectId; weapon: WeaponId; room: RoomId }` (Phasen: `awaiting_move`, `awaiting_suggestion`, `awaiting_end_turn`)
   - Prüft gegen `solution`.
   - Korrekt → `winner = activePlayer`, `phase = 'game_over'`, `endReason = 'correct_accusation'`.
   - Falsch → `players[activePlayer].eliminated = true`. Falls alle ausgeschieden → `phase = 'game_over'`, `endReason = 'all_eliminated'`. Sonst direkt weiter zum nächsten aktiven Spieler.
9. `{ type: 'END_TURN' }` (Phasen: `awaiting_suggestion`, `awaiting_end_turn`)
   - Setzt `wasSummoned = false` beim beendenden Spieler, erhöht `turnsTaken`, wechselt zum nächsten nicht-ausgeschiedenen Spieler → `awaiting_move`.

---

## 4. Validierung & Unveränderlichkeit

- `reduce(state, action)` ist **rein** (gibt neuen Zustand zurück, mutiert niemals den alten).
- Jede illegale Aktion wirft keinen Absturz im Normalbetrieb, sondern wird über `getLegalActions(state, playerIndex)` ausgeschlossen und bei direktem Aufruf explizit abgewiesen (`throw new Error(...)`).
- `getLegalActions(state, playerIndex)` liefert exakt alle für `playerIndex` aktuell erlaubten Aktionen (für alle anderen Spieler `[]`).

---

## 5. Bot-Konzept (`src/bots/`)

**Kein Cheating:** Bots erhalten **nur eine projizierte Sicht (`BotView`)**, die enthält:
- die eigene Hand (`hand`),
- `publicCards`,
- `revealedCardsKnown` (nur die Karten, die *diesem* Bot gezeigt wurden),
- den öffentlichen Zug-Log (wer hat wen/was verdächtigt, wer hat gepasst, wer hat *irgendeine* Karte gezeigt — aber **nicht welche**!),
- Spielfeld-Geometrie & `getLegalActions`.

**Wissensbasis (`deduction.ts`):**
- Führt pro Karte: `UNKNOWN | CONFIRMED_SAFE | SOLUTION`.
- Aus jedem öffentlichen Pass eines Spielers bei einem Verdacht `(S, W, R)` lernt der Bot: *„Spieler X besitzt keine der 3 Karten.“*
- Aus der eigenen Hand + `publicCards` + `revealedCardsKnown` schließt er sofort alle bekannten Karten aus.
- Kennt der Bot alle bis auf eine Karte einer Kategorie, ist diese Kategorie **gelöst** (`SOLUTION`)!
- Sind alle 3 Kategorien gelöst, erhebt der Bot sofort die Anklage.

**3 Schwierigkeitsstufen:**
1. **`easy` (Einfach):** Wählt zufällig (deterministisch über Seed) eine legale Aktion; klagt erst an, wenn alle 3 Kategorien direkt aus eigener Hand + gezeigten Karten ausgeschlossen wurden.
2. **`medium` (Mittel):** Bewegt sich gezielt in Räume mit unbekannter Raumkarte; verdächtigt bevorzugt unbekannte Karten; nutzt Geheimgänge sinnvoll; zeigt beim Widerlegen bevorzugt eine Karte, die er dem Fragesteller bereits einmal gezeigt hat.
3. **`hard` (Schwer):** Nutzt zusätzlich Constraint-Logik aus **allen** öffentlichen „hat gepasst“- und „hat gezeigt“-Hinweisen (wenn Spieler X gezeigt hat und 2 der 3 Karten bekannt nicht bei X sind, ist die 3. sicher bei X!), bewertet erreichbare Räume per Informationsgewinn-Score, blufft gezielt mit einer bekannten Karte wenn nötig, um die einzige unbekannte Komponente zu isolieren, und läuft im **Web Worker** mit hartem Zeitlimit (< 1,5 s).

---

## 6. UI / UX Konzept

- **Mobile-first** (ab 360 px Breite), Portrait & Landscape, `env(safe-area-inset-*)`, Touch-Targets ≥ 44 px.
- **Farbthema:** Klassisches, edles Herrenhaus-Flair (Warmes Pergament / Mahagoni im Hell-Modus, Dunkler Salon / Messing-Gold im Dunkel-Modus).
- **SVG-Spielbrett:** Scharfe, vektorbasierte 24×25-Villa mit Parkett/Teppich-Mustern in den Räumen, klar markierten Türen, gestrichelten Geheimgang-Linien, leuchtenden Ziel-Highlights und animierten Figuren-Tokens.
- **Hot-Seat-Datenschutz:** Beim Spielerwechsel (im Hot-Seat mit >1 Mensch) erscheint ein diskreter „Weitergeben an …“-Vorhang, bevor die geheime Hand/Karte sichtbar wird.
- **Notizblock:** Ausklappbares Detektiv-Panel mit Status-Zyklen (Unbekannt → Ausgeschlossen → Verdacht/Lösung) und optionaler automatischer Markierung eigener/gezeigter Karten.
- **PWA & Offline:** `manifest.webmanifest`, `sw.js` Cache-First für App-Shell, 100 % statisch lauffähig (GitHub Pages & Docker Nginx).
- **Accessibility:** ARIA-Labels, Fokus-Ringe, Tastaturkürzel, Kontrast ≥ 4.5:1, nicht nur Farbe als Unterscheidung (zusätzlich Symbole/Emojis & Formen pro Figur).