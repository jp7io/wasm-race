import './tokens.css';
import './style.css';
import { benchmarks, isCorrect } from './benchmarks.js';
import { element } from './dom.js';
import { logDomain, renderChart } from './chart.js';
import { formatBytes, formatFactor, formatMs } from './format.js';
import { groups, languages, sources } from './languages.js';
import { createRace } from './race.js';

const results = Object.fromEntries(languages.map((language) => [language.id, {}]));
const loads = {};
const workers = new Map();
const included = new Set(languages.map((language) => language.id));
let running = null;
let pending = null;
let racing = false;

const status = document.querySelector('#status');
const runAllButton = document.querySelector('#run-all');
const table = document.querySelector('#results');
const charts = document.querySelector('#charts');
const tooltip = document.querySelector('#tooltip');

function setStatus(text) {
  status.textContent = text;
}

function request(language, worker, message) {
  return new Promise((resolve, reject) => {
    pending = { language, worker, reject };
    worker.onmessage = ({ data }) => {
      pending = null;
      if (data.type === 'error') reject(new Error(data.message));
      else resolve(data);
    };
    worker.onerror = (event) => {
      pending = null;
      reject(new Error(event.message || 'the Worker failed to start'));
    };
    worker.postMessage(message);
  });
}

async function loadLanguage(language) {
  if (workers.has(language.id)) return workers.get(language.id);
  setStatus(`Loading ${language.name}…`);
  const start = performance.now();
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module', name: language.id });
  try {
    const { bytes, version } = await request(language.id, worker, { type: 'load', language: language.id });
    loads[language.id] = { startup: performance.now() - start, bytes, version };
  } catch (error) {
    worker.terminate();
    throw error;
  }
  workers.set(language.id, worker);
  return worker;
}

function stop() {
  if (!pending) return;
  pending.worker.terminate();
  workers.delete(pending.language);
  pending.reject(new Error('stopped'));
  pending = null;
}

async function run(languageIds) {
  if (running || !languageIds.length) return;
  const started = performance.now();
  running = { language: null, benchmark: null };
  render();
  try {
    for (const id of languageIds) {
      const language = languages.find((candidate) => candidate.id === id);
      results[id] = {};
      running = { language: id, benchmark: null };
      render();
      const worker = await loadLanguage(language);
      for (const benchmark of benchmarks) {
        running = { language: id, benchmark: benchmark.id };
        setStatus(`${language.name}: ${benchmark.label}`);
        render();
        const { value, samples, repetitions } = await request(id, worker, {
          type: 'run',
          benchmark: benchmark.id,
          n: benchmark.n,
        });
        const sorted = [...samples].sort((a, b) => a - b);
        results[id][benchmark.id] = {
          value,
          samples,
          repetitions,
          median: sorted[Math.floor(sorted.length / 2)],
          correct: isCorrect(benchmark, value),
        };
      }
    }
    setStatus(`Done in ${formatMs(performance.now() - started)}.`);
  } catch (error) {
    setStatus(error.message === 'stopped' ? 'Stopped.' : `Error: ${error.message}`);
  } finally {
    running = null;
    render();
  }
}

function fastest(benchmarkId) {
  let best = null;
  for (const language of languages) {
    const result = results[language.id][benchmarkId];
    if (result?.correct && (!best || result.median < best.result.median)) best = { language, result };
  }
  return best;
}

