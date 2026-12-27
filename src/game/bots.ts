// Bots: Easy, Medium, Hard – sehen nur Informationen, die ihnen auch zustehen
import { ALL_CARDS, ROOMS, SECRET_PASSAGES, SUSPECTS, WEAPONS, type CardName, type Room } from './data';
import { SeededRNG } from '../engine/rng';
import {
  canSuggest,
  canUsePassage,
  currentRoom,
  distanceTo,
  type Action,
  type Difficulty,
  type GameState,
} from './game';

/** true = hält Karte, false = hält sie nicht, undefined = unbekannt. Index players.length = Umschlag */
export type Knowledge = (boolean | undefined)[][];

export function deduce(state: GameState, me: number, level: Difficulty): Knowledge {
  const n = state.players.length;
  const SOL = n;
  const idx = new Map(ALL_CARDS.map((c, i) => [c, i]));
  const k: Knowledge = Array.from({ length: n + 1 }, () => ALL_CARDS.map(() => undefined));

  const set = (h: number, c: CardName, v: boolean): boolean => {
    const ci = idx.get(c)!;
    if (k[h][ci] === v) return false;
    k[h][ci] = v;
    return true;
  };

  // Eigene Hand ist vollständig bekannt
  ALL_CARDS.forEach(c => set(me, c, state.players[me].hand.includes(c)));
  // Gezeigte Karten
  state.suggestions.forEach(s => {
    if (s.by === me && s.shownBy !== null && s.shownCard) set(s.shownBy, s.shownCard, true);
  });

  // Wer nicht widerlegen konnte, hat keine der drei Karten
  state.suggestions.forEach(s => s.passed.forEach(p => [s.suspect, s.weapon, s.room].forEach(c => set(p, c, false))));

  let changed = true;
  let guard = 0;
  while (changed && guard++ < 50) {
    changed = false;
    // Jede Karte hat genau einen Halter
    ALL_CARDS.forEach(c => {
      const ci = idx.get(c)!;
      const holder = k.findIndex(row => row[ci] === true);
      if (holder >= 0) {
        k.forEach((_, h) => {
          if (h !== holder) changed = set(h, c, false) || changed;
        });
      } else {
        const open = k.map((row, h) => (row[ci] === false ? -1 : h)).filter(h => h >= 0);
        if (open.length === 1) changed = set(open[0], c, true) || changed;
      }
    });
    // Umschlag: genau eine Karte pro Kategorie
    for (const group of [SUSPECTS, WEAPONS, ROOMS] as readonly (readonly CardName[])[]) {
      const inSol = group.filter(c => k[SOL][idx.get(c)!] === true);
      if (inSol.length === 1) group.forEach(c => c !== inSol[0] && (changed = set(SOL, c, false) || changed));
      const open = group.filter(c => k[SOL][idx.get(c)!] !== false);
      if (open.length === 1) changed = set(SOL, open[0], true) || changed;
    }
    if (level === 'hard') {
      // "Hat eine dieser drei Karten"
      state.suggestions.forEach(s => {
        if (s.shownBy === null || (s.by === me && s.shownCard)) return;
        const opts = [s.suspect, s.weapon, s.room].filter(c => k[s.shownBy!][idx.get(c)!] !== false);
        if (opts.length === 1) changed = set(s.shownBy, opts[0], true) || changed;
      });
      // Handgröße
      state.players.forEach((p, h) => {
        const yes = k[h].filter(v => v === true).length;
        const unk = k[h].filter(v => v === undefined).length;
        if (yes === p.hand.length && unk > 0) {
          ALL_CARDS.forEach(c => k[h][idx.get(c)!] === undefined && (changed = set(h, c, false) || changed));
        } else if (yes + unk === p.hand.length && unk > 0) {
          ALL_CARDS.forEach(c => k[h][idx.get(c)!] === undefined && (changed = set(h, c, true) || changed));
        }
      });
    }
  }
  return k;
}

export function candidates(state: GameState, k: Knowledge) {
  const SOL = state.players.length;
  const open = (c: CardName) => k[SOL][ALL_CARDS.indexOf(c)] !== false;
  return {
    suspects: SUSPECTS.filter(open),
    weapons: WEAPONS.filter(open),
    rooms: ROOMS.filter(open),
  };
}

function pick<T>(rng: SeededRNG, arr: readonly T[]): T {
  return arr[rng.nextInt(arr.length)];
}

/** Karte, über die am wenigsten bekannt ist (für gezieltere Verdächtigungen) */
function mostUnknown<T extends CardName>(k: Knowledge, list: readonly T[], rng: SeededRNG): T {
  const score = (c: CardName) => k.filter(row => row[ALL_CARDS.indexOf(c)] === undefined).length;
  const best = Math.max(...list.map(score));
  return pick(rng, list.filter(c => score(c) === best));
}

export function botAction(state: GameState): Action {
  const me = state.current;
  const level = state.players[me].bot ?? 'medium';
  const rng = new SeededRNG((state.rngState ^ (me * 7919 + state.turnCount)) % 2147483646 || 1);
  const k = deduce(state, me, level);
  const cand = candidates(state, k);
  const solved = cand.suspects.length === 1 && cand.weapons.length === 1 && cand.rooms.length === 1;

  if (solved) {
    return { type: 'ACCUSE', suspect: cand.suspects[0], weapon: cand.weapons[0], room: cand.rooms[0] };
  }

  const room = currentRoom(state);

  if (canSuggest(state)) {
    const roomUseful = level === 'easy' || (room !== null && cand.rooms.includes(room)) || cand.rooms.length <= 1;
    if (state.phase === 'moved' || roomUseful) {
      if (state.phase === 'turn') return { type: 'STAY' };
      const suspect = level === 'easy' ? pick(rng, SUSPECTS) : level === 'hard' ? mostUnknown(k, cand.suspects, rng) : pick(rng, cand.suspects);
      const weapon = level === 'easy' ? pick(rng, WEAPONS) : level === 'hard' ? mostUnknown(k, cand.weapons, rng) : pick(rng, cand.weapons);
      return { type: 'SUGGEST', suspect, weapon };
    }
  }

  if (state.phase === 'turn') {
    const loc = state.players[me].location;
    if (loc.kind === 'corridor') return { type: 'ROLL', target: loc.target };

    const targets: Room[] = (level === 'easy' ? [...ROOMS] : cand.rooms.length > 1 ? cand.rooms : [...ROOMS]).filter(
      r => r !== room,
    );
    if (canUsePassage(state) && room) {
      const dest = SECRET_PASSAGES[room]!;
      if (level !== 'easy' && targets.includes(dest)) return { type: 'SECRET_PASSAGE' };
    }
    const list = targets.length ? targets : ROOMS.filter(r => r !== room);
    if (level === 'easy') return { type: 'ROLL', target: pick(rng, list) };
    const best = Math.min(...list.map(r => distanceTo(state, me, r)));
    return { type: 'ROLL', target: pick(rng, list.filter(r => distanceTo(state, me, r) === best)) };
  }

  return { type: 'END_TURN' };
}

