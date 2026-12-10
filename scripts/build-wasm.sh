#!/usr/bin/env bash
# Compiles the four compiled benchmarks into src/wasm/. PHP and Ruby need no build:
# their interpreters come prebuilt from npm and their sources are loaded as text.
set -euo pipefail
cd "$(dirname "$0")/.."
out=src/wasm
mkdir -p "$out/kotlin"

only="${1:-all}"

if [[ $only == all || $only == rust ]]; then
  echo "rust"
  cargo build --quiet --release --target wasm32-unknown-unknown --manifest-path bench/rust/Cargo.toml
  cp bench/rust/target/wasm32-unknown-unknown/release/bench.wasm "$out/rust.wasm"
fi

if [[ $only == all || $only == go ]]; then
  echo "go (tinygo)"
  (cd bench/go && tinygo build -o "../../$out/go.wasm" -target=wasm-unknown -opt=2 -no-debug .)
fi

if [[ $only == all || $only == assemblyscript ]]; then
  echo "assemblyscript"
  npx asc bench/assemblyscript/index.ts -O3 --noAssert --runtime incremental -o "$out/assemblyscript.wasm"
fi

if [[ $only == all || $only == kotlin ]]; then
  echo "kotlin"
  (cd bench/kotlin && gradle --quiet --no-daemon compileProductionExecutableKotlinWasmJsOptimize)
  built=$(dirname "$(find bench/kotlin/build -path '*productionExecutable*' -name '*.wasm' | grep optimized | head -1)")
  cp "$built"/*.mjs "$built"/*.wasm "$out/kotlin/"
fi

ls -l "$out" "$out/kotlin"
