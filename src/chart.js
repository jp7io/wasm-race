import { formatMs, formatTick } from './format.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const ROW_HEIGHT = 32;
const LABEL_COLUMN = 128;
const VALUE_ROOM = 64;
const AXIS_HEIGHT = 24;
const DOT_RADIUS = 4;
const LABEL_GAP = 8;

function svg(name, attributes, parent) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

export function logDomain(values) {
  if (!values.length) return [1, 1000];
  const low = 10 ** Math.floor(Math.log10(Math.min(...values)));
  const high = 10 ** Math.ceil(Math.log10(Math.max(...values)));
  return [low, Math.max(high, low * 100)];
}

/**
 * @param {HTMLElement} container
 * @param {{benchmark: object, rows: object[], domain: number[], onFocus: Function, onBlur: Function}} options
 */
export function renderChart(container, { benchmark, rows, domain, onFocus, onBlur }) {
  const width = container.clientWidth;
  const plotHeight = rows.length * ROW_HEIGHT;
  const height = plotHeight + AXIS_HEIGHT;
  container.replaceChildren();
  const root = svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'group' }, container);
  root.setAttribute('aria-label', `${benchmark.label}: time per language, log scale`);

  const [low, high] = domain.map(Math.log10);
  const plotLeft = LABEL_COLUMN;
  const plotRight = width - VALUE_ROOM;
  const x = (ms) => plotLeft + ((Math.log10(ms) - low) / (high - low)) * (plotRight - plotLeft);

  for (let power = low; power <= high; power++) {
    const tickX = x(10 ** power);
    svg('line', { x1: tickX, x2: tickX, y1: 0, y2: plotHeight, class: 'gridline' }, root);
    svg('text', { x: tickX, y: height - LABEL_GAP, class: 'tick', 'text-anchor': 'middle' }, root).textContent =
      formatTick(10 ** power);
  }
  svg('line', { x1: plotLeft, x2: plotRight, y1: plotHeight, y2: plotHeight, class: 'axis' }, root);

  rows.forEach((row, index) => {
    const top = index * ROW_HEIGHT;
    const middle = top + ROW_HEIGHT / 2;
    const group = svg('g', { class: `chart-row group-${row.group}` }, root);
    svg('rect', { x: 0, y: top, width, height: ROW_HEIGHT, class: 'band' }, group);
    svg('text', { x: 0, y: middle, class: 'row-label', 'dominant-baseline': 'central' }, group).textContent = row.name;

    if (!row.result) {
      svg('text', { x: plotLeft, y: middle, class: 'row-empty', 'dominant-baseline': 'central' }, group).textContent =
        row.running ? 'running…' : 'not run';
      return;
    }

    const dotX = x(row.result.median);
    svg('circle', { cx: dotX, cy: middle, r: DOT_RADIUS, class: 'dot' }, group);
    svg('text', { x: dotX + DOT_RADIUS + LABEL_GAP, y: middle, class: 'value', 'dominant-baseline': 'central' }, group)
      .textContent = row.result.correct ? formatMs(row.result.median) : 'wrong result';

    group.setAttribute('tabindex', '0');
    group.setAttribute('aria-label', `${row.name}: ${formatMs(row.result.median)}`);
    const show = (event) => {
      group.classList.add('is-active');
      const box = group.querySelector('.dot').getBoundingClientRect();
      onFocus(row, event?.clientX ?? box.right, event?.clientY ?? box.top);
    };
    const hide = () => {
      group.classList.remove('is-active');
      onBlur();
    };
    group.addEventListener('pointermove', show);
    group.addEventListener('pointerleave', hide);
    group.addEventListener('focus', () => show());
    group.addEventListener('blur', hide);
  });
}
