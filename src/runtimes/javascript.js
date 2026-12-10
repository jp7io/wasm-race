import * as bench from '../../bench/javascript/bench.js';
import { timed } from './compiled.js';

export async function load() {
  return { ...timed(bench), mandelbrot: bench.mandelbrot, version: 'native JS' };
}
