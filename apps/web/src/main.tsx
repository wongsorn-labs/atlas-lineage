import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './i18n';
import './styles/app.css';
import App from './App';
import { UpdateNotice } from './components/UpdateNotice';
import { AuthProvider } from './contexts/AuthContext';
import { TreeProvider } from './contexts/TreeContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { startTrackingVersion } from './lib/releaseNotes';
import { watchForUpdates } from './pwa/appUpdate';

startTrackingVersion();
// The dev server has no service worker.
if (import.meta.env.PROD) void watchForUpdates();

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000 } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TreeProvider>
            <App />
            <UpdateNotice />
          </TreeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
