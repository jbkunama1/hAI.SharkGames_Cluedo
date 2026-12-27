import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ROOMS,
  ROOM_POS,
  SECRET_PASSAGES,
  START_POS,
  SUSPECTS,
  SUSPECT_COLORS,
  WEAPONS,
  botAction,
  canSuggest,
  canUsePassage,
  createGame,
  currentRoom,
  distanceTo,
  inRaum,
  reduce,
  type Action,
  type CardName,
  type Difficulty,
  type GameState,
  type NoteMark,
  type PlayerSetup,
  type Room,
  type Suspect,
  type Weapon,
} from '../../game';

const SAVE_KEY = 'cluedo-save-v1';
const BOT_DELAY = 900;

// ---------------------------------------------------------------- Setup

type SeatKind = 'human' | Difficulty | 'off';

function SetupScreen({ onStart, canResume, onResume }: { onStart: (p: PlayerSetup[]) => void; canResume: boolean; onResume: () => void }) {
  const [seats, setSeats] = useState<SeatKind[]>(['human', 'medium', 'medium', 'off', 'off', 'off']);
  const [names, setNames] = useState<string[]>(SUSPECTS.map((_, i) => `Spieler ${i + 1}`));
  const active = seats.filter(s => s !== 'off').length;
  const humans = seats.filter(s => s === 'human').length;

  const start = () => {
    const players: PlayerSetup[] = [];
    seats.forEach((s, i) => {
      if (s === 'off') return;
      const suspect = SUSPECTS[i];
      players.push({ suspect, bot: s === 'human' ? null : s, name: s === 'human' ? names[i] || suspect : `${suspect} (Bot)` });
    });
    onStart(players);
  };

  return (
    <div className="panel setup">
      <h2>Neues Spiel</h2>
      <p className="muted">Wähle 3 bis 6 Figuren. Mehrere Menschen spielen abwechselnd am selben Gerät.</p>
      <div className="seats">
        {SUSPECTS.map((s, i) => (
          <div key={s} className={`seat ${seats[i] === 'off' ? 'off' : ''}`}>
            <span className="token" style={{ background: SUSPECT_COLORS[s] }} />
            <span className="seat-name">{s}</span>
            <select
              value={seats[i]}
              aria-label={`Belegung ${s}`}
              onChange={e => setSeats(seats.map((v, j) => (j === i ? (e.target.value as SeatKind) : v)))}
            >
              <option value="off">nicht dabei</option>
              <option value="human">Mensch</option>
              <option value="easy">Bot leicht</option>
              <option value="medium">Bot mittel</option>
              <option value="hard">Bot schwer</option>
            </select>
            {seats[i] === 'human' && (
              <input
                value={names[i]}
                maxLength={16}
                aria-label={`Name ${s}`}
                onChange={e => setNames(names.map((v, j) => (j === i ? e.target.value : v)))}
              />
            )}
          </div>
        ))}
      </div>
      {(active < 3 || active > 6) && <p className="warn">Bitte 3 bis 6 Figuren auswählen.</p>}
      {humans === 0 && active >= 3 && <p className="muted">Nur Bots: Du schaust zu.</p>}
      <div className="row">
        <button className="btn primary" disabled={active < 3} onClick={start}>
          Spiel starten
        </button>
        {canResume && (
          <button className="btn" onClick={onResume}>
            Gespeichertes Spiel fortsetzen
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Brett

function BoardView({ state, viewer, onPick, target }: { state: GameState; viewer: number; onPick: (r: Room) => void; target: Room | null }) {
  const myTurn = state.current === viewer && state.phase === 'turn' && !state.players[viewer].bot;
  const here = currentRoom(state);
  const tokensAt = (r: Room | 'start') =>
    state.players
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => (r === 'start' ? p.location.kind !== 'room' : p.location.kind === 'room' && p.location.room === r));

  const cell = (col: number, row: number) => {
    const room = ROOMS.find(r => ROOM_POS[r][0] === col && ROOM_POS[r][1] === row);
    if (col === START_POS[0] && row === START_POS[1]) {
      return (
        <div key="start" className="cell stairs">
          <span className="room-name">Treppenhaus &amp; Flure</span>
          <div className="tokens">
            {tokensAt('start').map(({ p, i }) => (
              <span
                key={i}
                className={`token ${i === state.current ? 'active' : ''}`}
                style={{ background: SUSPECT_COLORS[p.suspect] }}
                title={
                  p.name +
                  (p.location.kind === 'corridor' ? ` – unterwegs zum Raum ${p.location.target}, noch ${p.location.remaining} Felder` : '')
                }
              />
            ))}
          </div>
        </div>
      );
    }
    if (!room) return <div key={`${col}-${row}`} className="cell empty" />;
    const dist = distanceTo(state, viewer, room);
    const selectable = myTurn && room !== here && state.players[viewer].location.kind !== 'corridor';
    return (
      <button
        key={room}
        className={`cell room ${here === room && state.current === viewer ? 'here' : ''} ${target === room ? 'target' : ''}`}
        disabled={!selectable}
        onClick={() => onPick(room)}
        aria-label={`${room}${selectable ? `, ${dist} Felder entfernt` : ''}`}
      >
        <span className="room-name">{room}</span>
        {SECRET_PASSAGES[room] && <span className="passage" title={`Geheimgang zum Raum ${SECRET_PASSAGES[room]}`}>⇄ {SECRET_PASSAGES[room]}</span>}
        {selectable && <span className="dist">{dist} Felder</span>}
        <div className="tokens">
          {tokensAt(room).map(({ p, i }) => (
            <span
              key={i}
              className={`token ${i === state.current ? 'active' : ''}`}
              style={{ background: SUSPECT_COLORS[p.suspect] }}
              title={p.name}
            />
          ))}
        </div>
      </button>
    );
  };

  const cells = [];
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) cells.push(cell(col, row));
  return <div className="board">{cells}</div>;
}

// ---------------------------------------------------------------- Notizblock

const MARKS: NoteMark[] = ['', 'x', '?', 'ok'];
const MARK_LABEL: Record<NoteMark, string> = { '': '·', x: '✗', '?': '?', ok: '✓' };

function Notebook({ state, viewer, onMark }: { state: GameState; viewer: number; onMark: (c: CardName, m: NoteMark) => void }) {
  const notes = state.notes[viewer];
  const hand = state.players[viewer].hand;
  const group = (title: string, list: readonly CardName[]) => (
    <div className="nb-group">
      <h4>{title}</h4>
      {list.map(c => (
        <button
          key={c}
          className={`nb-row mark-${notes[c] || 'none'} ${hand.includes(c) ? 'own' : ''}`}
          onClick={() => onMark(c, MARKS[(MARKS.indexOf(notes[c]) + 1) % MARKS.length])}
          title="Tippen: ✗ ausgeschlossen, ? Verdacht, ✓ Lösung"
        >
          <span className="nb-mark">{MARK_LABEL[notes[c]]}</span>
          <span>{c}</span>
          {hand.includes(c) && <span className="nb-own">Hand</span>}
        </button>
      ))}
    </div>
  );
  return (
    <div className="panel notebook">
      <h3>Notizblock von {state.players[viewer].name}</h3>
      <div className="nb-grid">
        {group('Wer?', SUSPECTS)}
        {group('Womit?', WEAPONS)}
        {group('Wo?', ROOMS)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Aktionen

function Controls({ state, viewer, dispatch, target, setTarget }: {
  state: GameState;
  viewer: number;
  dispatch: (a: Action) => void;
  target: Room | null;
  setTarget: (r: Room | null) => void;
}) {
  const me = state.players[state.current];
  const [suspect, setSuspect] = useState<Suspect>(SUSPECTS[0]);
  const [weapon, setWeapon] = useState<Weapon>(WEAPONS[0]);
  const [accRoom, setAccRoom] = useState<Room>(ROOMS[0]);
  const [accusing, setAccusing] = useState(false);

  if (state.phase === 'gameover') return null;
  if (me.bot || state.current !== viewer) {
    return (
      <div className="panel controls">
        <p>
          <span className="token" style={{ background: SUSPECT_COLORS[me.suspect] }} /> {me.name} ist am Zug …
        </p>
      </div>
    );
  }

  const room = currentRoom(state);
  const loc = me.location;
  const suggestable = canSuggest(state);
  const pick = (
    <>
      <label>
        Wer?
        <select value={suspect} onChange={e => setSuspect(e.target.value as Suspect)}>
          {SUSPECTS.map(s => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label>
        Womit?
        <select value={weapon} onChange={e => setWeapon(e.target.value as Weapon)}>
          {WEAPONS.map(w => <option key={w}>{w}</option>)}
        </select>
      </label>
    </>
  );

  return (
    <div className="panel controls">
      <h3>Dein Zug, {me.name}</h3>
      {state.roll && (
        <p className="dice-row" aria-live="polite">
          <span className="die">{state.roll[0]}</span>
          <span className="die">{state.roll[1]}</span>
          <span className="muted">= {state.roll[0] + state.roll[1]}</span>
        </p>
      )}

      {state.phase === 'turn' && (
        <div className="stack">
          {loc.kind === 'corridor' ? (
            <button className="btn primary" onClick={() => dispatch({ type: 'ROLL', target: loc.target })}>
              Würfeln und weiter zum Raum {loc.target} ({loc.remaining} Felder)
            </button>
          ) : (
            <>
              <p className="muted">Tippe auf dem Brett einen Raum als Ziel an und würfle dann.</p>
              <button className="btn primary" disabled={!target} onClick={() => { if (target) { dispatch({ type: 'ROLL', target }); setTarget(null); } }}>
                {target ? `Würfeln (Ziel: ${target}, ${distanceTo(state, state.current, target)} Felder)` : 'Erst Zielraum wählen'}
              </button>
            </>
          )}
          {canUsePassage(state) && room && (
            <button className="btn" onClick={() => dispatch({ type: 'SECRET_PASSAGE' })}>
              Geheimgang zum Raum {SECRET_PASSAGES[room]}
            </button>
          )}
          {suggestable && (
            <button className="btn" onClick={() => dispatch({ type: 'STAY' })}>
              Hierbleiben und verdächtigen ({room})
            </button>
          )}
        </div>
      )}

      {state.phase === 'moved' && suggestable && room && (
        <div className="stack">
          <p>Verdacht {inRaum(room)}:</p>
          <div className="row wrap">{pick}</div>
          <button className="btn primary" onClick={() => dispatch({ type: 'SUGGEST', suspect, weapon })}>
            Verdacht äußern
          </button>
          <button className="btn" onClick={() => dispatch({ type: 'END_TURN' })}>
            Ohne Verdacht beenden
          </button>
        </div>
      )}

      {state.phase === 'suggested' && (
        <button className="btn primary" onClick={() => dispatch({ type: 'END_TURN' })}>
          Zug beenden
        </button>
      )}

      <hr />
      {!accusing ? (
        <button className="btn danger" onClick={() => setAccusing(true)}>
          Anklage erheben …
        </button>
      ) : (
        <div className="stack accuse">
          <p className="warn">Achtung: Ist die Anklage falsch, scheidest du aus.</p>
          <div className="row wrap">
            {pick}
            <label>
              Wo?
              <select value={accRoom} onChange={e => setAccRoom(e.target.value as Room)}>
                {ROOMS.map(r => <option key={r}>{r}</option>)}
              </select>
            </label>
          </div>
          <div className="row">
            <button className="btn danger" onClick={() => { setAccusing(false); dispatch({ type: 'ACCUSE', suspect, weapon, room: accRoom }); }}>
              Anklagen
            </button>
            <button className="btn" onClick={() => setAccusing(false)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Seite

function loadSave(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}

export const GamePage = () => {
  const [game, setGame] = useState<GameState | null>(null);
  const [target, setTarget] = useState<Room | null>(null);
  const [handoffDone, setHandoffDone] = useState<number>(-1);
  const [showRules, setShowRules] = useState(false);
  const lastHuman = useRef(0);
  const saved = useMemo(loadSave, [game === null]);

  const humans = game ? game.players.map((p, i) => (p.bot ? -1 : i)).filter(i => i >= 0) : [];
  if (game && !game.players[game.current].bot) lastHuman.current = game.current;
  const viewer = game ? (game.players[game.current].bot ? (humans.includes(lastHuman.current) ? lastHuman.current : humans[0] ?? 0) : game.current) : 0;
  const needHandoff = !!game && humans.length > 1 && !game.players[game.current].bot && game.phase !== 'gameover' && handoffDone !== game.turnCount;

  const dispatch = (a: Action) => setGame(g => (g ? reduce(g, a) : g));

  // Bots ziehen automatisch
  useEffect(() => {
    if (!game || game.phase === 'gameover' || !game.players[game.current].bot) return;
    const t = setTimeout(() => setGame(g => (g && g.players[g.current].bot ? reduce(g, botAction(g)) : g)), BOT_DELAY);
    return () => clearTimeout(t);
  }, [game]);

  // Spielstand speichern
  useEffect(() => {
    if (!game) return;
    if (game.phase === 'gameover') localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, JSON.stringify(game));
  }, [game]);

  if (!game) {
    return (
      <SetupScreen
        onStart={p => { setGame(createGame(p, Date.now())); setHandoffDone(-1); }}
        canResume={!!saved}
        onResume={() => saved && setGame(saved)}
      />
    );
  }

  const log = game.log.filter(l => l.privateFor === undefined || (l.privateFor === viewer && !needHandoff)).slice(-40).reverse();
  const sol = game.solution;

  return (
    <div className="game">
      <div className="toolbar">
        <button className="btn small" onClick={() => setShowRules(true)}>Regeln</button>
        <button className="btn small" onClick={() => { if (confirm('Spiel wirklich abbrechen?')) { localStorage.removeItem(SAVE_KEY); setGame(null); } }}>
          Neues Spiel
        </button>
      </div>

      {needHandoff ? (
        <div className="panel handoff">
          <h2>Gerät weitergeben</h2>
          <p>
            <span className="token" style={{ background: SUSPECT_COLORS[game.players[game.current].suspect] }} /> {game.players[game.current].name} ist dran.
            Alle anderen schauen bitte weg.
          </p>
          <button className="btn primary" onClick={() => setHandoffDone(game.turnCount)}>Ich bin {game.players[game.current].name} – los geht's</button>
        </div>
      ) : (
        <>
          {game.phase === 'gameover' && (
            <div className="panel result">
              <h2>{game.winner !== null ? `${game.players[game.winner].name} gewinnt!` : 'Niemand hat den Fall gelöst.'}</h2>
              <p>Die Lösung: {sol.suspect} mit {sol.weapon} {inRaum(sol.room)}.</p>
              <button className="btn primary" onClick={() => setGame(null)}>Neues Spiel</button>
            </div>
          )}
          <div className="layout">
            <div className="col">
              <BoardView state={game} viewer={viewer} onPick={setTarget} target={target} />
              <Controls state={game} viewer={viewer} dispatch={dispatch} target={target} setTarget={setTarget} />
            </div>
            <div className="col">
              <div className="panel hand">
                <h3>Deine Karten</h3>
                <div className="cards">
                  {game.players[viewer].hand.map(c => <span key={c} className="card">{c}</span>)}
                </div>
              </div>
              <Notebook state={game} viewer={viewer} onMark={(card, mark) => dispatch({ type: 'NOTE', player: viewer, card, mark })} />
            </div>
          </div>
        </>
      )}

      <div className="panel log" aria-live="polite">
        <h3>Spielverlauf</h3>
        <ul>
          {log.map((l, i) => <li key={i} className={l.privateFor !== undefined ? 'private' : ''}>{l.text}</li>)}
        </ul>
      </div>

      <div className="panel players">
        {game.players.map((p, i) => (
          <span key={i} className={`chip ${i === game.current ? 'active' : ''} ${p.eliminated ? 'out' : ''}`}>
            <span className="token" style={{ background: SUSPECT_COLORS[p.suspect] }} /> {p.name} · {p.hand.length} Karten
          </span>
        ))}
      </div>

      {showRules && (
        <div className="rule-overlay" role="dialog" aria-modal="true">
          <div className="panel">
            <h3>So wird gespielt</h3>
            <ul>
              <li>Im Umschlag liegen ein Täter, eine Waffe und ein Raum. Finde alle drei.</li>
              <li>Wähle einen Zielraum und würfle mit zwei Würfeln. Reicht die Zahl nicht, bist du im Flur unterwegs.</li>
              <li>Im Raum äußerst du einen Verdacht. Wer im Uhrzeigersinn eine passende Karte hat, zeigt dir genau eine.</li>
              <li>Geheimgänge verbinden Küche ↔ Arbeitszimmer und Wintergarten ↔ Salon.</li>
              <li>Wirst du durch einen Verdacht in einen Raum geholt, darfst du dort im nächsten Zug ohne Würfeln verdächtigen.</li>
              <li>Eine Anklage ist jederzeit im eigenen Zug möglich. Ist sie falsch, scheidest du aus, zeigst aber weiter Karten.</li>
              <li>Notizblock: tippen wechselt zwischen ✗ (ausgeschlossen), ? (Verdacht) und ✓ (Lösung).</li>
            </ul>
            <button className="btn primary" onClick={() => setShowRules(false)}>Schließen</button>
          </div>
        </div>
      )}
    </div>
  );
};
