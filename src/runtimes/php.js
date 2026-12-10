import { PhpWebBase } from 'php-wasm/PhpWebBase.mjs';
import source from '../../bench/php/bench.php?raw';
import { pixelsFromHex } from '../mandelbrot.js';

export async function load() {
  // php-wasm publishes no Worker build, and its web build reads `document` and
  // `window` once at startup (for SDL event targets the benchmarks never use).
  globalThis.window ??= globalThis;
  globalThis.document ??= null;
  const php = new PhpWebBase(import('php-wasm/php8.4-web.mjs'), { version: '8.4', autoTransaction: false });
  let output = '';
  let errors = '';
  php.addEventListener('output', (event) => (output += [].concat(event.detail).join('')));
  php.addEventListener('error', (event) => (errors += [].concat(event.detail).join('')));

  async function evaluate(code) {
    output = '';
    errors = '';
    await php.run(code);
    if (errors.trim()) throw new Error(errors.trim());
    return output;
  }

  await evaluate(source);
  const version = await evaluate('<?php echo "PHP ", PHP_VERSION, PHP_INT_SIZE === 4 ? " (32-bit)" : "";');

  return {
    version,
    async run(benchmark, n) {
      const json = await evaluate(
        `<?php $start = hrtime(true); $value = bench_${benchmark}(${n}); echo json_encode([$value, (hrtime(true) - $start) / 1e6]);`,
      );
      const [value, ms] = JSON.parse(json);
      return { value, ms };
    },
    async mandelbrot(firstRow, rowCount, maxIterations) {
      return pixelsFromHex(await evaluate(`<?php echo bench_mandelbrot(${firstRow}, ${rowCount}, ${maxIterations});`));
    },
  };
}
