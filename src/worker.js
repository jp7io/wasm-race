import { HASH_SEED, HEIGHT, hashPixels } from './mandelbrot.js';

const runtimes = {
  javascript: () => import('./runtimes/javascript.js'),
  rust: () => import('./runtimes/rust.js'),
  assemblyscript: () => import('./runtimes/assemblyscript.js'),
  go: () => import('./runtimes/go.js'),
  kotlin: () => import('./runtimes/kotlin.js'),
  php: () => import('./runtimes/php.js'),
  python: () => import('./runtimes/python.js'),
  ruby: () => import('./runtimes/ruby.js'),
};

// Chunks grow until one takes about this long, so fast languages make few calls
// and slow ones still send rows often enough for the car to move smoothly.
const CHUNK_TARGET_MS = 25;

let runtime;

async function drawMandelbrot(lap, maxIterations) {
  let firstRow = 0;
  let rowCount = 1;
  let hash = HASH_SEED;
  while (firstRow < HEIGHT) {
    const count = Math.min(rowCount, HEIGHT - firstRow);
    const start = performance.now();
    const pixels = await runtime.mandelbrot(firstRow, count, maxIterations);
    if (performance.now() - start < CHUNK_TARGET_MS) rowCount *= 2;
    hash = hashPixels(pixels, hash);
    self.postMessage({ type: 'rows', lap, firstRow, rowCount: count, pixels }, [pixels.buffer]);
    firstRow += count;
  }
  return hash;
}

// Each test runs once per lap, never repeated up to a minimum duration: that would
// make every fast language take the same time, and the race would show nothing.
async function race(laps, stages) {
  const raceStart = performance.now();
  for (let lap = 1; lap <= laps; lap++) {
    for (const stage of stages) {
      let result;
      if (stage.id === 'mandelbrot') {
        const start = performance.now();
        const value = await drawMandelbrot(lap, stage.n);
        result = { value, ms: performance.now() - start };
      } else {
        result = await runtime.run(stage.id, stage.n);
      }
      self.postMessage({ type: 'stage', lap, benchmark: stage.id, ...result });
    }
  }
  self.postMessage({ type: 'finished', ms: performance.now() - raceStart });
}

function downloadedBytes() {
  return performance
    .getEntriesByType('resource')
    .reduce((sum, entry) => sum + (entry.encodedBodySize || 0), 0);
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      runtime = await (await runtimes[data.language]()).load();
      self.postMessage({ type: 'loaded', bytes: downloadedBytes(), version: runtime.version ?? '' });
    } else if (data.type === 'race') {
      await race(data.laps, data.stages);
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error?.message ?? error) });
  }
};
