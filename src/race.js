import { element } from './dom.js';
import { formatFactor, formatMs } from './format.js';
import { languages } from './languages.js';
import { EXPECTED_HASH, HEIGHT, MAX_ITERATIONS, WIDTH } from './mandelbrot.js';

const CAR = `<svg viewBox="0 0 32 16" width="32" height="16" aria-hidden="true">
  <path class="car-body" d="M1 12 2 8l7-1 4-4h8l4 4 5 1 1 4Z" />
  <circle class="car-wheel" cx="8" cy="12" r="3" />
  <circle class="car-wheel" cx="24" cy="12" r="3" />
</svg>`;

const ORDINALS = ['1st', '2nd', '3rd'];

function ordinal(position) {
  return ORDINALS[position - 1] ?? `${position}th`;
}

const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

function rgb(color) {
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  return probe.getImageData(0, 0, 1, 1).data;
}

/** Iteration count to RGBA: the page colour fading into the language's colour near the set. */
function colorTable(figure) {
  const style = getComputedStyle(figure);
  const background = rgb(style.getPropertyValue('--page'));
  const foreground = rgb(style.getPropertyValue('--group-color'));
  const table = new Uint8ClampedArray((MAX_ITERATIONS + 1) * 4);
  for (let i = 0; i <= MAX_ITERATIONS; i++) {
    const t = i === MAX_ITERATIONS ? 1 : Math.log1p(i) / Math.log1p(MAX_ITERATIONS);
    for (let channel = 0; channel < 3; channel++) {
      table[i * 4 + channel] = background[channel] + (foreground[channel] - background[channel]) * t;
    }
    table[i * 4 + 3] = 255;
  }
  return new Uint32Array(table.buffer);
}

export function createRace({ onBusyChange }) {
  const status = document.querySelector('#race-status');
  const button = document.querySelector('#race-start');
  const track = document.querySelector('#race-track');
  const gallery = document.querySelector('#race-gallery');

  const entries = languages.map((language) => {
    const car = element('span', { className: 'car', innerHTML: CAR });
    const result = element('span', { className: 'lane-result', textContent: '-' });
    const lane = element('li', { className: `lane group-${language.group}` }, [
      element('span', { className: 'lane-name' }, [
        element('span', { className: 'swatch' }),
        element('span', { textContent: language.name }),
      ]),
      element('span', { className: 'lane-road' }, [car]),
      result,
    ]);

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

    track.append(lane);
    gallery.append(figure);
    return {
      language,
      car,
      result,
      canvas,
      figure,
      detail,
      context: canvas.getContext('2d'),
      pixels: new Uint8Array(WIDTH * HEIGHT),
      rowsDone: 0,
      colors: null,
      worker: null,
      finish: null,
    };
  });

  let race = null;
  let blocked = false;

  function paint(entry, firstRow, rowCount) {
    entry.colors ??= colorTable(entry.figure);
    const image = entry.context.createImageData(WIDTH, rowCount);
    const target = new Uint32Array(image.data.buffer);
    const offset = firstRow * WIDTH;
    for (let i = 0; i < target.length; i++) target[i] = entry.colors[entry.pixels[offset + i]];
    entry.context.putImageData(image, 0, firstRow);
  }

  function setProgress(entry, rowsDone) {
    entry.rowsDone = rowsDone;
    entry.car.style.setProperty('--progress', String(rowsDone / HEIGHT));
  }

  function render() {
    button.textContent = race ? 'Stop' : 'Start race';
    button.disabled = blocked && !race;
  }

  function tick() {
    if (!race?.start) return;
    const elapsed = performance.now() - race.start;
    for (const entry of entries) if (!entry.finish) entry.result.textContent = formatMs(elapsed);
    race.frame = requestAnimationFrame(tick);
  }

  function end(message) {
    cancelAnimationFrame(race.frame);
    for (const entry of entries) entry.worker?.terminate();
    race = null;
    status.textContent = message;
    render();
    onBusyChange(false);
  }

  // The Worker times itself: the page's own clock would also count the wait while
  // this thread paints other lanes, which can exceed a compiled language's whole run.
  function finish(entry, hash, elapsed) {
    race.finishers.push(entry);
    const correct = hash === EXPECTED_HASH;
    entry.finish = { elapsed, correct };
    entry.worker.terminate();
    entry.worker = null;
    entry.result.textContent = formatMs(elapsed);
    entry.detail.textContent = correct ? `${formatMs(elapsed)}, pixels match` : '✗ pixels differ';
    entry.detail.classList.toggle('is-critical', !correct);

    if (race.finishers.length < entries.length) return;
    const ranking = [...race.finishers].sort((a, b) => a.finish.elapsed - b.finish.elapsed);
    ranking.forEach((ranked, index) => {
      ranked.result.textContent = `${ordinal(index + 1)} · ${formatMs(ranked.finish.elapsed)}`;
    });
    const [first] = ranking;
    const last = ranking.at(-1);
    end(
      `${first.language.name} finished first in ${formatMs(first.finish.elapsed)}. ` +
        `${last.language.name} finished last in ${formatMs(last.finish.elapsed)}, ` +
        `${formatFactor(last.finish.elapsed / first.finish.elapsed)} slower.`,
    );
  }

  function fail(entry, message) {
    end(`${entry.language.name} failed: ${message}`);
    entry.result.textContent = 'failed';
  }

  function load(entry) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module', name: `race-${entry.language.id}` });
      entry.worker = worker;
      worker.onerror = (event) => reject(new Error(event.message || 'the Worker failed to start'));
      worker.onmessage = ({ data }) => {
        if (data.type === 'loaded') resolve();
        else if (data.type === 'error') (race?.start ? fail(entry, data.message) : reject(new Error(data.message)));
        else if (data.type === 'rows') {
          entry.pixels.set(data.pixels, data.firstRow * WIDTH);
          paint(entry, data.firstRow, data.rowCount);
          setProgress(entry, data.firstRow + data.rowCount);
        } else if (data.type === 'finished') finish(entry, data.hash, data.ms);
      };
      worker.postMessage({ type: 'load', language: entry.language.id });
    });
  }

  async function start() {
    const current = { start: null, frame: 0, finishers: [] };
    race = current;
    render();
    onBusyChange(true);
    for (const entry of entries) {
      entry.finish = null;
      entry.pixels.fill(0);
      entry.context.clearRect(0, 0, WIDTH, HEIGHT);
      entry.result.textContent = 'loading…';
      entry.detail.textContent = '';
      entry.detail.classList.remove('is-critical');
      setProgress(entry, 0);
    }
    status.textContent = 'Loading the seven runtimes. PHP and Ruby download their interpreters first.';

    try {
      await Promise.all(entries.map(load));
    } catch (error) {
      if (race === current) end(`Error: ${error.message}`);
      return;
    }
    if (race !== current) return;

    status.textContent = 'Racing…';
    current.start = performance.now();
    for (const entry of entries) entry.worker.postMessage({ type: 'mandelbrot' });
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
      if (entry.rowsDone) paint(entry, 0, entry.rowsDone);
    }
  });

  status.textContent = 'All seven languages draw the same Mandelbrot set at the same time. Each car moves as its rows finish.';
  render();

  return {
    setBlocked(value) {
      blocked = value;
      render();
    },
  };
}
