// Engine core logic
// @ts-nocheck
import { SeededRNG } from './rng';
import type { GameState, Action, CaseFile, BoardState, Player } from './types';
import { getRandomBotAction, getHeuristicBotAction, getMCTSBotAction } from '../bots';

// Initialize game with seed
export class CluedoEngine {
  public state: GameState;
  private rng: SeededRNG;

  constructor(seed: number = Date.now()) {
    this.rng = SeededRNG.createFromSeed(seed);
    this.state = this.initializeGame();
  }

  private initializeGame(): GameState {
    const characters = [
      'Colonel Mustard',
      'Miss Scarlet',
      'Mr. Green',
      'Mrs. White',
      'Professor Plum',
      'Mrs. Peacock'
    ];

    const weapons = [
      'Rope',
      'Lead Pipe',
      'Knife',
      'Wrench',
      'Candlestick',
      'Pistol'
    ];

    const rooms = [
      'Kitchen',
      'Conservatory',
      'Bathroom',
      'Study',
      'Hall',
      'Lounge',
      'Dining Room',
      'Library',
      'Bedroom'
    ];

    const clueCardNames = [
      'Colonel Mustard',
      'Miss Scarlet',
      'Mr. Green',
      'Mrs. White',
      'Professor Plum',
      'Mrs. Peacock',
      'Rope',
      'Lead Pipe',
      'Knife',
      'Wrench',
      'Candlestick',
      'Pistol',
      'Kitchen',
      'Conservatory',
      'Bathroom',
      'Study',
      'Hall',
      'Lounge',
      'Dining Room',
      'Library',
      'Bedroom',
      'Reception',
      'Spa',
      'Ballroom',
      'Hallway',
      'Closet',
      'Dressing Room',
      'Office',
      'Pantry'
    ];

    const caseFile: CaseFile = {
      character: characters[0],
      weapon: weapons[0],
      room: rooms[0]
    };

    // Character cards (type 'character')
    const charCards = characters.map(name => ({ type: 'character' as const, name }));
    // Weapon cards (type 'weapon')
    const weaponCards = weapons.map(name => ({ type: 'weapon' as const, name }));
    // Room cards (type 'room')
    const roomCards = rooms.map(name => ({ type: 'room' as const, name }));
    // Clue cards (type 'clue')
    const clueCards = clueCardNames.map(name => ({ type: 'clue' as const, name }));

    const deck = {
      characters: charCards,
      weapons: weaponCards,
      rooms: roomCards,
      clue: clueCards
    };

    const board: BoardState = {
      rooms: [...rooms],
      connections: new Map(),
      secretPassages: new Map(),
      startSpaces: new Map()
    };

    board.connections.set('Kitchen', ['Hall', 'Dining Room']);
    board.connections.set('Conservatory', ['Lounge', 'Hall']);
    board.connections.set('Bathroom', ['Study', 'Lounge']);
    board.connections.set('Study', ['Hall', 'Bedroom']);
    board.connections.set('Hall', ['Kitchen', 'Study', 'Lounge', 'Dining Room']);
    board.connections.set('Lounge', ['Conservatory', 'Hall', 'Dining Room']);
    board.connections.set('Dining Room', ['Hall', 'Lounge', 'Bedroom']);
    board.connections.set('Bedroom', ['Hall', 'Study']);
    board.connections.set('Library', ['Hall', 'Bedroom']);

    board.secretPassages.set('Kitchen', 'Study');
    board.secretPassages.set('Conservatory', 'Lounge');
    board.secretPassages.set('Hall', 'Ballroom');

    for (let i = 0; i < 6; i++) {
      board.startSpaces.set('player_' + i, ['Hall', 'Kitchen'][i % 2]);
    }

    return {
      phase: 'ROLL',
      currentPlayer: 0,
      players: [],
      deck,
      caseFile,
      board,
      turnCount: 0,
      rollResult: null
    };
  }

  rollDice() {
    const roll = this.rng.nextInt(6) + 1;
    const icons = this.rng.nextInt(2);
    return { type: 'ROLL_DICE' as const, roll, icons };
  }

  moveToken(steps: number) {
    return { type: 'MOVE_TOKEN' as const, steps };
  }

  makeSuggestion(character: string, weapon: string, room: string) {
    return { type: 'MAKE_SUGGESTION' as const, character, weapon, room };
  }

  makeAccusation(character: string, weapon: string, room: string) {
    return { type: 'MAKE_ACCUSATION' as const, character, weapon, room };
  }

  nextTurn(skip?: boolean) {
    return { type: 'NEXT_TURN' as const, skip };
  }

