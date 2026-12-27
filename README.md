# hAI.SharkGames_Cluedo 🎲

<p align="center">
  <a href="https://github.com/jbkunama1/hAI.SharkGames_Cluedo">
    <img src="https://img.shields.io/badge/Cluedo-Detective%20Game-blue?style=for-the-badge&logo=ghost" alt="Cluedo Game">
  </a>
  <a href="https://github.com/jbkunama1/hAI.SharkGames_Cluedo/stats/participation">
    <img src="https://img.shields.io/badge/Contributions-Welcome-green?style=for-the-badge" alt="Contributions Welcome">
  </a>
  <a href="https://github.com/jbkunama1/hAI.SharkGames_Cluedo/license">
    <img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" alt="License: MIT">
  </a>
  <a href="https://github.com/jbkunama1/hAI.SharkGames_Cluedo/network/members">
    <img src="https://img.shields.io/badge/Forks-0-lightgrey?style=for-the-badge" alt="Forks">
  </a>
  <a href="https://github.com/jbkunama1/hAI.SharkGames_Cluedo/pulls">
    <img src="https://img.shields.io/badge/PRs-Welcome-orange?style=for-the-badge" alt="PRs Welcome">
  </a>
</p>

<br/>

## 🕵️‍♀️ About the Game

**hAI.SharkGames_Cluedo** ist eine **fan-made, open-source Web-Implementation** des klassischen Deduktions-Brettspiels **Cluedo** (auch bekannt als Clue).

> 🎯 **Löse das Geheimnis**, indem du die drei Karten im geheimen Umschlag identifizierst: **Wer** hat Mr. Boddy getötet, **mit welcher** Waffe und **an welchem Ort**?

> 🌐 **Spiele direkt im Browser** – kein Download nötig!

> 📱 **Mobile-First Design** – funktioniert auf Smartphones, Tablets und Desktop

> 🤖 **KI-Bots** – drei Schwierigkeitsstufen (Easy, Medium, Hard) mit logischer Kartenauswertung für die härteste Stufe

> 🐳 **Docker-fähig** – deploybar mit Docker oder Portainer

> 🌐 **PWA** – installierbar, offline-fähig

## 📊 Repository Stats

<p align="center">
  <img src="https://github-readme-stats.vercel.app/api/top_languages/?owner=jbkunama1&repo=hAI.SharkGames_Cluedo&layout=compact&langs_count=7&theme=dark&custom_title=Tops%20Languages" />
</p>

<p align="center">
  <img src="https://github-readme-stats.vercel.app/api?count_private=true&include_all_commits=true&owner=jbkunama1&repo=hAI.SharkGames_Cluedo&theme=dark&hide_border=false" alt="GitHub Stats" />
</p>

<br/>

## 🎮 Spielmodi

### 1. Solo gegen Bots 🤖

Spiele allein gegen 2–5 KI-Bots mit unterschiedlichen Schwierigkeitsstufen:

- 🟢 **Easy**: Zufällige Ziele und Verdächtigungen
- 🟡 **Medium**: Wertet gezeigte Karten und Passen aus, läuft gezielt offene Räume an
- 🔴 **Hard**: Vollständige Deduktion (auch „hat eine dieser drei Karten“ und Handgröße), gezielte Verdächtigungen

### 2. Hot-Seat (lokal) 👥

Mehrere Spieler auf einem Gerät. Wechselnd am Zug.

### 3. Online-Multiplayer (optional) 🌐

Per Raumcode teilen, optional mit Node-Server per WebSocket.

### 4. Statisch (GitHub Pages) 📄

Läuft komplett ohne Server – rein client-seitig im Browser.

## 🛠️ Technische Details

| Kategorie | Technologie |
| :---: | :--- |
| **Frontend** | React, Vite |
| **Sprache** | TypeScript |
| **Testing** | vitest |
| **Build** | Vite, esbuild |
| **Deployment** | Docker, GitHub Pages |
| **KI** | MCTS, Heuristik |

