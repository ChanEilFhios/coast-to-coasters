import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from 'react-error-boundary';
import App from './App';
import './index.css';
import { startDataSync } from './state/actions/syncBootstrap';
import { initLocationWatchCommand } from './state/actions/locationActions';
import AppErrorFallback from './ui/shared/AppErrorFallback';

startDataSync();
initLocationWatchCommand();

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary FallbackComponent={AppErrorFallback}>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
