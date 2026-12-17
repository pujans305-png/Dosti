import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register DOSTI Progressive Web App Service Worker with automatic live-update sync
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let hasReloadedForUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hasReloadedForUpdate) return;
    if ((window as { __DOSTI_IN_VOICE_ROOM__?: boolean }).__DOSTI_IN_VOICE_ROOM__) {
      return;
    }
    hasReloadedForUpdate = true;
    window.location.reload();
  });

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const checkUpdate = () => {
        registration.update().catch(() => {
          // Ignore transient offline update checks
        });
      };
      // Check whenever user returns to the installed DOSTI app
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkUpdate();
        }
      });
      // Periodic background check every 5 minutes
      window.setInterval(checkUpdate, 5 * 60 * 1000);
    },
    onRegisterError() {
      // Non-fatal in restricted iframe sandboxes
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
