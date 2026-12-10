import url from '../wasm/assemblyscript.wasm?url';
import { instantiate, timed } from './compiled.js';

export async function load() {
  const abort = () => {
    throw new Error('AssemblyScript abort');
  };
  return timed(await instantiate(url, { env: { abort } }));
}
