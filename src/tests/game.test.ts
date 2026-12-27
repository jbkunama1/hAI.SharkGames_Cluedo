import { createGame, reduce, botAction, deduce, candidates, ALL_CARDS, type PlayerSetup, type Difficulty } from '../game';

const setup = (bots: (Difficulty | null)[]): PlayerSetup[] =>
  bots.map((bot, i) => ({
    name: `P${i + 1}`,
    suspect: (['Fräulein Gloria', 'Oberst von Gatow', 'Frau Weiß', 'Reverend Grün', 'Baronin von Porz', 'Professor Bloom'] as const)[i],
    bot,
  }));

function play(levels: Difficulty[], seed: number, maxSteps = 5000) {
  let s = createGame(setup(levels), seed);
  let steps = 0;
  while (s.phase !== 'gameover' && steps++ < maxSteps) s = reduce(s, botAction(s));
  return { s, steps };
}

describe('Cluedo-Spiel', () => {
  test('verteilt alle 18 Karten ohne Lösungskarten', () => {
    const s = createGame(setup([null, 'easy', 'hard', 'medium']), 42);
    const dealt = s.players.flatMap(p => p.hand);
    expect(dealt.length).toBe(18);
    expect(new Set(dealt).size).toBe(18);
    for (const c of Object.values(s.solution)) expect(dealt).not.toContain(c);
    expect(new Set([...dealt, ...Object.values(s.solution)]).size).toBe(ALL_CARDS.length);
  });

  test('gleicher Seed ergibt gleiches Spiel', () => {
    const a = createGame(setup([null, 'easy', 'easy']), 7);
    const b = createGame(setup([null, 'easy', 'easy']), 7);
    expect(a.solution).toEqual(b.solution);
    expect(reduce(a, { type: 'ROLL', target: 'Küche' }).roll).toEqual(reduce(b, { type: 'ROLL', target: 'Küche' }).roll);
  });

  test('Verdacht wird vom nächsten passenden Spieler widerlegt', () => {
    let s = createGame(setup([null, null, null]), 3);
    s = { ...s, players: s.players.map((p, i) => (i === s.current ? { ...p, location: { kind: 'room', room: 'Küche' } } : p)), phase: 'moved' };
    const other = (s.current + 1) % 3;
    const card = s.players[other].hand.find(c => ['Leuchter', 'Dolch', 'Heizungsrohr', 'Pistole', 'Seil', 'Rohrzange'].includes(c));
    if (!card) return;
    const next = reduce(s, { type: 'SUGGEST', suspect: s.solution.suspect, weapon: card as never });
    const sug = next.suggestions.at(-1)!;
    expect(sug.shownBy).toBe(other);
    expect(next.notes[s.current][sug.shownCard!]).toBe('x');
  });

  test('falsche Anklage scheidet aus', () => {
    const s = createGame(setup([null, null, null]), 5);
    const wrongRoom = s.solution.room === 'Küche' ? 'Halle' : 'Küche';
    const n = reduce(s, { type: 'ACCUSE', suspect: s.solution.suspect, weapon: s.solution.weapon, room: wrongRoom });
    expect(n.players[s.current].eliminated).toBe(true);
    expect(n.current).not.toBe(s.current);
  });

  test.each(['easy', 'medium', 'hard'] as Difficulty[])('Bot-Partie (%s) endet mit richtiger Lösung', level => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { s } = play([level, level, level, level], seed);
      expect(s.phase).toBe('gameover');
      expect(s.winner).not.toBeNull();
    }
  });

  test('Hard-Bot leitet nie eine falsche Lösung her', () => {
    for (const seed of [11, 12, 13]) {
      let s = createGame(setup(['hard', 'hard', 'hard', 'hard', 'hard']), seed);
      for (let i = 0; i < 400 && s.phase !== 'gameover'; i++) {
        const c = candidates(s, deduce(s, s.current, 'hard'));
        expect(c.suspects).toContain(s.solution.suspect);
        expect(c.weapons).toContain(s.solution.weapon);
        expect(c.rooms).toContain(s.solution.room);
        s = reduce(s, botAction(s));
      }
    }
  });
});
