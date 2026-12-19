import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import './index.css';
import { App } from './App';
import { applyMotion } from './lib/settings';
import { initAudio } from './lib/sound';

applyMotion();
initAudio();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
