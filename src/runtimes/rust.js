import url from '../wasm/rust.wasm?url';
import { instantiate, timed } from './compiled.js';

export async function load() {
  return timed(await instantiate(url));
}
