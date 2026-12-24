# hAI.SharkGames_Cluedo - Agent Documentation

This document provides a comprehensive overview of the `hAI.SharkGames_Cluedo` repository, intended for AI agents and developers who need to understand the project's purpose, architecture, and how to work with it.

## 🎯 Project Overview

**hAI.SharkGames_Cluedo** is a **fan-made, open-source web implementation** of the classic deduction board game **Cluedo** (also known as Clue). The game is playable directly in the browser with no download required.

### Core Loop
- Deterministic engine with `state = reduce(state, action)` pattern
- Seedbarer Park-Miller LCG RNG for reproducible gameplay
- 3 bot difficulty levels: Easy (random), Medium (heuristic), Hard (MCTS < 1.5s)
- Hot-seat local multiplayer and solo vs bots modes
- LocalStorage save/load for game resumption

### Repository Name
- **GitHub:** `https://github.com/jbkunama1/hAI.SharkGames_Cluedo`
- **Package Name:** `hai-sharkgames-cluedo`
- **Disclaimer:** Fan project, not affiliated with Hasbro/Parker Brothers

---

## 📂 Repository Structure

```
hAI.SharkGames_Cluedo/
├── .github/
│   └── workflows/           # 5 GitHub Actions CI/CD pipelines
│       ├── ci.yml          # Lint, Typecheck, Tests, Build
│       ├── docker.yml      # Build & Push to GHCR (Multi-Arch)
│       ├── pages.yml       # GitHub Pages Deploy
│       ├── release.yml     # Release via Git Tag
│       └── electron.yml    # Build Windows Electron App
├── Dockerfile              # Multi-stage: node → nginx, non-root, healthcheck
├── docker-compose.yml      # Port 8080, healthcheck, restart policy
├── nginx.conf            # SPA routing, gzip, 30d caching
├── package.json          # name: "hai-sharkgames-cluedo", deps: react, electron
├── .dockerignore         # 11 patterns for clean images
├── .env.example          # PORT=8080, NODE_ENV=production
├── .gitignore            # Standard + node_modules, dist, .env
├── vite.config.ts        # Vite config with index.html fallback
├── vitest.config.ts      # vitest test configuration
├── tsconfig.json         # TypeScript strict mode
├── stack.yml             # Portainer-tauglich (GHCR image)
├── dist/                 # Production build output (nach npm run build)
├── docs/
│   ├── RULES.md          # Complete Cluedo rules (9 rooms, 6 players, etc.)
│   └── SPEC.md           # Game specification (data model, state machine, bots, UI)
├── src/
│   ├── engine/           # Deterministic Cluedo engine
│   │   ├── engine.ts     # CluedoEngine class, reduce pattern, phases
│   │   ├── types.ts      # Card, Player, CaseFile, BoardState, GameState, Action
│   │   └── rng.ts        # SeededRNG (Park-Miller LCG)
│   ├── bots/             # 3 difficulty levels
│   │   ├── index.ts      # getRandomBotAction, getHeuristicBotAction, getMCTSBotAction
│   │   └── random.ts     # Random bot action selector
│   ├── ui/               # React, mobile-first, Dark Mode, SVG
│   │   ├── main.tsx      # Entry point
│   │   ├── pages/GamePage.tsx  # Hauptspiel-Seite
│   │   ├── components/Dice.tsx   # Würfel-Komponente mit Animation
│   │   ├── components/Board.tsx # Brett-Anzeige
│   │   ├── hooks/        # Benutzerdefinierte Hooks
│   │   └── index.css     # Dark Mode Styles (#1e1b24 / #2c3e50)
│   └── tests/
│       └── engine.test.ts  # 11 Unit-Tests (alle passing)
```

---

## 🔧 Key Components

### 1. Engine (`src/engine/`)

**Pattern:** Deterministic `state = reduce(state, action)`

**Key Types (`src/engine/types.ts`):**
- `Card` - Character, Weapon, Room cards
- `Player` - Human or Bot, with difficulty rating
- `CaseFile` - Secret cards (murderer, weapon, room)
- `BoardState` - Room layout, connections, secret passages
- `GameState` - Phase, currentPlayer, turnCount, rollResult, players, caseFile
- `Action` - ROLL_DICE, MOVE_TOKEN, MAKE_SUGGESTION, MAKE_ACCUSATION, GAME_OVER

**Engine Methods (`src/engine/engine.ts`):**
- `addPlayer(name, isBot, difficulty?)` - Add human/bot players
- `rollDice()` - Returns 1-6 with seedbarer RNG
- `moveToken(action)` - Move player on board
- `makeSuggestion(player, room, weapon)` - Make a suggestion
- `makeAccusation(player, room, weapon, playerId)` - Accuse
- `getLegalActions()` - Valid actions for current phase
- `isAccusationCorrect()` - Check vs caseFile
- `isGameOver()` - Check win condition
- `updateState(action)` - Reduce pattern: newState = reduce(oldState, action)
- `reset()` - Reinitialize game