  getCurrentPlayer() {
    return this.state.players[this.state.currentPlayer];
  }

  getLegalActions(): Action[] {
    const state = this.state;
    const player = state.players[state.currentPlayer];
    const actions: Action[] = [];

    // Roll dice if in ROLL phase
    if (state.phase === 'ROLL') {
      actions.push(this.rollDice());
    }

    // Move token if in MOVE phase
    if (state.phase === 'MOVE') {
      actions.push(this.moveToken(state.rollResult || 0));
    }

    // Make suggestion if in SUGGEST phase and player exists and in room
    if (state.phase === 'SUGGEST' && player && this.isInRoom(state.currentPlayer)) {
      actions.push(this.makeSuggestion(
        player.name || 'Unknown',
        this.getPlayerHand(player.id)[0]?.name || '',
        this.getCurrentRoom(player.id)
      ));
    }

    // Make accusation if in ACCUSE phase and player exists
    if (state.phase === 'ACCUSE' && player) {
      actions.push(this.makeAccusation(
        player.name || 'Unknown',
        this.getPlayerHand(player.id)[0]?.name || '',
        this.getCurrentRoom(player.id)
      ));
    }

    // Bot actions - if no human player or it's bot's turn
    const isBot = player && player.name?.includes('Bot');
    if (isBot && state.phase === 'MOVE') {
      const legalMoveActions = actions.filter(a => a.type === 'MOVE_TOKEN');
      if (legalMoveActions.length > 0) {
        const difficulty = (player as any)?.difficulty || 'medium';
        let botAction: Action | null = null;
        
        if (difficulty === 'easy') {
          botAction = getRandomBotAction(legalMoveActions);
        } else if (difficulty === 'medium') {
          botAction = getHeuristicBotAction(legalMoveActions, this.state);
        } else if (difficulty === 'hard') {
          botAction = getMCTSBotAction(legalMoveActions, this.state, this.rng);
        }
        
        if (botAction) {
          actions.push(botAction);
        }
      }
    }

    return actions;
  }

  updateState(action: Action) {
    const state = { ...this.state };

    switch (action.type) {
      case 'ROLL_DICE':
        state.rollResult = action.roll;
        state.phase = state.phase === 'ROLL' ? 'MOVE' : 'ROLL';
        break;
      case 'MOVE_TOKEN':
        state.turnCount++;
        state.phase = 'SUGGEST';
        break;
      case 'MAKE_SUGGESTION':
        state.phase = 'MOVE';
        break;
      case 'MAKE_ACCUSATION':
        if (this.isAccusationCorrect(action)) {
          state.phase = 'GAME_OVER';
          state.currentPlayer = -1;
        } else {
          state.phase = 'GAME_OVER';
          state.currentPlayer = -1;
        }
        break;
      case 'NEXT_TURN':
        if (state.players.length > 0) {
          state.currentPlayer = (state.currentPlayer + 1) % state.players.length;
        }
        state.phase = 'ROLL';
        state.rollResult = null;
        break;
    }

    this.state = state;
    return this.state;
  }

  private getPlayerHand(playerId: string) {
    const player = this.state.players.find((p: Player) => p.id === playerId);
    return player ? player.hand : [];
  }

  private getCurrentRoom(playerId: string): string {
    return 'Hall';
  }

  private isInRoom(playerId: number): boolean {
    return true;
  }

  private isAccusationCorrect(action: { character: string; weapon: string; room: string }): boolean {
    return action.character === this.state.caseFile.character &&
           action.weapon === this.state.caseFile.weapon &&
           action.room === this.state.caseFile.room;
  }

  reset(seed: number = Date.now()) {
    this.rng = SeededRNG.createFromSeed(seed);
    this.state = this.initializeGame();
  }

  // Hilfsmethode zum Hinzufügen von Spielern
  addPlayer(name: string, isBot: boolean = false, difficulty: 'easy' | 'medium' | 'hard' = 'medium'): Player {
    const playerId = 'player_' + (this.state.players.length + 1);
    const player: Player = {
      id: playerId,
      name: name,
      hand: [],
      notebook: new Set()
    };
    
    // Wenn Bot, weisen wir Schwierigkeit zu
    if (isBot) {
      ;(player as any).difficulty = difficulty;
    }
    
    // Neues Spieler-Index setzen
    const newState = { ...this.state };
    newState.players = [...(newState.players || []), player];
    // Aktuelle Spielerposition aktualisieren
    newState.currentPlayer = newState.players.length - 1;
    this.state = newState;
    
    return player;
  }
}
