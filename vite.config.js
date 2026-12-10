import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5190, strictPort: true },
  preview: { port: 5191, strictPort: true },
  worker: { format: 'es' },
  build: { target: 'es2022' },
  // Pre-bundling moves these packages away from the .wasm files they locate
  // with new URL(..., import.meta.url), so they must be served as they are.
  optimizeDeps: { exclude: ['php-wasm', '@ruby/wasm-wasi', '@ruby/4.0-wasm-wasi'] },
});
