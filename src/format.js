export function formatMs(ms) {
  if (ms >= 10_000) return `${(ms / 1000).toFixed(1)} s`;
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`;
  if (ms >= 100) return `${Math.round(ms)} ms`;
  if (ms >= 10) return `${ms.toFixed(1)} ms`;
  if (ms >= 1) return `${ms.toFixed(2)} ms`;
  return `${ms.toFixed(3)} ms`;
}

export function formatTick(ms) {
  return ms >= 1000 ? `${ms / 1000} s` : `${ms} ms`;
}

export function formatBytes(bytes) {
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  if (bytes >= 1e3) return `${Math.round(bytes / 1e3)} KB`;
  return `${bytes} B`;
}

export function formatFactor(factor) {
  return factor < 10 ? `${factor.toFixed(1)}×` : `${Math.round(factor)}×`;
}

const PLACES = ['1st', '2nd', '3rd'];

export function formatPlace(position) {
  return PLACES[position - 1] ?? `${position}th`;
}
