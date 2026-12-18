import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wght.css';
import '@fontsource/big-shoulders-display/900';
import '@fontsource/jetbrains-mono/500.css';
import './styles.css';
import App from './App.jsx';
import { applyTheme, getInitialTheme } from './lib/theme.js';

applyTheme(getInitialTheme());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
