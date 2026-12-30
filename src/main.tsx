import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register Service Worker for offline caching & PWA installability
if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW() {
      // Service worker active for offline app shell caching
    },
    onRegisterError() {
      // Gracefully continue without crashing in restricted preview frames
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
