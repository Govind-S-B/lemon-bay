import { test, equal, install, mockGL, checkFields, dispatch } from './session.mjs';
import { diagnostics } from '../src/developer/debug.js';

function setup(t, supported = true) {
  let now = 0;
  const memory = supported ? { usedJSHeapSize: 10 * 1048576 } : undefined;
  const entry = (startTime, transferSize, encodedBodySize) => ({ startTime, transferSize, encodedBodySize });
  const resources = [entry(4, 2348, 2048), entry(5, 0, 2048), entry(322, 1324, 1024)];
  const performance = { now: () => now, memory, getEntriesByType: type => type === 'resource' ? resources : [] };
  let sample;
  const clear = t.mock.fn();
  install(t, {
    performance, document: new EventTarget(), clearInterval: clear,
    setInterval(fn) { sample ??= fn; return 42; },
  });
  const [log, table] = ['log', 'table'].map(name => t.mock.method(console, name, () => {}));
  const gl = mockGL({
    getExtension: () => supported ? {} : null,
    getParameter: () => false,
    isContextLost: () => false,
    getQueryParameter: (_, key) => key === gl.QUERY_RESULT_AVAILABLE ? true : 2000000,
    deleteQuery: t.mock.fn(),
  });
  const renderer = { getContext: () => gl };
  const { begin, end, stop, snapshot } = diagnostics({ width: 800, height: 600 }, 321);
  return {
    snapshot, stop, memory, renderer, gl, log, table, clear, sample,
    time(ms) { now = ms; },
    frame(ms) {
      now = ms;
      begin(renderer);
      now += 5;
      end(ms);
    },
    hide(hidden) {
      document.hidden = hidden;
      dispatch(document, 'visibilitychange');
    },
  };
}

test('monitor stays quiet and snapshots leave the session totals intact', (t) => {
  const s = setup(t);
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
  checkFields(s.snapshot(), {
    'Game FPS': 2,
    'GPU samples': 0,
    'JS heap (MiB, approx.)': 15,
  });
  checkFields(s.stop(), {
    'Ready (ms)': 321,
    'Startup transfer (KiB)': 2,
    'Visible time (s)': 2,
    'Game FPS': 1.5,
    'CPU callback (% wall time)': 0.75,
    'GPU (ms/frame)': 2,
    'Sampled peak heap (MiB)': 30,
  });
  equal(s.log.mock.callCount(), 1);
  equal(s.table.mock.callCount(), 0);
  equal(s.gl.deleteQuery.mock.callCount(), 1);
  equal(s.clear.mock.calls[0].arguments[0], 42);
});

test('idle snapshot expires old frames and missing counters are explicit', (t) => {
  const s = setup(t, false);
  s.frame(100);
  s.time(2000);
  equal(s.snapshot()['Game FPS'], 0);
  checkFields(s.stop(), {
    'Game FPS': 0.5,
    'GPU (ms/frame)': 'Unavailable',
    'JS heap (MiB, approx.)': 'Unavailable',
  });
});

test('restoring the same context cannot reuse a GPU query from the previous renderer', t => {
  const s = setup(t);
  s.frame(10);
  s.renderer.lost = true;
  equal(s.snapshot()['GPU samples'], 0);
  equal(s.gl.deleteQuery.mock.callCount(), 0);
  s.stop();
});
