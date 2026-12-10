import './tokens.css';
import './style.css';
import { benchmarks, isCorrect, median } from './benchmarks.js';
import { logDomain, renderChart } from './chart.js';
import { element } from './dom.js';
import { formatBytes, formatFactor, formatMs, formatPlace } from './format.js';
import { groups, languages, sources } from './languages.js';
import { createRace } from './race.js';
import { heavy } from './workload.js';

const LAPS = 3;

const results = Object.fromEntries(languages.map((language) => [language.id, {}]));
const loads = {};
const finishes = {};

const table = document.querySelector('#results');
const charts = document.querySelector('#charts');
const tooltip = document.querySelector('#tooltip');

let renderFrame = 0;

function scheduleRender() {
  renderFrame ||= requestAnimationFrame(() => {
    renderFrame = 0;
    render();
  });
}

const race = createRace({
  laps: LAPS,
  stages: benchmarks,
  onStart() {
    for (const language of languages) {
      results[language.id] = {};
      delete loads[language.id];
      delete finishes[language.id];
    }
    scheduleRender();
  },
  onLoaded(languageId, load) {
    loads[languageId] = load;
    scheduleRender();
  },
  onStage(languageId, { benchmark: benchmarkId, value, ms }) {
    const benchmark = benchmarks.find((candidate) => candidate.id === benchmarkId);
    const result = (results[languageId][benchmarkId] ??= { laps: [], correct: true });
    result.laps.push(ms);
    result.value = value;
    result.correct &&= isCorrect(benchmark, value);
    result.median = median(result.laps);
    result.complete = result.laps.length === LAPS;
    scheduleRender();
  },
  onFinished(languageId, finish) {
    finishes[languageId] = finish;
    scheduleRender();
  },
  onEnd: scheduleRender,
});

function fastest(benchmarkId) {
  let best = null;
  for (const language of languages) {
    const result = results[language.id][benchmarkId];
    if (result?.complete && result.correct && (!best || result.median < best.result.median)) best = { language, result };
  }
  return best;
}

function buildTable() {
  const head = element('tr', {}, [
    element('th', { scope: 'col', textContent: 'Language' }),
    element('th', { scope: 'col', className: 'number', textContent: 'Download' }),
    element('th', { scope: 'col', className: 'number', textContent: 'Startup' }),
    ...benchmarks.map((benchmark) =>
      element('th', { scope: 'col', className: 'number' }, [
        element('span', { className: 'benchmark-name', textContent: benchmark.label }),
        element('span', { className: 'benchmark-measures', textContent: benchmark.measures.split(': ').pop() }),
      ]),
    ),
    element('th', { scope: 'col', className: 'number' }, [
      element('span', { className: 'benchmark-name', textContent: 'Race' }),
      element('span', { className: 'benchmark-measures', textContent: `all ${LAPS} laps` }),
    ]),
  ]);

  const body = languages.map((language) => {
    const group = groups.find((candidate) => candidate.id === language.group);
    return element('tr', { id: `row-${language.id}`, className: `group-${language.group}` }, [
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
      element('td', { className: 'number', dataset: { cell: 'race' } }),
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

function shownValue(benchmark, value) {
  return benchmark.hex ? Number(value).toString(16) : value;
}

function renderTable() {
  for (const language of languages) {
    const row = document.querySelector(`#row-${language.id}`);
    const load = loads[language.id];
    const running = race.currentStage(language.id);

    const download = row.querySelector('[data-cell="download"]');
    if (load) fillCell(download, formatBytes(load.bytes));
    else if (language.estimate) fillCell(download, `≈ ${formatBytes(language.estimate)}`, 'estimate', { muted: true });
    else fillCell(download, '-', '', { muted: true });

    const startup = row.querySelector('[data-cell="startup"]');
    if (load) fillCell(startup, formatMs(load.startup));
    else fillCell(startup, race.isLoading(language.id) ? 'loading…' : '-', '', { muted: true });

    if (load?.version) row.querySelector('[data-version]').textContent = `${load.version}, ${language.toolchain}`;

    for (const benchmark of benchmarks) {
      const cell = row.querySelector(`[data-cell="${benchmark.id}"]`);
      const result = results[language.id][benchmark.id];
      if (!result) fillCell(cell, running === benchmark.id ? 'running…' : '-', '', { muted: true });
      else if (!result.correct) fillCell(cell, '✗ wrong result', `got ${shownValue(benchmark, result.value)}`, { critical: true });
      else if (!result.complete) fillCell(cell, formatMs(result.median), `lap ${result.laps.length} of ${LAPS}`, { muted: true });
      else {
        const best = fastest(benchmark.id);
        fillCell(cell, formatMs(result.median), best.language === language ? 'fastest' : formatFactor(result.median / best.result.median));
      }
    }

    const finish = finishes[language.id];
    const raceCell = row.querySelector('[data-cell="race"]');
    if (!finish) fillCell(raceCell, '-', '', { muted: true });
    else fillCell(raceCell, formatMs(finish.elapsed), finish.place ? formatPlace(finish.place) : '');
  }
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
    [`Laps: ${result.laps.map(formatMs).join(', ')} (median shown)`],
    [`${benchmark.hex ? 'Image hash' : 'Checksum'} ${shownValue(benchmark, result.value)}: ${result.correct ? 'correct' : 'wrong'}`],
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
  const complete = (result) => (result?.complete && result.correct ? result : undefined);
  const medians = languages.flatMap((language) =>
    Object.values(results[language.id])
      .filter(complete)
      .map((result) => result.median),
  );
  const domain = logDomain(medians);

  for (const benchmark of benchmarks) {
    const figure = charts.querySelector(`[data-benchmark="${benchmark.id}"]`);
    const rows = languages.map((language) => ({
      id: language.id,
      name: language.name,
      group: language.group,
      result: complete(results[language.id][benchmark.id]),
      running: Boolean(race.currentStage(language.id)),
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

document.querySelector(`[data-workload="${heavy ? 'heavy' : 'light'}"]`).setAttribute('aria-current', 'page');
buildTable();
buildCharts();
buildLegendAndGroups();
buildSource();
render();
new ResizeObserver(() => renderCharts()).observe(charts);
