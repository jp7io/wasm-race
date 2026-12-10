import url from '../wasm/assemblyscript.wasm?url';
import { pixelsFromMemory } from '../mandelbrot.js';
import { instantiate, timed } from './compiled.js';

export async function load() {
  const abort = () => {
    throw new Error('AssemblyScript abort');
  };
  const exports = await instantiate(url, { env: { abort } });
  return { ...timed(exports), mandelbrot: pixelsFromMemory(exports) };
}
