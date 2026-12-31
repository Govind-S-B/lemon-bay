// Run against the same compressed module as the game, with a deterministic script and audio clock.
// Usage: node soundboard/review/render.mjs URL output-directory [sample-rate]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [url, dir, rate = '48000', ...ids] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
try {
  const p = await browser.newPage();
  p.on('pageerror', (e) => console.log(e));
  await p.goto(new URL('art/crest.svg', url).href);
  await p.evaluate(async (url) => {
    const compressed = await fetch(new URL('art/music', url));
    const data = await new Response(compressed.body.pipeThrough(new DecompressionStream('deflate'))).blob();
    const { create } = await import(URL.createObjectURL(new Blob([data], { type: 'text/javascript' })));
    const { scenes, seeded, walks } = await import(new URL('soundboard/scenes.js', url));
    const { phrases, ticks } = await import(new URL('audio/score.js', url));
    window.render = async (sampleRate, id) => {
      const take = /^take[123]$/.test(id) ? +id.at(-1) - 1 : -1;
      const path =
        id === 'links'
          ? phrases.flatMap(([, , next], i) =>
              next.filter((j) => j !== (i + 1) % phrases.length).flatMap((j) => [i, j]),
            )
          : walks[take];
      let cursor = 0;
      const full = id === 'full',
        long = id === 'walk',
        continuous = id === 'continuous',
        session = id === 'session';
      const events = scenes[long || session ? 5 : Number(id) || 0][3].slice();
      if (session)
        for (const [at, i] of [
          [187, 1],
          [245, 2],
          [348, 3],
          [415, 1],
          [501, 4],
          [610, 2],
          [649, 3],
          [735, 2],
          [821, 1],
        ])
          events.push(...scenes[i][3].map(([t, ...rest]) => [t + at, ...rest]));
      const total = path
        ? Math.ceil(path.reduce((s, i) => s + ticks[i], 0) / 20 + 0.5)
        : full
          ? 184
          : long || continuous
            ? 360
            : session
              ? 900
              : 36;
      let now = 0,
        queue = new Map(),
        serial = 0,
        plans = [],
        cpu = [],
        bytes = 0,
        sources = [];
      const ac = new OfflineAudioContext(1, sampleRate * total, sampleRate);
      const ctx = {
        get currentTime() {
          return now;
        },
        createBuffer: (...a) => {
          bytes += 4 * a[1];
          return ac.createBuffer(...a);
        },
        createGain: () => ac.createGain(),
        destination: ac.destination,
        createBufferSource: () => {
          let s = ac.createBufferSource();
          const play = s.start.bind(s),
            stop = s.stop.bind(s);
          s.start = (at) => {
            s.reviewAt = at;
            play(at);
          };
          s.stop = (at) => {
            s.reviewEnd = at;
            stop(at);
          };
          sources.push(s);
          return s;
        },
      };
      const timer = window.setTimeout,
        cancel = window.clearTimeout;
      window.setTimeout = (cb, ms) => {
        queue.set(++serial, [now + ms / 1000, cb]);
        return serial;
      };
      window.clearTimeout = (i) => queue.delete(i);
      function measure(type, fn) {
        const before = performance.now();
        fn();
        cpu.push([type, now, +(performance.now() - before).toFixed(3)]);
      }
      try {
        let engine = create(
          ctx,
          seeded(path ? 800 + take : 528),
          (i, start, end) => plans.push([i, start, end]),
          path ? () => path[++cursor] ?? -3 : full ? (i) => (i + 1) % 26 : null,
          continuous ? () => true : undefined,
        );
        measure('lead', () => engine.play(path ? path[0] : full ? 0 : -1));
        for (let [t, ...args] of events) setTimeout(() => engine.cue(...args), 1000 * t);
        while (queue.size) {
          const [k, [at, cb]] = [...queue].sort((a, b) => a[1][0] - b[1][0])[0];
          if (at > total) break;
          queue.delete(k);
          now = at;
          measure(events.find((e) => Math.abs(e[0] - at) < 0.0001)?.[1] ?? 'phrase', cb);
        }
      } finally {
        window.setTimeout = timer;
        window.clearTimeout = cancel;
      }
      const live = [];
      for (const source of sources) {
        const start = source.reviewAt,
          end = Math.min(total, source.reviewEnd ?? (source.loop ? Infinity : start + source.buffer.duration));
        const size = source.buffer.length * 4;
        if (end > start) live.push([start, size], [end, -size]);
      }
      let maxVoices = 0,
        maxPlayingBytes = 0,
        nVoices = 0,
        playingBytes = 0;
      for (const [, delta] of live.sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
        playingBytes += delta;
        nVoices += Math.sign(delta);
        maxVoices = Math.max(maxVoices, nVoices);
        maxPlayingBytes = Math.max(maxPlayingBytes, playingBytes);
      }
      const output = await ac.startRendering();
      const samples = (window.y = output.getChannelData(0));
      let power = 0,
        peak = 0,
        jump = 0;
      for (let j = 0; j < samples.length; j++) {
        power += samples[j] ** 2;
        peak = Math.max(peak, Math.abs(samples[j]));
        jump = Math.max(jump, Math.abs(samples[j] - (samples[j - 1] || 0)));
      }
      return {
        sampleRate,
        total,
        peak,
        jump,
        rms: Math.sqrt(power / samples.length),
        bytes,
        maxVoices,
        maxPlayingBytes,
        cpu,
        plans,
      };
    };
  }, url);
  for (const id of ids.length ? ids : ['full', '2', '3', 'walk']) {
    const report = await p.evaluate(([rate, id]) => window.render(+rate, id), [rate, id]);
    const file = dir + '/' + id;
    writeFileSync(file + '.json', JSON.stringify(report, null, 2));
    const { cpu, plans, ...rest } = report;
    console.log(id, rest, plans.map((x) => x[0]).join(' '), 'cpu', Math.max(...cpu.map((c) => c[2])));
    writeFileSync(file + '.raw', '');
    for (let k = 0; k < report.total * rate; k += 1048576) {
      const data = await p.evaluate((k) => {
        let s = '';
        const bin = new Uint8Array(y.slice(k, k + 1048576).buffer);
        for (let j = 0; j < bin.length; j += 16384) s += String.fromCharCode(...bin.subarray(j, j + 16384));
        return btoa(s);
      }, k);
      appendFileSync(file + '.raw', Buffer.from(data, 'base64'));
    }
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ar',
      rate,
      '-i',
      file + '.raw',
      '-ar',
      '24000',
      '-af',
      'volume=12dB',
      file + '.wav',
    ]);
  }
} finally {
  await browser.close();
}
