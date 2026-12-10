export const WIDTH = 480;
export const HEIGHT = 320;
export const MAX_ITERATIONS = 255;

/** FNV-1a over every pixel, which all seven languages must reproduce exactly. */
export const EXPECTED_HASH = 0x2514db37;
export const HASH_SEED = 0x811c9dc5;

export function hashPixels(pixels, hash = HASH_SEED) {
  for (const value of pixels) {
    hash ^= value;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

export function pixelsFromHex(hex) {
  const pixels = new Uint8Array(hex.length / 2);
  for (let i = 0; i < pixels.length; i++) pixels[i] = parseInt(hex.substr(i * 2, 2), 16);
  return pixels;
}

export function pixelsFromChars(text) {
  const pixels = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) pixels[i] = text.charCodeAt(i);
  return pixels;
}

/** For modules that write the whole image into their linear memory and return its address. */
export function pixelsFromMemory(exports) {
  return (firstRow, rowCount) => {
    const address = exports.mandelbrot(firstRow, rowCount);
    return new Uint8Array(exports.memory.buffer, address + firstRow * WIDTH, rowCount * WIDTH).slice();
  };
}
