import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../styles.css'; // base reset + the Nibbler's keyframes
import { Harness } from './Harness';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Harness />
  </StrictMode>,
);