function buildTable() {
  const head = element('tr', {}, [
    element('th', { scope: 'col', className: 'include', textContent: 'Run' }),
    element('th', { scope: 'col', textContent: 'Language' }),
    element('th', { scope: 'col', className: 'number', textContent: 'Download' }),
    element('th', { scope: 'col', className: 'number', textContent: 'Startup' }),
    ...benchmarks.map((benchmark) =>
      element('th', { scope: 'col', className: 'number' }, [
        element('span', { className: 'benchmark-name', textContent: benchmark.label }),
        element('span', { className: 'benchmark-measures', textContent: benchmark.measures.split(': ').pop() }),
      ]),
    ),
    element('th', { scope: 'col' }, [element('span', { className: 'visually-hidden', textContent: 'Actions' })]),
  ]);

  const body = languages.map((language) => {
    const checkbox = element('input', { type: 'checkbox', checked: true });
    checkbox.setAttribute('aria-label', `Include ${language.name} in Run all`);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) included.add(language.id);
      else included.delete(language.id);
    });
    const button = element('button', { type: 'button', className: 'button', textContent: 'Run' });
    button.setAttribute('aria-label', `Run ${language.name}`);
    button.addEventListener('click', () => run([language.id]));

    const group = groups.find((candidate) => candidate.id === language.group);
    return element('tr', { id: `row-${language.id}`, className: `group-${language.group}` }, [
      element('td', { className: 'include' }, [checkbox]),
      element('th', { scope: 'row', className: 'language' }, [
        element('span', { className: 'language-name' }, [
          element('span', { className: 'swatch' }),
          element('span', { textContent: language.name }),
        ]),
        element('span', { className: 'language-detail', textContent: group.name }),
        element('span', { className: 'language-detail', dataset: { version: '' }, textContent: language.toolchain }),
      ]),
      element('td', { className: 'number', dataset: { cell: 'download' } }),
      element('td', { className: 'number', dataset: { cell: 'startup' } }),
      ...benchmarks.map((benchmark) => element('td', { className: 'number', dataset: { cell: benchmark.id } })),
      element('td', { className: 'action' }, [button]),
    ]);
  });

  table.replaceChildren(element('thead', {}, [head]), element('tbody', {}, body));
}

function fillCell(cell, main, detail, { muted = false, critical = false } = {}) {
  cell.replaceChildren(
    element('span', { className: `cell-main${muted ? ' is-muted' : ''}${critical ? ' is-critical' : ''}`, textContent: main }),
    ...(detail ? [element('span', { className: 'cell-detail', textContent: detail })] : []),
  );
}

function renderTable() {
  for (const language of languages) {
    const row = document.querySelector(`#row-${language.id}`);
    const load = loads[language.id];
    const isRunning = running?.language === language.id;

    const download = row.querySelector('[data-cell="download"]');
    if (load) fillCell(download, formatBytes(load.bytes));
    else if (language.estimate) fillCell(download, `≈ ${formatBytes(language.estimate)}`, 'estimate', { muted: true });
    else fillCell(download, '-', '', { muted: true });

    const startup = row.querySelector('[data-cell="startup"]');
    if (load) fillCell(startup, formatMs(load.startup));
    else fillCell(startup, isRunning && !running.benchmark ? 'loading…' : '-', '', { muted: true });

    if (load?.version) row.querySelector('[data-version]').textContent = `${load.version}, ${language.toolchain}`;

    for (const benchmark of benchmarks) {
      const cell = row.querySelector(`[data-cell="${benchmark.id}"]`);
      const result = results[language.id][benchmark.id];
      if (isRunning && running.benchmark === benchmark.id) fillCell(cell, 'running…', '', { muted: true });
      else if (!result) fillCell(cell, '-', '', { muted: true });
      else if (!result.correct) fillCell(cell, '✗ wrong result', `got ${result.value}`, { critical: true });
      else {
        const best = fastest(benchmark.id);
        const factor = result.median / best.result.median;
        fillCell(cell, formatMs(result.median), best.language === language ? 'fastest' : formatFactor(factor));
      }
    }

    row.querySelector('.action button').disabled = Boolean(running) || racing;
  }

  runAllButton.textContent = running ? 'Stop' : 'Run all';
  runAllButton.disabled = racing;
  race.setBlocked(Boolean(running));
}

