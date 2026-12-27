// Spiellogik: reine Funktionen, state = reduce(state, action)
import { SeededRNG } from '../engine/rng';
import {
  ALL_CARDS,
  ROOMS,
  ROOM_POS,
  SECRET_PASSAGES,
  START_POS,
  SUSPECTS,
  WEAPONS,
  stepsBetween,
  type CardName,
  type Room,
  type Suspect,
  type Weapon,
} from './data';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface PlayerSetup {
  name: string;
  suspect: Suspect;
  bot: Difficulty | null;
}

/** Aufenthalt einer Figur: im Raum oder unterwegs zu einem Raum */
export type Location =
  | { kind: 'start' }
  | { kind: 'room'; room: Room }
  | { kind: 'corridor'; target: Room; remaining: number; from: [number, number] };

export interface Player extends PlayerSetup {
  hand: CardName[];
  location: Location;
  eliminated: boolean;
}

export type NoteMark = '' | 'x' | '?' | 'ok';

export interface Suggestion {
  by: number;
  suspect: Suspect;
  weapon: Weapon;
  room: Room;
  /** Spieler, die nicht widerlegen konnten */
  passed: number[];
  /** Spieler, der eine Karte gezeigt hat */
  shownBy: number | null;
  /** gezeigte Karte (nur für den Fragenden sichtbar) */
  shownCard: CardName | null;
}

export type Phase = 'turn' | 'moved' | 'suggested' | 'gameover';

export interface LogEntry {
  text: string;
  /** nur für diesen Spieler sichtbar (z. B. gezeigte Karte) */
  privateFor?: number;
}

export interface GameState {
  seed: number;
  rngState: number;
  players: Player[];
  solution: { suspect: Suspect; weapon: Weapon; room: Room };
  current: number;
  phase: Phase;
  roll: [number, number] | null;
  /** Raum, in dem der aktuelle Spieler den Zug begonnen hat */
  turnStartRoom: Room | null;
  /** Figur wurde durch Verdacht in den Raum geholt: darf ohne Würfeln verdächtigen */
  summoned: boolean[];
  suggestions: Suggestion[];
  notes: Record<CardName, NoteMark>[];
  log: LogEntry[];
  winner: number | null;
  turnCount: number;
}

export type Action =
  | { type: 'ROLL'; target: Room }
  | { type: 'SECRET_PASSAGE' }
  | { type: 'STAY' }
  | { type: 'SUGGEST'; suspect: Suspect; weapon: Weapon }
  | { type: 'ACCUSE'; suspect: Suspect; weapon: Weapon; room: Room }
  | { type: 'END_TURN' }
  | { type: 'NOTE'; player: number; card: CardName; mark: NoteMark };

function emptyNotes(): Record<CardName, NoteMark> {
  return Object.fromEntries(ALL_CARDS.map(c => [c, ''])) as Record<CardName, NoteMark>;
}

export function createGame(setups: PlayerSetup[], seed: number = Date.now()): GameState {
  if (setups.length < 3 || setups.length > 6) throw new Error('3 bis 6 Spieler erforderlich');
  const rng = new SeededRNG(seed % 2147483646 || 1);
  const suspect = SUSPECTS[rng.nextInt(SUSPECTS.length)];
  const weapon = WEAPONS[rng.nextInt(WEAPONS.length)];
  const room = ROOMS[rng.nextInt(ROOMS.length)];
  const rest = rng.shuffle(ALL_CARDS.filter(c => c !== suspect && c !== weapon && c !== room));

  const players: Player[] = setups.map(s => ({ ...s, hand: [], location: { kind: 'start' }, eliminated: false }));
  rest.forEach((card, i) => players[i % players.length].hand.push(card));

  const notes = players.map(p => {
    const n = emptyNotes();
    p.hand.forEach(c => (n[c] = 'x'));
    return n;
  });

  // Fräulein Gloria beginnt, sonst Reihenfolge der Figuren
  const order = players
    .map((p, i) => ({ i, o: SUSPECTS.indexOf(p.suspect) }))
    .sort((a, b) => (a.o === 1 ? -1 : b.o === 1 ? 1 : a.o - b.o));

  return {
    seed,
    rngState: rng.getSeed(),
    players,
    solution: { suspect, weapon, room },
    current: order[0].i,
    phase: 'turn',
    roll: null,
    turnStartRoom: null,
    summoned: players.map(() => false),
    suggestions: [],
    notes,
    log: [{ text: `Das Spiel beginnt. ${players[order[0].i].name} ist am Zug.` }],
    winner: null,
    turnCount: 0,
  };
}

