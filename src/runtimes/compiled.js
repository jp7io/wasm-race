export function timed(exports) {
  return {
    run(benchmark, n) {
      const start = performance.now();
      const value = exports[benchmark](n);
      return { value, ms: performance.now() - start };
    },
  };
}

export async function instantiate(url, imports = {}) {
  const { instance } = await WebAssembly.instantiateStreaming(fetch(url), imports);
  instance.exports._initialize?.();
  return instance.exports;
}
