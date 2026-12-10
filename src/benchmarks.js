import { heavy } from './workload.js';

// Lightest first, so slow languages get some way round early. hashmap leads because it is the
// interpreters' quickest Heavy test.
const light = [
  { id: 'hashmap', label: 'hashmap(500k)', n: 500_000, expected: 2545243 },
  { id: 'sieve', label: 'sieve(2M)', n: 2_000_000, expected: 148933 },
  { id: 'nbody', label: 'nbody(50k)', n: 50_000, expected: -0.169078071, digits: 9 },
  { id: 'mandelbrot', label: 'mandelbrot(255)', n: 255, expected: 0x2514db37, hex: true },
  { id: 'fib', label: 'fib(30)', n: 30, expected: 832040 },
];

const heavier = [
  { id: 'hashmap', label: 'hashmap(3M)', n: 3_000_000, expected: 89907035 },
  { id: 'sieve', label: 'sieve(20M)', n: 20_000_000, expected: 1270607 },
  { id: 'nbody', label: 'nbody(3M)', n: 3_000_000, expected: -0.169019082, digits: 9 },
  { id: 'mandelbrot', label: 'mandelbrot(2550)', n: 2550, expected: 0x832b0862, hex: true },
  { id: 'fib', label: 'fib(40)', n: 40, expected: 102334155 },
];

const measures = {
  fib: 'Recursive Fibonacci: function calls',
  sieve: 'Prime sieve: array loops',
  nbody: 'Planet simulation: float math',
  hashmap: 'Hash map: inserts and lookups',
  mandelbrot: 'Fractal: float math per pixel',
};

/** For mandelbrot, n is the iteration limit per pixel and expected is the image hash. */
export const benchmarks = (heavy ? heavier : light).map((benchmark) => ({ ...benchmark, measures: measures[benchmark.id] }));

export function isCorrect(benchmark, value) {
  const number = Number(value);
  return benchmark.digits
    ? number.toFixed(benchmark.digits) === benchmark.expected.toFixed(benchmark.digits)
    : number === benchmark.expected;
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