function showTooltip(benchmark, row, x, y) {
  const best = fastest(benchmark.id);
  const { result } = row;
  const lines = [
    [formatMs(result.median), 'tooltip-value'],
    [`${row.name}, ${benchmark.label}`, 'tooltip-label'],
    [
      best.language.id === row.id
        ? 'Fastest'
        : `${formatFactor(result.median / best.result.median)} the fastest (${best.language.name}, ${formatMs(best.result.median)})`,
    ],
    [`Samples: ${result.samples.map(formatMs).join(', ')}`],
    ...(result.repetitions > 1 ? [[`Each sample averages ${result.repetitions} runs`]] : []),
    [result.correct ? `Checksum ${result.value}: correct` : `Checksum ${result.value}: wrong`],
  ];
  tooltip.replaceChildren(...lines.map(([text, className = '']) => element('div', { className, textContent: text })));
  tooltip.hidden = false;
  const box = tooltip.getBoundingClientRect();
  const left = Math.min(x + 16, window.innerWidth - box.width - 8);
  const top = y + 16 + box.height > window.innerHeight ? y - box.height - 16 : y + 16;
  tooltip.style.left = `${left + window.scrollX}px`;
  tooltip.style.top = `${top + window.scrollY}px`;
}

function hideTooltip() {
  tooltip.hidden = true;
}

function renderCharts() {
  const medians = languages.flatMap((language) =>
    Object.values(results[language.id])
      .filter((result) => result.correct)
      .map((result) => result.median),
  );
  const domain = logDomain(medians);

  for (const benchmark of benchmarks) {
    const figure = charts.querySelector(`[data-benchmark="${benchmark.id}"]`);
    const rows = languages.map((language) => ({
      id: language.id,
      name: language.name,
      group: language.group,
      result: results[language.id][benchmark.id],
      running: running?.language === language.id && running.benchmark === benchmark.id,
    }));
    renderChart(figure.querySelector('.chart-plot'), {
      benchmark,
      rows,
      domain,
      onFocus: (row, x, y) => showTooltip(benchmark, row, x, y),
      onBlur: hideTooltip,
    });
  }
}

function buildCharts() {
  charts.replaceChildren(
    ...benchmarks.map((benchmark) =>
      element('figure', { className: 'chart', dataset: { benchmark: benchmark.id } }, [
        element('figcaption', {}, [
          element('span', { className: 'chart-title', textContent: benchmark.label }),
          element('span', { className: 'chart-measures', textContent: benchmark.measures }),
        ]),
        element('div', { className: 'chart-plot' }),
      ]),
    ),
  );
}

function render() {
  renderTable();
  renderCharts();
}

function buildLegendAndGroups() {
  document.querySelector('#legend').replaceChildren(
    ...groups.map((group) =>
      element('li', { className: `group-${group.id}` }, [
        element('span', { className: 'swatch' }),
        element('span', { textContent: group.name }),
      ]),
    ),
  );
  document.querySelector('#groups').replaceChildren(
    ...groups.flatMap((group) => {
      const members = languages.filter((language) => language.group === group.id).map((language) => language.name);
      return [
        element('dt', { className: `group-${group.id}` }, [
          element('span', { className: 'swatch' }),
          element('span', { textContent: `${group.name}: ${members.join(', ')}` }),
        ]),
        element('dd', { textContent: group.summary }),
      ];
    }),
  );
}

function buildSource() {
  const tabs = document.querySelector('#source-tabs');
  const code = document.querySelector('#source-code');
  const buttons = languages.map((language) => {
    const tab = element('button', { type: 'button', className: 'tab', textContent: language.file, role: 'tab' });
    tab.addEventListener('click', async () => {
      for (const other of buttons) other.setAttribute('aria-selected', String(other === tab));
      code.textContent = (await sources[language.id]()).default;
    });
    return tab;
  });
  tabs.replaceChildren(...buttons);
  buttons[0].click();
}

runAllButton.addEventListener('click', () => {
  if (running) stop();
  else run(languages.filter((language) => included.has(language.id)).map((language) => language.id));
});

const race = createRace({
  onBusyChange(busy) {
    racing = busy;
    render();
  },
});
buildTable();
buildCharts();
buildLegendAndGroups();
buildSource();
render();
setStatus('Press Run all to race. The whole race takes about 30 seconds.');
new ResizeObserver(() => renderCharts()).observe(charts);
