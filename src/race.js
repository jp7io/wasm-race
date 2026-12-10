import { median } from './benchmarks.js';
import { element } from './dom.js';
import { formatFactor, formatMs, formatPlace } from './format.js';
import { languages } from './languages.js';
import { HEIGHT, INSIDE_SET, WIDTH } from './mandelbrot.js';
import { heavy } from './workload.js';

const CAR = `<svg viewBox="0 0 32 16" width="32" height="16" aria-hidden="true">
  <path class="car-body" d="M1 12 2 8l7-1 4-4h8l4 4 5 1 1 4Z" />
  <circle class="car-wheel" cx="8" cy="12" r="3" />
  <circle class="car-wheel" cx="24" cy="12" r="3" />
</svg>`;

const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

function rgb(color) {
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  return probe.getImageData(0, 0, 1, 1).data;
}

/** Iteration count to packed RGBA: the page colour fading into the language's colour near the set. */
function colorTable(figure) {
  const style = getComputedStyle(figure);
  const background = rgb(style.getPropertyValue('--page'));
  const foreground = rgb(style.getPropertyValue('--group-color'));
  const table = new Uint8ClampedArray((INSIDE_SET + 1) * 4);
  for (let i = 0; i <= INSIDE_SET; i++) {
    const t = i === INSIDE_SET ? 1 : Math.log1p(i) / Math.log1p(INSIDE_SET);
    for (let channel = 0; channel < 3; channel++) {
      table[i * 4 + channel] = background[channel] + (foreground[channel] - background[channel]) * t;
    }
    table[i * 4 + 3] = 255;
  }
  return new Uint32Array(table.buffer);
}

/**
 * The race card: one lane and one canvas per language. The table and charts are
 * the caller's; it hears about every load, stage and finish through the callbacks.
 */
