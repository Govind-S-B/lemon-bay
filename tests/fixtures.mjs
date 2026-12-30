import { registerHooks } from 'node:module';
export { default as assert } from 'node:assert/strict';
export { test } from 'node:test';

// Mirror the browser's import map only while a test loads the game.
export function mapThree() {
  const url = new URL('../vendor/three.module.js', import.meta.url).href;
  return registerHooks({
    resolve(name, context, next) {
      return name === 'three' ? { url, shortCircuit: true } : next(name, context);
    },
  });
}

// Constants are their own names. By default only create* returns a fresh
// handle. A test can substitute a different stub for every missing method.
export function mockGL(methods, fallback) {
  return new Proxy(methods, {
    get(target, key) {
      if (key in target) return target[key];
      if (key.toUpperCase() === key) return key;
      if (fallback) return fallback;
      return key.startsWith('create') ? () => ({}) : () => {};
    },
  });
}

export function canvasFor(gl, size) {
  return { ...size, getContext: () => gl, addEventListener() {} };
}

// Isolate the cache and pan tests from the cost of generating the meadow.
export function sceneryFixture(T, moving = false) {
  const motion = { patches: [], cull() {} };
  if (moving) motion.patches.push([-400, 400, -400, 400, 0, 1]);
  return { air: new T.Group(), motion, cull() {} };
}
