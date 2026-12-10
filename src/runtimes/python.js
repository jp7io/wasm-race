import { loadPyodide, version } from 'pyodide';
import source from '../../bench/python/bench.py?raw';

export async function load() {
  // vite.config.js copies Pyodide's files to this folder in a build; the dev server serves the package itself.
  const indexURL = new URL(import.meta.env.DEV ? '/node_modules/pyodide/' : `pyodide-${version}/`, self.location.href).href;
  const pyodide = await loadPyodide({ indexURL });
  pyodide.runPython(source);
  const timed = pyodide.runPython(`
import time

def timed(benchmark, n):
    start = time.perf_counter()
    value = globals()[benchmark](n)
    return [value, (time.perf_counter() - start) * 1000]

timed`);
  const mandelbrot = pyodide.globals.get('mandelbrot');

  function convert(proxy) {
    const value = proxy.toJs();
    proxy.destroy();
    return value;
  }

  return {
    version: `Python ${pyodide.runPython('import platform; platform.python_version()')}`,
    run(benchmark, n) {
      const [value, ms] = convert(timed(benchmark, n));
      return { value, ms };
    },
    mandelbrot(firstRow, rowCount, maxIterations) {
      return convert(mandelbrot(firstRow, rowCount, maxIterations));
    },
  };
}