export function createRace({ laps, stages, onStart, onLoaded, onStage, onFinished, onEnd }) {
  const status = document.querySelector('#race-status');
  const button = document.querySelector('#race-start');
  const track = document.querySelector('#race-track');
  const gallery = document.querySelector('#race-gallery');
  const stageCount = laps * stages.length;
  const expectedImage = stages.find((stage) => stage.id === 'mandelbrot').expected;

  const entries = languages.map((language) => {
    const test = element('span', { className: 'car-test' });
    const car = element('span', { className: 'car', innerHTML: CAR }, [test]);
    const lapMarks = Array.from({ length: laps - 1 }, (_, index) => {
      const mark = element('span', { className: 'lap-mark' });
      mark.style.setProperty('--at', String((index + 1) / laps));
      return mark;
    });
    const result = element('span', { className: 'lane-result', textContent: '-' });
    const lane = element('li', { className: `lane group-${language.group}` }, [
      element('span', { className: 'lane-name' }, [
        element('span', { className: 'swatch' }),
        element('span', { textContent: language.name }),
      ]),
      element('span', { className: 'lane-road' }, [...lapMarks, car]),
      result,
    ]);
    track.append(lane);

    const canvas = element('canvas', { width: WIDTH, height: HEIGHT });
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Mandelbrot set drawn by ${language.name}`);
    const detail = element('span', { className: 'painting-detail' });
    const figure = element('figure', { className: `painting group-${language.group}` }, [
      canvas,
      element('figcaption', {}, [
        element('span', { className: 'swatch' }),
        element('span', { className: 'painting-name', textContent: language.name }),
        detail,
      ]),
    ]);
    gallery.append(figure);

    return {
      language,
      lane,
      car,
      test,
      result,
      figure,
      detail,
      context: canvas.getContext('2d'),
      pixels: new Uint8Array(WIDTH * HEIGHT),
      colors: null,
      worker: null,
      loading: false,
      stagesDone: 0,
      rowsDone: 0,
      drawings: [],
      finish: null,
    };
  });

  let race = null;

  function paint(entry, firstRow, rowCount) {
    entry.colors ??= colorTable(entry.figure);
    const image = entry.context.createImageData(WIDTH, rowCount);
    const target = new Uint32Array(image.data.buffer);
    const offset = firstRow * WIDTH;
    for (let i = 0; i < target.length; i++) target[i] = entry.colors[entry.pixels[offset + i]];
    entry.context.putImageData(image, 0, firstRow);
  }

  function progress(entry) {
    return (entry.stagesDone + entry.rowsDone / HEIGHT) / stageCount;
  }

  function moveCar(entry) {
    entry.car.style.setProperty('--progress', String(progress(entry)));
    // The label rides ahead of the car until halfway, then behind it, so it never runs past the finish.
    entry.car.dataset.side = progress(entry) > 0.5 ? 'behind' : 'ahead';
    const running = race?.start && !entry.finish && entry.stagesDone < stageCount;
    entry.test.textContent = running ? stages[entry.stagesDone % stages.length].id : '';
  }

  function currentLap(entry) {
    return Math.min(laps, Math.floor(entry.stagesDone / stages.length) + 1);
  }

  function tick() {
    if (!race?.start) return;
    const elapsed = performance.now() - race.start;
    for (const entry of entries) {
      if (!entry.finish) entry.result.textContent = `lap ${currentLap(entry)} of ${laps} · ${formatMs(elapsed)}`;
    }
    race.frame = requestAnimationFrame(tick);
  }

  function end(message) {
    cancelAnimationFrame(race.frame);
    for (const entry of entries) {
      entry.worker?.terminate();
      entry.worker = null;
      entry.loading = false;
    }
    race = null;
    status.textContent = message;
    button.textContent = 'Start race';
    onEnd();
  }

  /**
   * Finishers by place, then everyone else by tests done. Mandelbrot rows do not count, and ties
   * keep their current order, so lanes swap only when a test ends.
   */
  function standings() {
    const current = [...track.children].map((lane) => entries.find((entry) => entry.lane === lane));
    return current.sort((a, b) => {
      if (a.finish && b.finish) return a.finish.elapsed - b.finish.elapsed;
      if (a.finish || b.finish) return a.finish ? -1 : 1;
      return b.stagesDone - a.stagesDone;
    });
  }

  function arrange(order) {
    const lanes = order.map((entry) => entry.lane);
    if (lanes.every((lane, index) => track.children[index] === lane)) return;
    // Measured before cancelling, so a lane still sliding starts again from where it is now.
    const before = new Map(lanes.map((lane) => [lane, lane.getBoundingClientRect().top]));
    for (const lane of lanes) for (const animation of lane.getAnimations()) animation.cancel();
    track.append(...lanes);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const lane of lanes) {
      const offset = before.get(lane) - lane.getBoundingClientRect().top;
      if (offset) lane.animate([{ translate: `0 ${offset}px` }, { translate: '0 0' }], { duration: 300, easing: 'ease-in-out' });
    }
  }

  function finish(entry, elapsed) {
    race.finishers.push(entry);
    entry.finish = { elapsed };
    entry.worker.terminate();
    moveCar(entry);
    entry.worker = null;

    // Ranked by each Worker's own time, which the page may hear about out of order.
    const ranking = [...race.finishers].sort((a, b) => a.finish.elapsed - b.finish.elapsed);
    arrange(standings());
    ranking.forEach((ranked, index) => {
      ranked.result.textContent = `${formatPlace(index + 1)} · ${formatMs(ranked.finish.elapsed)}`;
      onFinished(ranked.language.id, { elapsed: ranked.finish.elapsed, place: index + 1 });
    });
    const [first] = ranking;
    const running = entries.filter((candidate) => !candidate.finish);
    if (running.length) {
      status.textContent =
        `${first.language.name} finished first in ${formatMs(first.finish.elapsed)}. ` +
        `Still running: ${running.map((candidate) => candidate.language.name).join(', ')}.`;
      return;
    }
    const last = ranking.at(-1);
    end(
      `${first.language.name} finished first in ${formatMs(first.finish.elapsed)}. ` +
        `${last.language.name} finished last in ${formatMs(last.finish.elapsed)}, ` +
        `${formatFactor(last.finish.elapsed / first.finish.elapsed)} slower.`,
    );
  }

  function completeStage(entry, { lap, benchmark, value, ms }) {
    entry.stagesDone++;
    entry.rowsDone = 0;
    moveCar(entry);
    arrange(standings());
    if (benchmark === 'mandelbrot') {
      entry.drawings.push({ ms, correct: value === expectedImage });
      const correct = entry.drawings.every((drawing) => drawing.correct);
      const time = `${formatMs(median(entry.drawings.map((drawing) => drawing.ms)))} per drawing`;
      entry.detail.textContent = correct ? `${time}, pixels match` : '✗ pixels differ';
      entry.detail.classList.toggle('is-critical', !correct);
    }
    onStage(entry.language.id, { lap, benchmark, value, ms });
  }

  function load(entry) {
    return new Promise((resolve, reject) => {
      const loadStart = performance.now();
      const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module', name: entry.language.id });
      entry.worker = worker;
      entry.loading = true;
      worker.onerror = (event) => reject(new Error(event.message || 'the Worker failed to start'));
      worker.onmessage = ({ data }) => {
        if (data.type === 'loaded') {
          entry.loading = false;
          onLoaded(entry.language.id, { startup: performance.now() - loadStart, bytes: data.bytes, version: data.version });
          resolve();
        } else if (data.type === 'rows') {
          if (data.firstRow === 0) entry.context.clearRect(0, 0, WIDTH, HEIGHT);
          entry.pixels.set(data.pixels, data.firstRow * WIDTH);
          paint(entry, data.firstRow, data.rowCount);
          entry.rowsDone = data.firstRow + data.rowCount;
          moveCar(entry);
        } else if (data.type === 'stage') completeStage(entry, data);
        else if (data.type === 'finished') finish(entry, data.ms);
        else if (data.type === 'error') {
          if (!race?.start) reject(new Error(data.message));
          else {
            entry.result.textContent = 'failed';
            end(`${entry.language.name} failed: ${data.message}`);
          }
        }
      };
      worker.postMessage({ type: 'load', language: entry.language.id });
    });
  }

  async function start() {
    const current = { start: null, frame: 0, finishers: [] };
    race = current;
    button.textContent = 'Stop';
    arrange(entries);
    for (const entry of entries) {
      Object.assign(entry, { finish: null, stagesDone: 0, rowsDone: 0, drawings: [] });
      entry.pixels.fill(0);
      entry.context.clearRect(0, 0, WIDTH, HEIGHT);
      entry.result.textContent = 'loading…';
      entry.detail.textContent = '';
      entry.detail.classList.remove('is-critical');
      moveCar(entry);
    }
    onStart();
    status.textContent = 'Loading the eight runtimes. PHP, Python and Ruby download their interpreters first.';

    try {
      await Promise.all(entries.map(load));
    } catch (error) {
      if (race === current) end(`Error: ${error.message}`);
      return;
    }
    if (race !== current) return;

    status.textContent = `Racing: ${laps} laps of ${stages.length} tests each.`;
    current.start = performance.now();
    for (const entry of entries) moveCar(entry);
    const message = { type: 'race', laps, stages: stages.map(({ id, n }) => ({ id, n })) };
    for (const entry of entries) entry.worker.postMessage(message);
    current.frame = requestAnimationFrame(tick);
  }

  button.addEventListener('click', () => {
    if (!race) start();
    else {
      for (const entry of entries) if (!entry.finish) entry.result.textContent = 'stopped';
      end('Stopped.');
    }
  });

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    for (const entry of entries) {
      entry.colors = null;
      if (entry.drawings.length) paint(entry, 0, HEIGHT);
      else if (entry.rowsDone) paint(entry, 0, entry.rowsDone);
    }
  });

  status.textContent = heavy
    ? `Eight languages, ${laps} laps of ${stages.length} tests about ten times bigger. The compiled languages finish in about 5 seconds; Python keeps going for about 3 minutes, Ruby 6, PHP 9.`
    : `Eight languages, ${laps} laps of ${stages.length} tests. Each car moves as its language finishes a test. The race takes about 20 seconds.`;

  return {
    isLoading: (languageId) => entries.find((entry) => entry.language.id === languageId).loading,
    /** The test a language is running now, or null. */
    currentStage(languageId) {
      const entry = entries.find((candidate) => candidate.language.id === languageId);
      if (!race?.start || entry.finish || !entry.worker) return null;
      return stages[entry.stagesDone % stages.length].id;
    },
  };
}