export function positionOf(loc: Location): [number, number] {
  if (loc.kind === 'room') return ROOM_POS[loc.room];
  if (loc.kind === 'start') return START_POS;
  return loc.from;
}

export function currentRoom(state: GameState, i: number = state.current): Room | null {
  const loc = state.players[i].location;
  return loc.kind === 'room' ? loc.room : null;
}

/** Restschritte bis zum Zielraum */
export function distanceTo(state: GameState, i: number, target: Room): number {
  const loc = state.players[i].location;
  if (loc.kind === 'corridor' && loc.target === target) return loc.remaining;
  if (loc.kind === 'room' && loc.room === target) return 0;
  return stepsBetween(positionOf(loc), ROOM_POS[target]);
}

export function canSuggest(state: GameState): boolean {
  if (state.phase === 'gameover' || state.phase === 'suggested') return false;
  const room = currentRoom(state);
  if (!room) return false;
  if (state.phase === 'moved') return true;
  // Zu Beginn des Zuges nur, wenn man durch einen Verdacht hergeholt wurde
  return state.phase === 'turn' && state.summoned[state.current];
}

export function canUsePassage(state: GameState): boolean {
  const room = currentRoom(state);
  return state.phase === 'turn' && !!room && !!SECRET_PASSAGES[room];
}

export function activePlayers(state: GameState): number[] {
  return state.players.map((_, i) => i).filter(i => !state.players[i].eliminated);
}

function clone(state: GameState): GameState {
  return structuredClone(state);
}

function nextActive(state: GameState, from: number): number {
  const n = state.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!state.players[i].eliminated) return i;
  }
  return from;
}

/** Wählt eine Karte zum Zeigen: bevorzugt eine, die der Fragende schon gesehen hat */
function chooseShown(state: GameState, shower: number, asker: number, options: CardName[]): CardName {
  const seen = state.suggestions.filter(s => s.by === asker && s.shownBy === shower && s.shownCard);
  const repeat = options.find(o => seen.some(s => s.shownCard === o));
  return repeat ?? options[0];
}

