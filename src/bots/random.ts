// Random bot - chooses a random legal action
export function getRandomAction(legalActions: any[]): any | null {
  if (legalActions.length === 0) return null;
  const idx = legalActions.length > 1
    ? Math.floor(Math.random() * legalActions.length)
    : 0;
  return legalActions[idx];
}
