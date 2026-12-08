import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { DataToggle } from './dev/DataToggle';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <DataToggle />
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
