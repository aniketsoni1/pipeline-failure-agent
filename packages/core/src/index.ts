export * from './categories.js';
export * from './model.js';
export * from './result.js';
export * from './connector.js';
export * from './schemas.js';

// eslint-disable-next-line no-control-regex -- colours of a terminal begin with the control character ESC
const ANSI = /\u001b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\))/g;

/** Take the colours of a terminal out of a line. They stand between a name and its value. */
export function stripAnsi(text: string): string {
  return text.includes('\u001b') ? text.replace(ANSI, '') : text;
}

/** Deterministic id helper — stable across runs given the same seed. */
export function shortId(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).padStart(7, '0').slice(0, 7);
}
