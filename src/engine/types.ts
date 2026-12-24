// Engine core types

export interface Card {
  type: 'character' | 'weapon' | 'room' | 'clue';
  name: string;
}

export interface Player {
  id: string;
  name: string;
  hand: Card[];
  notebook: Set<string>;
}

export interface CaseFile {
  character: string;
  weapon: string;
  room: string;
}

export interface BoardState {
  rooms: string[];
  connections: Map<string, string[]>;
  secretPassages: Map<string, string>;
  startSpaces: Map<string, string>;
}

export interface GameState {
  phase: 'ROLL' | 'MOVE' | 'SUGGEST' | 'ACCUSE' | 'GAME_OVER';
  currentPlayer: number;
  players: Player[];
  deck: {
    characters: Card[];
    weapons: Card[];
    rooms: Card[];
    clue: Card[];
  };
  caseFile: CaseFile;
  board: BoardState;
  turnCount: number;
  rollResult: number | null;
}

export type Action =
  | { type: 'ROLL_DICE'; roll: number; icons: number }
  | { type: 'MOVE_TOKEN'; steps: number }
  | { type: 'MAKE_SUGGESTION'; character: string; weapon: string; room: string }
  | { type: 'MAKE_ACCUSATION'; character: string; weapon: string; room: string }
  | { type: 'NEXT_TURN'; skip?: boolean };
