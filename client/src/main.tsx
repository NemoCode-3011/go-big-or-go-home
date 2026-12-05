import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import '@fontsource/barlow-condensed/900-italic.css';

// Entry point: find <div id="root"> in index.html and render the app into it.
// StrictMode runs extra checks in development only (it renders components twice to catch bugs).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);