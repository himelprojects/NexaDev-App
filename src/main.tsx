import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // Production service worker cached app shell cleanly for offline startup.
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
