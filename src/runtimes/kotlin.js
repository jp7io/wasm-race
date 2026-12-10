import { timed } from './compiled.js';

export async function load() {
  return timed(await import('../wasm/kotlin/bench.mjs'));
}
