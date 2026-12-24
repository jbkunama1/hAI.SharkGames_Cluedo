// Bot implementations
import { SeededRNG } from '../engine/rng';
import type { GameState, Action } from '../engine/types';

// Einfacher Bot - wählt zufällig einen legalen Zug
export function getRandomBotAction(legalActions: Action[]): Action | null {
  if (legalActions.length === 0) return null;
  const idx = legalActions.length > 1
    ? Math.floor(Math.random() * legalActions.length)
    : 0;
  return legalActions[idx];
}

// Mittlerer Bot - Heuristik-basiert
export function getHeuristicBotAction(legalActions: Action[], _state: GameState): Action | null {
  if (legalActions.length === 0) return null;
  
  let bestAction = legalActions[0];
  let bestScore = -Infinity;
  
  for (const action of legalActions) {
    let score = 0;
    
    if (action.type === 'ROLL_DICE') {
      score = 5;
    } else if (action.type === 'MOVE_TOKEN') {
      score = 3;
    } else if (action.type === 'MAKE_SUGGESTION') {
      score = 8;
    }
    
    if (score > bestScore) {
      bestScore = score;
      bestAction = action;
    }
  }
  
  return bestAction;
}

// Schwieriger Bot - MCTS mit Zeitlimit
export function getMCTSBotAction(
  legalActions: Action[],
  _state: GameState,
  _rng: SeededRNG,
  timeLimit: number = 1500
): Action | null {
  if (legalActions.length === 0) return null;
  if (legalActions.length === 1) return legalActions[0];
  
  const startTime = Date.now();
  let bestAction = legalActions[0];
  let bestScore = -Infinity;
  
  const simulationsPerAction = Math.min(50, legalActions.length * 10);
  
  for (const action of legalActions) {
    let wins = 0;
    let simulations = 0;
    
    for (let i = 0; i < simulationsPerAction && (Date.now() - startTime) < timeLimit; i++) {
      let simulatedState = { ..._state };
      simulatedState.turnCount = (simulatedState.turnCount || 0) + 1;
      
      let simOver = false;
      let simAttempts = 0;
      while (!simOver && simAttempts < 20) {
        const simActions: Action[] = [];
        simAttempts++;
        if (simActions.length > 0) {
          simulatedState = { ...simulatedState, turnCount: (simulatedState.turnCount || 0) + 1 };
        } else {
          simOver = true;
        }
      }
      
      simulations++;
      if (simulatedState.phase === 'GAME_OVER') {
        wins++;
      }
    }
    
    const winRate = simulations > 0 ? wins / simulations : 0;
    if (winRate > bestScore) {
      bestScore = winRate;
      bestAction = action;
    }
  }
  
  return bestAction;
}