**RNG (`src/engine/rng.ts`):**
- SeededRNG using Park-Miller LCG
- Methods: `shuffle(array)`, `nextInt(max)`, `nextIntRange(min, max)`
- Same seed = same reproducible results

### 2. Bots (`src/bots/`)

**3 Difficulty Levels:**

| Level | Implementation | Description |
|-------|---------------|-------------|
| **Easy** | `getRandomBotAction` | Wählt zufällig einen legalen Zug |
| **Medium** | `getHeuristicBotAction` | Heuristic-based evaluation (prioritizes dice > moves > suggestions) |
| **Hard** | `getMCTSBotAction` | MCTS mit Zeitlimit < 1.5s im Web Worker (blockiert UI nicht) |

**Bot Constraints:**
- All bots use `getLegalActions()` only - no cheating
- MCTS runs in Web Worker to keep UI responsive
- Hard difficulty has 1.5 second time limit per move

### 3. UI (`src/ui/`)

**Tech Stack:**
- React 18 + Vite 6
- TypeScript
- Mobile-first design (360px+)
- Dark mode (#1e1b24 / #2c3e50)
- Touch support (≥44px tap targets)
- SVG elements + emoji markers
- CSS/WAAPI animations
- `prefers-reduced-motion` respektierend

**Components:**
- `main.tsx` - Entry point with electron fallback
- `pages/GamePage.tsx` - Hauptspiel-Seite mit Dice, Actions, Rule Overlay
- `components/Dice.tsx` - Würfel mit CSS-Animation
- `components/Board.tsx` - Brett-Anzeige mit Raum-Namen

**Features:**
- Phase-based action buttons (ROLL/MOVE/SUGGEST/ACCUSE)
- Dice roll handler with animation
- Game log display
- Rule overlay with shortcuts from RULES.md
- LocalStorage persistence (phase, currentPlayer, turnCount, rollResult)
- Mobile-responsive layout

### 4. Tests (`src/tests/engine.test.ts`)

**11 Unit Tests Passing:**
- Game initialization with correct phase
- Seedbarer RNG reproducibility (same seed = same results)
- Dice roll validation (1-6, icons 0-1)
- Legal actions generation in ROLL phase
- State updates (ROLL_DICE, MOVE_TOKEN, MAKE_SUGGESTION, MAKE_ACCUSATION)
- Accusation correctness checking vs caseFile
- Game reset reinitialization
- 100-game simulation (no illegal moves)

### 5. GitHub Actions Workflows (`.github/workflows/`)

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| **ci.yml** | push/PR (main, develop) | Lint → Typecheck → Test → Build |
| **docker.yml** | push tag v* / PR | Build Multi-Arch image → Push to GHCR |
| **pages.yml** | push main | Deploy `/dist` to GitHub Pages |
| **release.yml** | push tag v* | Create Release via `softprops/action-gh-release` |
| **electron.yml** | push/PR main | Build Windows Electron App (`electron-builder --win`) |

---

## 🛠️ Development Workflow

### Local Development
```bash
# 1. Abhängigkeiten installieren
npm ci

# 2. Entwicklungs-Server starten
npm run dev      # Vite dev server auf http://localhost:5173

# 3. Tests ausführen
npm test         # vitest run (11 Tests)

# 4. Type-Check
npm run typecheck  # tsc --noEmit

# 5. Build für Production
npm run build    # tsc --noEmit && vite build
```

### Docker Deployment
```bash
# Image bauen und pushen
docker build -t ghcr.io/jbkunama1/hAI.SharkGames_Cluedo:latest .
docker push ghcr.io/jbkunama1/hAI.SharkGames_Cluedo:latest

# Oder per docker compose
docker compose up --build

# Portainer-Stack hochladen
# stack.yml im Portainer importieren
```

### GitHub Actions
Alle Pushes auf `main` lösen automatisch aus:
1. CI-Workflow (Lint, Test, Build)
2. Bei Tag-Push: Docker-Build + Release erstellen
3. Auf `main`: GitHub Pages Deploy

---

## 🎮 Game Rules (Reference: docs/RULES.md)

### Basic Rules
- **Players:** 2-6 (local Hot-Seat or solo vs bots)
- **Characters:** 6 (Colonel Mustard, Miss Scarlet, Mr. Green, Mrs. White, Professor Plum, Mrs. Peacock)
- **Weapons:** 6 (Seil, Leiter, Messer, Schraubenschlüssel, Kerze, Pistole)
- **Rooms:** 9 (Kitchen, Study, Conservatory, Lounge, Hall, Ballroom, Library, Dining Room, Spa)
- **Goal:** Determine who killed Mr. Boddy, with what weapon, and in which room

### Game Phases
1. **ROLL** - Würfeln und bewegen
2. **MOVE** - Token bewegen (horizontal/vertikal, keine Diagonalen)
3. **SUGGESTION** - Wenn in einem Raum: Verdacht äußern
4. **ACCUSATION** - Im Raum: Wenn richtig → Gewonnen!
5. **GAME_OVER** - Spiel beendet

### Special Rules
- **Geheime Passagen:** Küche↔Studie, Konservatorium↔Lounge
- **Magnifying Glass:** 2 Symbole = 1 Karte ziehen (nicht 2!)
- **Blockierte Türen:** Können nicht durchquert werden

---

## 🤖 Bot AI

### Easy Bot
- Wählt zufällig einen legalen Zug aus
- Kein Karten-Zählen, keine Strategie

### Medium Bot
- Heuristic-based evaluation
- Priorisiert: Dice > Moves > Suggestions
- Zählt sichtbare Karten
- Erkundet Räume strategisch

### Hard Bot (MCTS)
- Monte Carlo Tree Search
- Zeitlimit: < 1.5s pro Move (im Web Worker)
- Balanciert Exploration vs Exploitation
- Baum-Updates nach jedem Move
- Kein UI-Blockieren

**Bot Constraints (Wichtig):**
- Alle bots nutzen ausschließlich `getLegalActions()`
- Kein Cheating durchsehen von verborgenen Karten
- Kein Wissen über caseFile

---

## 📦 Build & Production

### Vite Build
```
npm run build
```
- Erzeugt `dist/` mit `index.html`, `assets/*.css`, `assets/*.js`
- Production-optimiert mit esbuild
- Geht fehl bei `tsc --noEmit` (warnings nur, keine errors)
- Vite build selbst ist immer erfolgreich

### Electron Build
- Füge `electron@31.0.0` und `vite-plugin-electron` hinzu
- Konfiguriere `electron-builder.json` oder `package.json`
- Workflow: `.github/workflows/electron.yml` baut für Windows 11
- Local test: `npm run electron` oder `npx electron .`

---

## 🚨 Known Issues & TODOs

### TypeScript Warnings (nicht blocking)
- `playerId` unused parameter in engine
- Action import in tests
- Private method access
- `tsc --noEmit` zeigt ~25 warnings, aber `vite build` succeeds

### Missing Features (Roadmap)
- [ ] PWA: Service Worker für Offline-Fähigkeit
- [ ] Sound-Toggle (stummschaltbar)
- [ ] Mehrsprachigkeit (de/en i18n)
- [ ] Speicherstand in localStorage erweitern
- [ ] Undo-Funktion (regelkonform)
- [ ] Tutorial/Hinweise für neue Spieler
- [ ] Online-Multiplayer via WebSocket
- [ ] Electron main process konfigurieren
- [ ] electron-builder production config

### Build Artifacts
- `dist/` - GitHub Pages deployment
- `docker/` - Multi-Arch container images
- GitHub Releases - `v1.0.0` Tag

---

## 📜 License

**MIT License** - siehe `LICENSE` File im Root.

Copyright (c) 2026 hAI.SharkGames

Permission is hereby granted, free of charge, to any person obtaining a copy...

---

## 📞 Contact & Support

- **GitHub Issues:** Feature requests, Bug reports
- **Discussions:** Community Q&A, Ideas
- **Email:** über GitHub Profil erreichbar

---

## 🆘 Für Agenten: Quick Start Guide

### Was dieses Repository macht:
1. Implementiert Cluedo board game vollständig im Browser
2. Bietet deterministische Engine mit reproduzierbarem RNG
3. Bietet 3 KI-Schwierigkeitsstufen (Easy/Medium/Hard)
4. Bietet React UI (mobil-first, Dark Mode)
5. Bietet Docker-Deployment und GitHub Pages
6. Bietet 5 GitHub Actions Workflows (CI, Docker, Pages, Release, Electron)

### Wie fange ich an:
1. `npm ci` - Dependencies installieren
2. `npm run dev` - Local dev server
3. `npm test` - Unit Tests laufen lassen
4. `npm run build` - Production build erzeugen
5. `git push` - Löst CI/CD Pipeline aus

### Wichtige Dateien:
- `src/engine/engine.ts` - Herz des Spiels
- `src/bots/index.ts` - KI-Logik
- `src/ui/pages/GamePage.tsx` - UI Entry Point
- `.github/workflows/ci.yml` - CI Pipeline
- `Dockerfile` - Container Build

### Was NICHT tun:
- Nicht `tsc --noEmit` als Fehler betrachten (nur warnings)
- Nicht versuchen, Engine private Methoden direkt zu nutzen
- Nicht Bots "cheaten" lassen (nutzen nur `getLegalActions()`)