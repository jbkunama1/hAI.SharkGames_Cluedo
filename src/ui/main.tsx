// Haupt-Entry Point für die React-App
import { createRoot } from 'react-dom/client';
import { GamePage } from './pages/GamePage';
import './index.css';

const container = document.getElementById('root') as HTMLDivElement | null;
if (container) {
  const root = createRoot(container);
  root.render(<GamePage />);
}
