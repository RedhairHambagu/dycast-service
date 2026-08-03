import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZipArchive } from 'archiver';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const releaseDir = resolve(root, 'release');
const outputPath = resolve(releaseDir, 'dycast-chrome-extension.zip');

await mkdir(releaseDir, { recursive: true });

await new Promise((resolvePromise, reject) => {
  const output = createWriteStream(outputPath);
  const archive = new ZipArchive({ zlib: { level: 9 } });

  output.on('close', resolvePromise);
  output.on('error', reject);
  archive.on('error', reject);
  archive.pipe(output);
  archive.directory(resolve(root, 'dist-extension'), false);
  void archive.finalize();
});

console.log(`Chrome extension package created at ${outputPath}`);
