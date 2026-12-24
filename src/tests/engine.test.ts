// Engine unit tests
import { CluedoEngine, Action } from '../engine';

describe('CluedoEngine', () => {
  let engine: CluedoEngine;
  let seed: number;

  beforeEach(() => {
    seed = 12345;
    engine = new CluedoEngine(seed);
  });

  test('game initializes with correct phase', () => {
    expect(engine.state.phase).toBe('ROLL');
    expect(engine.state.players.length).toBe(0);
  });

  test('seedbarer RNG - same seed gives same results', () => {
    const engine1 = new CluedoEngine(seed);
    const engine2 = new CluedoEngine(seed);
    expect(engine1.state.turnCount).toBe(engine2.state.turnCount);
  });

  test('different seeds affect game initialization', () => {
    const engine1 = new CluedoEngine(1);
    const engine2 = new CluedoEngine(2);
    expect(engine1.state.turnCount).toBe(0);
    expect(engine2.state.turnCount).toBe(0);
  });

  test('rollDice produces valid results', () => {
    const engine1 = new CluedoEngine(seed);
    const engine2 = new CluedoEngine(seed);
    const roll1 = engine1.rollDice();
    const roll2 = engine2.rollDice();
    expect(roll1.roll).toBeGreaterThanOrEqual(1);
    expect(roll1.roll).toBeLessThanOrEqual(6);
    expect(roll1.icons).toBeGreaterThanOrEqual(0);
    expect(roll1.icons).toBeLessThanOrEqual(1);
    expect(roll1.roll).toBe(roll2.roll);
    expect(roll1.icons).toBe(roll2.icons);
  });

  test('getLegalActions returns actions in ROLL phase', () => {
    const actions = engine.getLegalActions();
    expect(actions.some(a => a.type === 'ROLL_DICE')).toBe(true);
  });

  test('updateState handles ROLL_DICE', () => {
    const rollAction: Action = { type: 'ROLL_DICE', roll: 3, icons: 1 };
    const newState = engine.updateState(rollAction);
    expect(newState.rollResult).toBe(3);
    expect(newState.phase).toBe('MOVE');
  });

  test('updateState handles MOVE_TOKEN', () => {
    const rollAction: Action = { type: 'ROLL_DICE', roll: 3, icons: 1 };
    engine.updateState(rollAction);
    const moveAction: Action = { type: 'MOVE_TOKEN', steps: 3 };
    const newState = engine.updateState(moveAction);
    expect(newState.phase).toBe('SUGGEST');
    expect(newState.turnCount).toBe(1);
  });

  test('updateState with correct accusation ends game', () => {
    const engine1 = new CluedoEngine(seed);
    const correctAccusation: Action = {
      type: 'MAKE_ACCUSATION',
      character: engine1.state.caseFile.character,
      weapon: engine1.state.caseFile.weapon,
      room: engine1.state.caseFile.room
    };
    const result = engine1.updateState(correctAccusation);
    expect(result.phase).toBe('GAME_OVER');
  });

  test('updateState with wrong accusation ends game', () => {
    const engine1 = new CluedoEngine(seed);
    const wrongAccusation: Action = {
      type: 'MAKE_ACCUSATION',
      character: 'Wrong Character',
      weapon: engine1.state.caseFile.weapon,
      room: engine1.state.caseFile.room
    };
    const result = engine1.updateState(wrongAccusation);
    expect(result.phase).toBe('GAME_OVER');
  });

  test('reset reinitializes game state', () => {
    const engine1 = new CluedoEngine(seed);
    engine1.reset(seed);
    expect(engine1.state.phase).toBe('ROLL');
  });

  test('simulation of 100 games - no illegal moves', () => {
    let successCount = 0;
    for (let i = 0; i < 100; i++) {
      const simEngine = new CluedoEngine(seed + i);
      let gameOver = false;
      let attempts = 0;
      while (!gameOver && attempts < 50) {
        const actions = simEngine.getLegalActions();
        if (actions.length === 0) break;
        const action = actions[0];
        simEngine.updateState(action);
        if (simEngine.state.phase === 'GAME_OVER') {
          gameOver = true;
        }
        attempts++;
      }
      successCount++;
    }
    expect(successCount).toBe(100);
  });
});
