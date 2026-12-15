import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Content-Security-Policy laut N-15.
 *
 * Ergänzt um rein einschränkende Direktiven (object-src, base-uri, form-action).
 * Wird nur in den Produktions-Build eingesetzt: Der Vite-Dev-Server braucht für
 * HMR eine WebSocket-Verbindung und Inline-Styles, beides verbietet die Policy.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "style-src 'self'",
  "script-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'wtr-trainer:csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      // Direkt hinter <meta charset>, vor allen Skripten und Stylesheets.
      handler(html) {
        const charset = /<meta charset="UTF-8"\s*\/?>/i;
        if (!charset.test(html)) {
          throw new Error('index.html: <meta charset="UTF-8"> fehlt, CSP kann nicht eingefügt werden.');
        }
        return html.replace(
          charset,
          (match) => `${match}\n    <meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`,
        );
      },
    },
  };
}

/**
 * Service Worker für den Offline-Betrieb (N-22). Wird nach dem Build aus der
 * Liste aller Dateien in dist/ erzeugt: Alles wird beim Installieren in einen
 * Cache geladen und danach aus dem Cache bedient. Eine neue Version wartet, bis
 * die App das nächste Mal gestartet wird (kein skipWaiting).
 */
export function serviceWorkerSource(version: string, files: readonly string[]): string {
  return `/* WTR-Trainer Service Worker – erzeugt beim Build. */
const CACHE = 'wtr-trainer-${version}';
const FILES = ${JSON.stringify(['./', ...files.map((file) => `./${file}`)])};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('wtr-trainer-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
    return;
  }
  // ignoreVary: Modul-Skripte werden mit Origin-Kopfzeile angefragt (Vary: Origin).
  const options = { ignoreSearch: true, ignoreVary: true };
  const lookup = request.mode === 'navigate' ? caches.match('./index.html', options) : caches.match(request, options);
  event.respondWith(lookup.then((cached) => cached || fetch(request)));
});
`;
}

function listFiles(root: string, dir = root): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(root, path) : [relative(root, path).split(sep).join('/')];
  });
}

function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'wtr-trainer:service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files = listFiles(outDir)
        .filter((file) => file !== 'sw.js')
        .sort();
      const hash = createHash('sha256');
      for (const file of files) {
        hash.update(file).update(readFileSync(join(outDir, file)));
      }
      writeFileSync(join(outDir, 'sw.js'), serviceWorkerSource(hash.digest('hex').slice(0, 12), files));
    },
  };
}

export default defineConfig({
  // N-21: relative Pfade, damit die App unter https://<user>.github.io/<repo>/ läuft.
  // Bei Bedarf per Umgebungsvariable überschreibbar (z. B. BASE_PATH=/<repo>/).
  base: process.env.BASE_PATH ?? './',
  plugins: [contentSecurityPolicy(), serviceWorker()],
  build: {
    target: 'es2022',
    // Keine Inline-Assets als data:-URLs in CSS/JS nötig; Dateien bleiben getrennt.
    assetsInlineLimit: 0,
    sourcemap: false,
  },
  server: {
    host: true,
  },
  preview: {
    host: true,
  },
});
