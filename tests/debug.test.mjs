import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnostics } from '../game/debug.js';

function setup(t, supported) {
  let now = 0;
  const memory = supported ? { usedJSHeapSize: 10 * 1048576 } : undefined;
  const doc = new EventTarget();
  const perf = { now: () => now, memory, getEntriesByType: () => [] };
  for (const [name, value] of Object.entries({ performance: perf, document: doc })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const log = t.mock.method(console, 'log', () => {});
  const table = t.mock.method(console, 'table', () => {});
  const interval = t.mock.method(globalThis, 'setInterval', () => 42);
  const clear = t.mock.method(globalThis, 'clearInterval', () => {});
  const gl = {
    getExtension: () => supported ? {} : null,
    getParameter: () => false,
    isContextLost: () => false,
    createQuery: () => ({}),
    beginQuery() {},
    endQuery() {},
    QUERY_RESULT_AVAILABLE: 1,
    getQueryParameter: (_, key) => key === 1 ? true : 2000000,
    deleteQuery: t.mock.fn(),
  };
  const renderer = { getContext: () => gl };
  const monitor = diagnostics({ width: 800, height: 600 }, 321);
  return {
    monitor, memory, gl, log, table, clear,
    sample: interval.mock.calls[0].arguments[0],
    time(ms) { now = ms; },
    frame(ms) {
      now = ms;
      monitor.begin(renderer);
      now += 5;
      monitor.end(ms);
    },
    hide(hidden) {
      doc.hidden = hidden;
      doc.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

test('monitor stays quiet and snapshots leave the session totals intact', (t) => {
  const s = setup(t, true);
  s.frame(100);
  s.time(1000);
  s.memory.usedJSHeapSize *= 3;
  s.sample();
  s.memory.usedJSHeapSize /= 2;
  s.hide(true);
  s.time(7000);
  s.hide(false);
  s.frame(7100);
  s.frame(7200);
  s.time(8000);
  const current = s.monitor.snapshot();
  assert.equal(current['Game FPS'], 2);
  assert.equal(current['GPU samples'], 0);
  assert.equal(current['JS heap (MiB, approx.)'], 15);
  const total = s.monitor.stop();
  assert.equal(total['Ready (ms)'], 321);
  assert.equal(total['Visible time (s)'], 2);
  assert.equal(total['Game FPS'], 1.5);
  assert.equal(total['CPU callback (% wall time)'], 0.75);
  assert.equal(total['GPU (ms/frame)'], 2);
  assert.equal(total['Sampled peak heap (MiB)'], 30);
  assert.equal(s.log.mock.callCount(), 1);
  assert.equal(s.table.mock.callCount(), 0);
  assert.equal(s.gl.deleteQuery.mock.callCount(), 1);
  assert.equal(s.clear.mock.calls[0].arguments[0], 42);
});

test('idle snapshot expires old frames and missing counters are explicit', (t) => {
  const s = setup(t, false);
  s.frame(100);
  s.time(2000);
  assert.equal(s.monitor.snapshot()['Game FPS'], 0);
  const total = s.monitor.stop();
  assert.equal(total['Game FPS'], 0.5);
  assert.equal(total['GPU (ms/frame)'], 'Unavailable');
  assert.equal(total['JS heap (MiB, approx.)'], 'Unavailable');
});
