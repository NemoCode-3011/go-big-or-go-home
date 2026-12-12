import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import '@fontsource/barlow-condensed/900-italic.css';

// After a new deploy, an open tab can ask for old files that no longer exist.
// Vite fires this event when that happens: reload once to pick up the new version.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  const last = Number(sessionStorage.getItem('reloadedAfterDeploy') ?? 0);
  // Only once every 10 seconds, so a real outage can't cause an endless reload loop
  if (Date.now() - last > 10_000) {
    sessionStorage.setItem('reloadedAfterDeploy', String(Date.now()));
    window.location.reload();
  }
});

// Entry point: find <div id="root"> in index.html and render the app into it.
// StrictMode runs extra checks in development only (it renders components twice to catch bugs).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);