// lemonDebug.start() or ?debug. Driver waits count as callback time.
// WebGL timers measure elapsed work, not device utilization.
export function diagnostics(canvas, ready) {
  const perf = performance, doc = document;
  const round = x => Math.round(x * 100) / 100;
  const average = (sum, n, empty = null) => n ? round(sum / n) : empty;
  let bytes = 0; // Exclude cache hits and the worker reusing a preload.
  for (const kind of ['navigation', 'resource'])
    for (const entry of perf.getEntriesByType(kind))
      if (entry.startTime <= ready && entry.transferSize !== 0) bytes += entry.encodedBodySize;

  let since = doc.hidden ? null : perf.now(), visibleMs = 0;
  let frames = 0, work = 0, elapsed = 0, samples = 0, peak = 0;
  let driver, gl, ext, query, sampled;
  const recent = [];
  function heap() {
    const used = perf.memory?.usedJSHeapSize;
    if (used == null) return 'Unavailable';
    peak = Math.max(peak, used);
    return round(used / 1048576);
  }
  const initial = heap();
  const timer = setInterval(() => {
    if (!doc.hidden) heap();
  }, 1000);

  // Never wait for the GPU. Attribute delayed results to the measured frame.
  const live = () => !driver.lost && !gl.isContextLost();
  function collect(discard) {
    if (!query) return;
    if (!discard && live() && !gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
      sampled.gpu = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      elapsed += sampled.gpu;
      samples++;
    }
    if (live()) gl.deleteQuery(query);
    query = sampled = null;
  }
  function visibility() {
    const now = perf.now();
    if (since !== null) visibleMs += now - since;
    since = doc.hidden ? null : now;
    recent.length = 0;
  }
  doc.addEventListener('visibilitychange', visibility);
  // Reuse an expired frame unless it still owns the GPU timer.
  function trim(now) {
    let spare;
    while (recent[0]?.at <= now - 1000) spare = recent.shift();
    if (spare !== sampled) return spare;
  }
  function report(total) {
    collect();
    const now = perf.now(), active = since === null ? 0 : now - since;
    const span = total ? visibleMs + active : Math.min(active, 1000);
    let count = frames, cpu = work, gpu = elapsed, n = samples;
    if (!total) {
      trim(now);
      count = recent.length;
      cpu = gpu = n = 0;
      for (const frame of recent) {
        cpu += Math.min(frame.work, frame.at - (now - span));
        if (frame.gpu != null) {
          gpu += frame.gpu;
          n++;
        }
      }
    }
    return {
      'Visible time (s)': round(span / 1000),
      'Game FPS': average(1000 * count, span, 0),
      'CPU callback (ms/frame)': average(cpu, count),
      'CPU callback (% wall time)': average(100 * cpu, span, 0),
      'GPU (ms/frame)': average(gpu, n, ext ? null : 'Unavailable'),
      'GPU samples': n,
      'JS heap (MiB, approx.)': heap(),
      ...(total && typeof initial === 'number' && {
        'Initial heap (MiB)': initial,
        'Sampled peak heap (MiB)': round(peak / 1048576),
      }),
      'Ready (ms)': round(ready),
      'Startup transfer (KiB)': round(bytes / 1024),
      'Canvas (px)': canvas.width + ' × ' + canvas.height,
    };
  }
  console.log('Monitoring started. Use lemonDebug.snapshot() for current stats or lemonDebug.stop() for the session summary.');
  return {
    snapshot: () => report(false),
    stop() {
      clearInterval(timer);
      doc.removeEventListener('visibilitychange', visibility);
      const summary = report(true);
      collect(true);
      return summary;
    },
    begin(renderer) {
      if (driver !== renderer) {
        collect(true);
        driver = renderer;
        gl = renderer.getContext();
        ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      }
      if (!ext || frames % 6) return;
      collect();
      if (query) return;
      gl.getParameter(ext.GPU_DISJOINT_EXT);
      query = gl.createQuery();
      if (query) gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    },
    end(now) {
      if (query && !sampled) gl.endQuery(ext.TIME_ELAPSED_EXT);
      const at = perf.now();
      const frame = trim(at) || {};
      frame.at = at;
      frame.work = at - now;
      frame.gpu = null;
      if (query) sampled ??= frame;
      frames++;
      work += frame.work;
      recent.push(frame);
    },
  };
}
