import url from '../wasm/go.wasm?url';
import { instantiate, timed } from './compiled.js';

export async function load() {
  return timed(await instantiate(url));
}
