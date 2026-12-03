import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { WindowManagerProvider } from './utils/windowManager';

createRoot(document.getElementById('root')!).render(
  <WindowManagerProvider>
    <App />
  </WindowManagerProvider>
);
