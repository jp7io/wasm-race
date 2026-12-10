import { DefaultRubyVM } from '@ruby/wasm-wasi/dist/browser';
import url from '@ruby/4.0-wasm-wasi/dist/ruby.wasm?url';
import source from '../../bench/ruby/bench.rb?raw';

export async function load() {
  const module = await WebAssembly.compileStreaming(fetch(url));
  const { vm } = await DefaultRubyVM(module, { consolePrint: false });
  vm.eval(source);

  return {
    version: `Ruby ${vm.eval('RUBY_VERSION')}`,
    run(benchmark, n) {
      const [value, ms] = vm
        .eval(
          `start = Process.clock_gettime(Process::CLOCK_MONOTONIC)
           value = bench_${benchmark}(${n})
           "#{value}|#{(Process.clock_gettime(Process::CLOCK_MONOTONIC) - start) * 1000}"`,
        )
        .toString()
        .split('|')
        .map(Number);
      return { value, ms };
    },
  };
}
