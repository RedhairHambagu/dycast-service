import { access, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'dist-extension');
const requiredFiles = [
  'manifest.json',
  'extension/popup.html',
  'extension/sidepanel.html',
  'service-worker.js',
  'content-runtime.js',
  'mssdk.js',
  'icons/icon-16.png',
  'icons/icon-32.png',
  'icons/icon-48.png',
  'icons/icon-128.png'
];

await Promise.all(requiredFiles.map(file => access(resolve(outDir, file))));

const manifest = JSON.parse(await readFile(resolve(outDir, 'manifest.json'), 'utf8'));
if (manifest.manifest_version !== 3) throw new Error('manifest_version must be 3');
if (manifest.action?.default_popup !== 'extension/popup.html') throw new Error('popup path mismatch');
if (manifest.side_panel?.default_path !== 'extension/sidepanel.html') throw new Error('side panel path mismatch');
if (manifest.permissions?.includes('<all_urls>')) throw new Error('manifest requests <all_urls>');
if (manifest.content_security_policy?.extension_pages?.includes('unsafe-eval')) {
  throw new Error('extension CSP contains unsafe-eval');
}

const contentRuntime = await readFile(resolve(outDir, 'content-runtime.js'), 'utf8');
if (/\bimport\s+(?:[^('"].*?\s+from\s+)?['"]/.test(contentRuntime)) {
  throw new Error('content runtime contains an external module import');
}

const htmlFiles = await Promise.all([
  readFile(resolve(outDir, 'extension/popup.html'), 'utf8'),
  readFile(resolve(outDir, 'extension/sidepanel.html'), 'utf8')
]);
if (htmlFiles.some(html => /https?:\/\/localhost|\/src\//.test(html))) {
  throw new Error('extension HTML still references a development entry');
}

console.log('Chrome extension artifact checks passed');
