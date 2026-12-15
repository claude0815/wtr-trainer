import './styles/main.css';
import { mountApp } from './ui/app';

const app = document.getElementById('app');
const device = document.getElementById('device-root');
const panel = document.getElementById('panel');

if (app && device) {
  mountApp({ app, device, panel });
}

/**
 * N-22: Offline-Betrieb über einen Service Worker (nur im Build). Eine neue
 * Version wird im Hintergrund geladen und beim nächsten Start verwendet.
 */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => {
        const announce = (): void => {
          document.dispatchEvent(new CustomEvent('wtr-trainer:update'));
        };
        if (registration.waiting && navigator.serviceWorker.controller) {
          announce();
        }
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              announce();
            }
          });
        });
      })
      .catch(() => {
        // Ohne Service Worker läuft die App online weiter.
      });
  });
}
