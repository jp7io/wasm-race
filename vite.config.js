import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { defineConfig } from 'vite';

const pyodideDirectory = path.dirname(createRequire(import.meta.url).resolve('pyodide/package.json'));

/**
 * Pyodide fetches its interpreter, standard library and lock file by fixed names from one
 * folder, so they are copied as they are instead of being hashed into assets. The folder is
 * named for the version, as src/runtimes/python.js expects, so a new version is never cached
 * beside an old one.
 */
function copyPyodide() {
  return {
    name: 'copy-pyodide',
    apply: 'build',
    async generateBundle() {
      const { version } = JSON.parse(await readFile(path.join(pyodideDirectory, 'package.json'), 'utf8'));
      for (const file of ['pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
        this.emitFile({
          type: 'asset',
          fileName: `assets/pyodide-${version}/${file}`,
          source: await readFile(path.join(pyodideDirectory, file)),
        });
      }
    },
  };
}

export default defineConfig({
  base: './',
  server: { port: 5190, strictPort: true },
  preview: { port: 5191, strictPort: true },
  worker: { format: 'es' },
  build: { target: 'es2022' },
  plugins: [copyPyodide()],
  // Pre-bundling moves these packages away from the .wasm files they locate
  // with new URL(..., import.meta.url), so they must be served as they are.
  optimizeDeps: { exclude: ['php-wasm', '@ruby/wasm-wasi', '@ruby/4.0-wasm-wasi', 'pyodide'] },
});
