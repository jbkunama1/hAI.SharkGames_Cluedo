import { useState, useEffect } from 'react';
import { CluedoEngine, Action } from '../../engine';

export const GamePage = () => {
  const [engine, setEngine] = useState(() => new CluedoEngine(Date.now()));
  const [showRuleOverlay, setShowRuleOverlay] = useState(false);
  const [lastAction, setLastAction] = useState<Action | null>(null);
  
  useEffect(() => {
    const e = new CluedoEngine(12345);
    e.addPlayer('Spieler 1', false);
    e.addPlayer('Bot Mittel', true, 'medium');
    setEngine(e);
  }, []);
  
  useEffect(() => {
    localStorage.setItem('cluedo-game-phase', engine.state.phase);
  }, [engine.state]);
  
  const handleAction = (action: Action) => {
    setLastAction(action);
    engine.updateState(action);
    setEngine(engine);
  };
  
  const legalActions = engine.getLegalActions();
  
  const handleRoll = (roll: number) => {
    handleAction({ type: 'ROLL_DICE' as const, roll, icons: 0 });
  };
  
  return null;
};
