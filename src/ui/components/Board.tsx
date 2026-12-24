// Brett-Komponente
export const Board = function(_currentPlayer: number, _players: any[], phase: string, _rollResult: number | null) {
  const rooms = [
    'Kitchen', 'Conservatory', 'Bathroom', 'Study', 'Hall', 'Lounge',
    'Dining Room', 'Library', 'Bedroom'
  ];
  
  const container = document.createElement('div');
  container.style.cssText = `display: grid; grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); gap: 5px; padding: 1rem;`;
  
  rooms.map((room, _idx) => {
    const div = document.createElement('div');
    div.style.cssText = `padding: 0.5rem; background: ${phase === 'SUGGEST' ? '#e8f6ff' : '#34495e'}; border-radius: 4px; color: white; text-align: center; min-height: 80px; display: flex; align-items: center; justify-content: center;`;
    div.textContent = room;
    container.appendChild(div);
  });
  
  return container;
};
