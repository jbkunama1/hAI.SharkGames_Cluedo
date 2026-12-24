// Würfel-Komponente
import React from 'react';

interface DiceProps {
  roll: number;
  onRoll: (roll: number) => void;
}

export const Dice = (_props: DiceProps) => {
  const [display, setDisplay] = React.useState(_props.roll);
  
  React.useEffect(() => {
    const diceEl = document.querySelector('.dice') as HTMLDivElement | null;
    if (diceEl) {
      diceEl.style.transition = 'transform 0.3s ease';
      diceEl.style.transform = `rotateX${(display % 2 + 1) * 45}deg`;
      setTimeout(() => {
        setDisplay(display);
        diceEl.style.transition = '';
        diceEl.style.transform = '';
      }, 300);
    }
  }, [display]);
  
  return (
    <div
      className="dice"
      style={{ width: '80px', height: '80px', background: '#e74c3c', color: 'white', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', margin: '0 auto' }}
    >
      {display}
    </div>
  );
};

export default Dice;
