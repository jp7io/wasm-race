import { EXPECTED_HASH } from './mandelbrot.js';

export const benchmarks = [
  { id: 'fib', label: 'fib(30)', n: 30, expected: 832040, measures: 'Recursive Fibonacci: function calls' },
  { id: 'sieve', label: 'sieve(2M)', n: 2_000_000, expected: 148933, measures: 'Prime sieve: array loops' },
  { id: 'nbody', label: 'nbody(50k)', n: 50_000, expected: -0.169078071, digits: 9, measures: 'Planet simulation: float math' },
  { id: 'hashmap', label: 'hashmap(500k)', n: 500_000, expected: 2545243, measures: 'Hash map: inserts and lookups' },
  { id: 'mandelbrot', label: 'mandelbrot(480×320)', expected: EXPECTED_HASH, hex: true, measures: 'Fractal: float math per pixel' },
];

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
