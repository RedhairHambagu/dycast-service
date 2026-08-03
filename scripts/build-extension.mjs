import { cp, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'dist-extension');
const alias = { '@': resolve(root, 'src') };

await build({
  root,
  configFile: resolve(root, 'vite.extension.config.ts')
});

await build({
  root,
  configFile: false,
  publicDir: false,
  resolve: { alias },
  build: {
    outDir,
    emptyOutDir: false,
    lib: {
      entry: resolve(root, 'src/extension/background/service-worker.ts'),
      formats: ['es'],
      fileName: () => 'service-worker.js'
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true
      }
    }
  }
});

await build({
  root,
  configFile: false,
  publicDir: false,
  resolve: { alias },
  build: {
    outDir,
    emptyOutDir: false,
    lib: {
      entry: resolve(root, 'src/extension/content/runtime.ts'),
      name: 'DycastContentRuntime',
      formats: ['iife'],
      fileName: () => 'content-runtime.js'
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true
      }
    }
  }
});

await cp(resolve(root, 'extension/manifest.json'), resolve(outDir, 'manifest.json'));
await mkdir(resolve(outDir, 'icons'), { recursive: true });
await cp(resolve(root, 'extension/icons'), resolve(outDir, 'icons'), { recursive: true });

console.log(`Chrome extension built at ${outDir}`);
