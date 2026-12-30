// Loaded on demand by lemonDebug.start() or ?debug. Callback time includes
// driver waits. WebGL timers measure elapsed work, not device utilization.
export function diagnostics(canvas, ready) {
  const round = (x) => Math.round(x * 100) / 100;
  const bytes = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
    .filter((entry) => entry.startTime <= ready)
    .reduce((sum, entry) => sum + entry.encodedBodySize, 0);
  let visibleSince = document.hidden ? null : performance.now();
  let visibleMs = 0, frames = 0, work = 0, elapsed = 0, samples = 0;
  let driver, gl, ext, query, measuring, sampledFrame;
  const recent = [];
  let peak = 0;
  function heap() {
    const used = performance.memory?.usedJSHeapSize;
    if (used == null) return 'Unavailable';
    peak = Math.max(peak, used);
    return round(used / 1048576);
  }
  const initial = heap();
  const timer = setInterval(() => {
    if (!document.hidden) heap();
  }, 1000);

  function discardQuery() {
    if (query && !gl.isContextLost()) gl.deleteQuery(query);
    query = sampledFrame = null;
  }
  // Never wait for the GPU. Attribute delayed results to the measured frame.
  function collect() {
    if (!query) return;
    if (!gl.isContextLost() && !gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
      sampledFrame.gpu = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      elapsed += sampledFrame.gpu;
      samples++;
    }
    discardQuery();
  }
  function visibility() {
    const now = performance.now();
    if (visibleSince !== null) visibleMs += now - visibleSince;
    visibleSince = document.hidden ? null : now;
    recent.length = 0;
  }
  document.addEventListener('visibilitychange', visibility);
  function trim(now) {
    while (recent.length && recent[0].at <= now - 1000) recent.shift();
  }
  function report(total) {
    collect();
    const now = performance.now();
    const active = visibleSince === null ? 0 : now - visibleSince;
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
    const current = heap();
    return {
      'Visible time (s)': round(span / 1000),
      'Game FPS': span ? round((1000 * count) / span) : 0,
      'CPU callback (ms/frame)': count ? round(cpu / count) : null,
      'CPU callback (% wall time)': span ? round((100 * cpu) / span) : 0,
      'GPU (ms/frame)': n ? round(gpu / n) : ext ? null : 'Unavailable',
      'GPU samples': n,
      'JS heap (MiB, approx.)': current,
      ...(total && typeof initial === 'number' && {
        'Initial heap (MiB)': initial,
        'Sampled peak heap (MiB)': round(peak / 1048576),
      }),
      'Ready (ms)': round(ready),
      'Startup resources (KiB)': round(bytes / 1024),
      'Canvas (px)': canvas.width + ' × ' + canvas.height,
    };
  }
  console.log('Monitoring started. Use lemonDebug.snapshot() for current stats or lemonDebug.stop() for the session summary.');
  return {
    snapshot: () => report(false),
    stop() {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      const summary = report(true);
      discardQuery();
      return summary;
    },
    begin(renderer) {
      if (driver !== renderer) {
        discardQuery();
        driver = renderer;
        gl = renderer.getContext();
        ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      }
      if (!ext || frames % 6) return;
      collect();
      if (query) return;
      gl.getParameter(ext.GPU_DISJOINT_EXT);
      query = gl.createQuery();
      if (query) {
        gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
        measuring = true;
      }
    },
    end(now) {
      if (measuring) gl.endQuery(ext.TIME_ELAPSED_EXT);
      const at = performance.now();
      const frame = { at, work: at - now };
      if (measuring) sampledFrame = frame;
      measuring = false;
      frames++;
      work += frame.work;
      trim(at);
      recent.push(frame);
    },
  };
}
