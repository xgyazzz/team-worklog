import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

// Never import credentials or switch backends from a shared link.
const url = new URL(window.location.href);
if (url.searchParams.has('endpoint') || url.searchParams.has('key')) {
  url.searchParams.delete('endpoint');
  url.searchParams.delete('key');
  history.replaceState(null, '', url);
}
try { localStorage.removeItem('team_worklog_connection_v1'); } catch { /* blocked */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
