export const groups = [
  {
    id: 'jit',
    name: 'JIT-compiled JS',
    summary:
      'No WASM at all. The browser compiles hot JavaScript to machine code while it runs, with years of tuning behind it. This is the baseline.',
  },
  {
    id: 'manual',
    name: 'Compiled, no GC',
    summary:
      'Compiled ahead of time to WASM, with memory managed at compile time. The module carries no runtime, so it is tiny and starts instantly.',
  },
  {
    id: 'own-gc',
    name: 'Compiled, own GC',
    summary:
      'Compiled to WASM, but each module carries a small garbage collector and runtime of its own in WASM memory.',
  },
  {
    id: 'wasmgc',
    name: 'Compiled, browser GC',
    summary:
      "Compiled to WASM that keeps its objects on the browser's own garbage-collected heap (WasmGC), so the module ships no collector.",
  },
  {
    id: 'interpreter',
    name: 'Interpreter in WASM',
    summary:
      "Only the interpreter is compiled to WASM. Your code is interpreted by it, with no JIT, inside the browser's WASM engine. Megabytes to download.",
  },
];

export const languages = [
  { id: 'javascript', name: 'JavaScript', group: 'jit', toolchain: 'Run by the browser', file: 'bench.js' },
  { id: 'rust', name: 'Rust', group: 'manual', toolchain: 'rustc 1.92, opt-level 3, LTO', file: 'lib.rs' },
  { id: 'assemblyscript', name: 'AssemblyScript', group: 'own-gc', toolchain: 'asc 0.28, -O3', file: 'index.ts' },
  { id: 'go', name: 'Go', group: 'own-gc', toolchain: 'TinyGo 0.45, Go 1.27', file: 'main.go' },
  { id: 'kotlin', name: 'Kotlin', group: 'wasmgc', toolchain: 'Kotlin 2.4, Binaryen', file: 'Bench.kt' },
  { id: 'php', name: 'PHP', group: 'interpreter', toolchain: 'php-wasm 0.2', file: 'bench.php', estimate: 3.2e6 },
  { id: 'python', name: 'Python', group: 'interpreter', toolchain: 'Pyodide 314, no packages', file: 'bench.py', estimate: 6.4e6 },
  { id: 'ruby', name: 'Ruby', group: 'interpreter', toolchain: 'ruby.wasm 2.10, no stdlib', file: 'bench.rb', estimate: 5.1e6 },
];

export const sources = {
  javascript: () => import('../bench/javascript/bench.js?raw'),
  rust: () => import('../bench/rust/src/lib.rs?raw'),
  assemblyscript: () => import('../bench/assemblyscript/index.ts?raw'),
  go: () => import('../bench/go/main.go?raw'),
  kotlin: () => import('../bench/kotlin/src/wasmJsMain/kotlin/Bench.kt?raw'),
  php: () => import('../bench/php/bench.php?raw'),
  python: () => import('../bench/python/bench.py?raw'),
  ruby: () => import('../bench/ruby/bench.rb?raw'),
};
