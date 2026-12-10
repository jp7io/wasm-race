const runtimes = {
  javascript: () => import('./runtimes/javascript.js'),
  rust: () => import('./runtimes/rust.js'),
  assemblyscript: () => import('./runtimes/assemblyscript.js'),
  go: () => import('./runtimes/go.js'),
  kotlin: () => import('./runtimes/kotlin.js'),
  php: () => import('./runtimes/php.js'),
  ruby: () => import('./runtimes/ruby.js'),
};

// A sample repeats the benchmark until it lasts this long, so a 3 ms run is not
// measured with a timer that browsers coarsen to 0.1-1 ms.
const SAMPLE_TARGET_MS = 100;
const SAMPLES = 3;

let runtime;

async function measure(benchmark, n) {
  const warmup = await runtime.run(benchmark, n);
  const repetitions = Math.max(1, Math.ceil(SAMPLE_TARGET_MS / Math.max(warmup.ms, 0.01)));
  const samples = [];
  for (let s = 0; s < SAMPLES; s++) {
    let total = 0;
    for (let r = 0; r < repetitions; r++) total += (await runtime.run(benchmark, n)).ms;
    samples.push(total / repetitions);
  }
  return { value: warmup.value, samples, repetitions };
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
    } else if (data.type === 'run') {
      self.postMessage({ type: 'result', ...(await measure(data.benchmark, data.n)) });
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error?.message ?? error) });
  }
};