export function reduce(prev: GameState, action: Action): GameState {
  if (action.type === 'NOTE') {
    const s = clone(prev);
    s.notes[action.player][action.card] = action.mark;
    return s;
  }
  if (prev.phase === 'gameover') return prev;
  const s = clone(prev);
  const me = s.players[s.current];
  const rng = new SeededRNG(s.rngState);

  switch (action.type) {
    case 'ROLL': {
      if (s.phase !== 'turn') return prev;
      const d1 = rng.nextInt(6) + 1;
      const d2 = rng.nextInt(6) + 1;
      s.roll = [d1, d2];
      const total = d1 + d2;
      const dist = distanceTo(s, s.current, action.target);
      if (total >= dist) {
        me.location = { kind: 'room', room: action.target };
        s.phase = 'moved';
        s.log.push({ text: `${me.name} würfelt ${total} und betritt ${artikel(action.target)}.` });
      } else {
        const from = positionOf(me.location);
        me.location = { kind: 'corridor', target: action.target, remaining: dist - total, from };
        s.phase = 'suggested'; // kein Verdacht möglich, nur Anklage oder Zugende
        s.log.push({
          text: `${me.name} würfelt ${total} und ist auf dem Weg ${richtung(action.target)} (noch ${dist - total} Felder).`,
        });
      }
      break;
    }
    case 'SECRET_PASSAGE': {
      const room = currentRoom(s);
      const dest = room ? SECRET_PASSAGES[room] : undefined;
      if (s.phase !== 'turn' || !dest) return prev;
      me.location = { kind: 'room', room: dest };
      s.phase = 'moved';
      s.log.push({ text: `${me.name} nimmt den Geheimgang ${richtung(dest)}.` });
      break;
    }
    case 'STAY': {
      if (!canSuggest(s) || s.phase !== 'turn') return prev;
      s.phase = 'moved';
      break;
    }
    case 'SUGGEST': {
      if (!canSuggest(s)) return prev;
      const room = currentRoom(s)!;
      // Verdächtigte Figur in den Raum holen
      s.players.forEach((p, i) => {
        if (p.suspect === action.suspect && i !== s.current) {
          p.location = { kind: 'room', room };
          s.summoned[i] = true;
        }
      });
      const sug: Suggestion = {
        by: s.current,
        suspect: action.suspect,
        weapon: action.weapon,
        room,
        passed: [],
        shownBy: null,
        shownCard: null,
      };
      s.log.push({ text: `${me.name} verdächtigt ${action.suspect} mit ${dativ(action.weapon)} ${inRaum(room)}.` });
      const n = s.players.length;
      for (let k = 1; k < n; k++) {
        const i = (s.current + k) % n;
        const p = s.players[i];
        const matches = p.hand.filter(c => c === action.suspect || c === action.weapon || c === room);
        if (matches.length === 0) {
          sug.passed.push(i);
          continue;
        }
        const card = chooseShown(s, i, s.current, matches);
        sug.shownBy = i;
        sug.shownCard = card;
        s.log.push({ text: `${p.name} zeigt ${me.name} eine Karte.` });
        s.log.push({ text: `${p.name} zeigt dir: ${card}`, privateFor: s.current });
        if (s.notes[s.current][card] !== 'x') s.notes[s.current][card] = 'x';
        break;
      }
      if (sug.shownBy === null) s.log.push({ text: 'Niemand kann den Verdacht widerlegen!' });
      s.suggestions.push(sug);
      s.summoned[s.current] = false;
      s.phase = 'suggested';
      break;
    }
    case 'ACCUSE': {
      const ok =
        action.suspect === s.solution.suspect &&
        action.weapon === s.solution.weapon &&
        action.room === s.solution.room;
      s.log.push({
        text: `${me.name} klagt an: ${action.suspect}, ${dativ(action.weapon)}, ${inRaum(action.room)}.`,
      });
      if (ok) {
        s.phase = 'gameover';
        s.winner = s.current;
        s.log.push({ text: `Richtig! ${me.name} hat den Fall gelöst.` });
      } else {
        me.eliminated = true;
        s.log.push({ text: `Falsch! ${me.name} scheidet aus, zeigt aber weiter Karten.` });
        const rest = activePlayers(s);
        if (rest.length === 0) {
          s.phase = 'gameover';
          s.log.push({ text: 'Alle Anklagen waren falsch. Niemand gewinnt.' });
        } else if (rest.length === 1) {
          s.phase = 'gameover';
          s.winner = rest[0];
          s.log.push({ text: `${s.players[rest[0]].name} bleibt als Letzte:r übrig und gewinnt.` });
        } else {
          return advance(s, rng);
        }
      }
      break;
    }
    case 'END_TURN': {
      return advance(s, rng);
    }
  }
  s.rngState = rng.getSeed();
  return s;
}

function advance(s: GameState, rng: SeededRNG): GameState {
  s.summoned[s.current] = false;
  s.current = nextActive(s, s.current);
  s.phase = 'turn';
  s.roll = null;
  s.turnStartRoom = currentRoom(s);
  s.turnCount++;
  s.rngState = rng.getSeed();
  s.log.push({ text: `${s.players[s.current].name} ist am Zug.` });
  return s;
}

// Sprachhelfer
const ROOM_ART: Record<Room, string> = {
  Küche: 'die Küche',
  Ballsaal: 'den Ballsaal',
  Wintergarten: 'den Wintergarten',
  Speisezimmer: 'das Speisezimmer',
  Billardzimmer: 'das Billardzimmer',
  Bibliothek: 'die Bibliothek',
  Salon: 'den Salon',
  Halle: 'die Halle',
  Arbeitszimmer: 'das Arbeitszimmer',
};
export function artikel(r: Room): string {
  return ROOM_ART[r];
}
export function richtung(r: Room): string {
  const f = ['Küche', 'Bibliothek', 'Halle'].includes(r);
  return `${f ? 'zur' : 'zum'} ${r}`;
}
export function inRaum(r: Room): string {
  const f = ['Küche', 'Bibliothek', 'Halle'].includes(r);
  return `${f ? 'in der' : 'im'} ${r}`;
}
export function dativ(w: Weapon): string {
  const f = ['Pistole', 'Rohrzange'].includes(w);
  return `${f ? 'der' : 'dem'} ${w}`;
}
