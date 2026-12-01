import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const webDir = resolve(root, 'www');
const files = [
  'index.html',
  'cloud-sync.js',
  'supabase-config.js',
  'manifest.webmanifest',
  'sw.js',
  'privacy.html',
  'delete-account.html',
];

rmSync(webDir, { force: true, recursive: true });
mkdirSync(webDir, { recursive: true });
for (const file of files) cpSync(resolve(root, file), resolve(webDir, file));
cpSync(resolve(root, 'icons'), resolve(webDir, 'icons'), { recursive: true });

await build({
  bundle: true,
  entryPoints: [resolve(root, 'src/native-auth.ts')],
  format: 'esm',
  outfile: resolve(webDir, 'capacitor-native.js'),
  platform: 'browser',
  target: 'es2022',
});

const indexPath = resolve(webDir, 'index.html');
const originalIndex = readFileSync(indexPath, 'utf8');
const indexWithoutCdn = originalIndex.replace(
  '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>\n',
  '',
);
if (indexWithoutCdn === originalIndex) {
  throw new Error('No se encontró el cargador CDN de Supabase para la versión nativa.');
}
const index = indexWithoutCdn.replace(
  '</body>',
  '  <script type="module" src="./capacitor-native.js"></script>\n</body>',
);
writeFileSync(indexPath, index);

const serviceWorkerPath = resolve(webDir, 'sw.js');
const serviceWorker = readFileSync(serviceWorkerPath, 'utf8').replace(
  "'./cloud-sync.js', './supabase-config.js']",
  "'./cloud-sync.js', './supabase-config.js', './capacitor-native.js']",
);
writeFileSync(serviceWorkerPath, serviceWorker);

if (!existsSync(resolve(webDir, 'capacitor-native.js'))) {
  throw new Error('No se generó el puente nativo de Capacitor.');
}
