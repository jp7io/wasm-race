import url from '../wasm/rust.wasm?url';
import { pixelsFromMemory } from '../mandelbrot.js';
import { instantiate, timed } from './compiled.js';

export async function load() {
  const exports = await instantiate(url);
  return { ...timed(exports), mandelbrot: pixelsFromMemory(exports) };
}