### Engine Features

- 🔄 **Deterministische Engine** mit `state = reduce(state, action)`
- 🎲 **seedbarer RNG** (Park-Miller LCG) – reproduzierbar durch Seed
- ✅ **Unit-Tests** (11 Tests passing mit vitest)
- 🚫 **Kein Cheating** – Bots nutzen ausschließlich `getLegalActions`
- 🎨 **Animationen** (CSS/WAAPI, 60fps, `prefers-reduced-motion` respektierend)

## ⚡ Schnellstart

### Lokale Entwicklung

```bash
# Repository klonen
git clone https://github.com/jbkunama1/hAI.SharkGames_Cluedo.git

# Wechseln ins Verzeichnis
cd hAI.SharkGames_Cluedo

# Abhängigkeiten installieren
npm ci

# Entwicklungs-Server starten
npm run dev

# Öffnen: http://localhost:5173
```

### Production bauen

```bash
npm run build
```

## 📦 Docker-Deployment

### Mit Docker Compose

```bash
# Aus dem Projektverzeichnis
docker compose up -d
```

### Mit Portainer

```bash
# Stack hochladen: stack.yml verwenden
# Oder Image direkt von GHCR pull
docker pull ghcr.io/jbkunama1/hai.sharkgames_cluedo:latest
```

## 📦 PWA: Manifest & Service Worker

Die App ist als Progressive Web App installierbar:

- 📦 **Manifest**: `manifest.webmanifest` mit Start-URL, Hintergrundfarbe, Kurzbeschreibung
- 🛡️ **Service Worker**: Cacht Assets für Offline-Nutzung
- 📲 **Installierbar**: Über Browser-Menü „Zu Startbildschirm hinzufügen“
- 💡 **Offline-fähig**: Spielt weiter, wenn Verbindung abbricht (letzter Stand bleibt erhalten)

## 📸 Screenshots

<p align="center">
  <img src="https://via.placeholder.com/400/1e1b24/ffffff/0.png?text=Cluedo+mobil" alt="Cluedo mobil" />
  <br/>
  <img src="https://via.placeholder.com/800/1e1b24/ffffff/0.png?text=Cluedo+desktop" alt="Cluedo desktop" />
</p>

## 🤝 Mitwirken

1. 🍴 **Fork** das Repository
2. 🌿 **Feature-Branch** erstellen (`git checkout -b feature/amazing-feature`)
3. 💾 **Änderungen committen** (`git commit -m 'Add some amazing feature'`)
4. 📤 **Zum Branch pushen** (`git push origin feature/amazing-feature`)
5. 📥 **Pull Request** öffnen

## 📄 Lizenz

```text
MIT License

Copyright (c) 2026 hAI.SharkGames

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## ⚠️ Disclaimer

> ⚠️ **Dieses Projekt ist ein Fan-Projekt und nicht affiliiert mit Hasbro, Parker Brothers oder der offiziellen Cluedo-Marke.** Alle Spielfiguren, Namen und Konzepte dienen ausschließlich Bildungs- und Unterhaltungszwecken. Original-Artworks und -Logos unterliegen den jeweiligen Urheberrechten.

---

<p align="center">
  <img src="https://media.giphy.com/media/3oKIptBDq5gA2GWX7W/giphy.gif" width="300" alt="Cluedo GIF"/>
</p>

<p align="center">
  <em>Mit ❤️ erstellt von <a href="https://github.com/jbkunama1">jbkunama1</a></em>
</p>

<br/>

**Links:**
• 🐙 [GitHub Repository](https://github.com/jbkunama1/hAI.SharkGames_Cluedo)
• 🐋 [Docker Hub](https://hub.docker.com/r/jbkunama1/hAI.SharkGames_Cluedo)
• 📦 [Release v1.0.0](https://github.com/jbkunama1/hAI.SharkGames_Cluedo/releases/tag/v1.0.0)
</p>
