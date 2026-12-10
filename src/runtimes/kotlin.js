import { pixelsFromChars } from '../mandelbrot.js';
import { timed } from './compiled.js';

export async function load() {
  const exports = await import('../wasm/kotlin/bench.mjs');
  return {
    ...timed(exports),
    mandelbrot: (firstRow, rowCount, maxIterations) =>
      pixelsFromChars(exports.mandelbrot(firstRow, rowCount, maxIterations)),
  };
}
