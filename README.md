# WASM Race

Live: https://jp7io.github.io/wasm-race/

JavaScript, Rust, AssemblyScript, Go, Kotlin, PHP and Ruby race to draw the same Mandelbrot
set, all at once, then run the same four benchmarks (`fib`, `sieve`, `nbody`, `hashmap`) one
language at a time. Each runs in the browser in its own Web Worker. A static site: no server
code.

| Language | How it runs | Built by |
|---|---|---|
| JavaScript | the browser's JIT | nothing |
| Rust | WASM, no GC | `cargo`, `wasm32-unknown-unknown` |
| AssemblyScript | WASM, own GC | `asc` (npm) |
| Go | WASM, own GC | TinyGo, `-target=wasm-unknown` |
| Kotlin | WASM with WasmGC | Gradle, Kotlin `wasmJs` |
| PHP | interpreter in WASM | prebuilt, `php-wasm` (npm) |
| Ruby | interpreter in WASM | prebuilt, `@ruby/4.0-wasm-wasi` (npm) |

## Run

```sh
npm install
npm run dev
```

Dev server on :5190, `npm run preview` on :5191 (both `strictPort`).

## Change a benchmark

Each language's source is in `bench/<language>/`. Every version must return the checksum in
`src/benchmarks.js`, which the page checks.

`mandelbrot(firstRow, rowCount)` draws a 480x320 image, row by row, so the race can stream it.
Its float operations must stay in the same order in every language: the page hashes the pixels
and compares them to `EXPECTED_HASH` in `src/mandelbrot.js`. Each language hands the rows to JS
in its own way: Rust, Go and AssemblyScript return an address in their memory, Kotlin a string
with one char per pixel, PHP and Ruby hex (php-wasm decodes its output as UTF-8).

The compiled modules are committed in `src/wasm/`, so a deploy needs only Node. After editing
Rust, Go, AssemblyScript or Kotlin, rebuild them (needs `rustup target add
wasm32-unknown-unknown`, `brew install tinygo-org/tools/tinygo gradle`):

```sh
npm run build:wasm            # all four
npm run build:wasm -- kotlin  # or one: rust, go, assemblyscript, kotlin
```

## Deploy

Every push to `main` deploys to https://jp7io.github.io/wasm-race/ through
`.github/workflows/pages.yml`.

`npm run build` writes a static site to `dist/` with relative paths, so it works from any
folder of any static host (GitHub Pages, Cloudflare Pages, S3). Two requirements: `.wasm`
served as `application/wasm`, and gzip or Brotli on. PHP and Ruby are 13 MB and 17 MB
uncompressed, about 3.4 MB and 5.2 MB gzipped. Every asset has a content hash in its name,
so it can be cached forever.

## Known constraints

- php-wasm ships no Worker build; `src/runtimes/php.js` defines `window` and `document`
  before loading the web build.
- php-wasm is 32-bit (`PHP_INT_SIZE` 4), so `bench_hashmap` uses `fmod` where 64-bit
  integer math would overflow.
