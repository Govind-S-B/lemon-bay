import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { hash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { entries, exits, returns, phrases, ticks } from '../src/audio/score.js';
import { routes, lines, quiet, preferred } from '../src/audio/music.js';
import { director } from '../src/audio/director.js';
import { flute } from '../src/audio/flute.js';
import create from '../src/audio/engine.js';

const bank = readFileSync(new URL('../art/music', import.meta.url));
const { attach } = await import('data:text/javascript;base64,' + inflateSync(bank).toString('base64'));
const names = ['Collect', 'Build', 'Upgrade', 'Legendary', 'Coach', 'Match', 'Miss'];
function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
// Fingerprints from the seven effects and half-time Citrus Dash, with seed 45.
const original = JSON.parse(readFileSync(new URL('./audio-approved.json', import.meta.url)));
const pcm = (buffer) => hash('sha256', buffer.getChannelData(0));
function audioDevice() {
  return {
    destination: {},
    currentTime: 1,
    voices: [],
    curves: [],
    targets: [],
    buses: [],
    createBuffer(channels, n, sampleRate) {
      assert.equal(channels, 1);
      const data = new Float32Array(n);
      return { length: n, duration: n / sampleRate, sampleRate, getChannelData: () => data };
    },
    createBufferSource() {
      const voice = {
        connect() {},
        start(t) {
          this.at = t;
        },
        stop(t) {
          this.until = t;
        },
      };
      this.voices.push(voice);
      return voice;
    },
    createGain() {
      const device = this;
      return {
        connect(output) {
          if (output === device.destination) device.buses.push(this);
        },
        gain: {
          setValueCurveAtTime: (values, at, length) => this.curves.push([Array.from(values), at, length]),
          cancelScheduledValues() {
            return this;
          },
          setTargetAtTime(...args) {
            device.targets.push([this, ...args]);
            return this;
          },
        },
      };
    },
  };
}
function advance(t, ctx, seconds) {
  for (let k = 0; k < seconds * 10; k++) {
    ctx.currentTime += 0.1;
    t.mock.timers.tick(100);
  }
}

function openVillage(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1798676875664 });
  const ctx = audioDevice(),
    listeners = {};
  const env = {
    document: { hidden: false },
    localStorage: {},
    addEventListener: (type, fn) => {
      listeners[type] = fn;
    },
    AudioContext: class {
      constructor() {
        return ctx;
      }
    },
  };
  Object.assign(ctx, {
    state: 'running',
    suspend() {
      this.state = 'suspended';
    },
    resume() {
      this.state = 'running';
    },
    close() {
      this.state = 'closed';
    },
  });
  for (const key of Object.keys(env)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
    Object.defineProperty(globalThis, key, { value: env[key], configurable: true });
  }
  const button = {};
  const cue = attach(button);
  assert.equal(ctx.voices.length, 1);
  listeners.pointerup();
  assert.equal(ctx.voices.length, 1);
  return { ctx, listeners, button, cue };
}

test('packed audio is current and below the strict byte cap', () => {
  execFileSync(process.execPath, ['build/pack-audio.mjs', '--check'], { cwd: new URL('../', import.meta.url) });
  // Includes headroom for the loader and game call sites. Also compare release sizes after changing hooks.
  assert.ok(bank.length + 660 < 5000);
});
test('a normal village opening follows Focus in the packed game', (t) => {
  const { ctx, button } = openVillage(t);
  advance(t, ctx, 42);
  assert.deepEqual(ctx.voices.slice(0, 6).map(v => v.buffer.length), ticks.slice(0, 6).map(n => 600*n + 4800));
  assert.ok(ctx.voices[0].at >= 1 && ctx.voices[0].at < 1.05);
  assert.deepEqual(ctx.buses.map((b) => b.gain.value), [0.05, 0.35]);
  button.checked = false;
  button.onchange();
});
test('Focus only favours the eight written Avalon turns', () => {
  assert.deepEqual(preferred, { 5: 6, 7: 8, 9: 10, 11: 12, 13: 14, 15: 16, 19: 20, 23: 24 });
  for (const [from, to] of Object.entries(preferred)) assert.ok(routes[from].includes(to));
});
test('the packed game reproduces the source audio through a paid Rush Hour round', (t) => {
  const { ctx, button, cue } = openVillage(t);
  const reference = audioDevice();
  let seed = Date.now() | 0;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const engine = create(reference, random);
  engine.play();
  const actions = [[0], [1], [2], [4], [3], [7], [5], [6], [8, true]];
  for (const args of actions) {
    engine.cue(...args);
    cue(...args);
  }
  engine.stop();
  button.checked = false;
  button.onchange();
  assert.equal(ctx.voices.length, actions.length + 2);
  assert.deepEqual(ctx.voices.map((v) => pcm(v.buffer)), reference.voices.map((v) => pcm(v.buffer)));
});
test('the seven approved effects match their original PCM exactly', () => {
  assert.equal(original.effects.length, names.length);
  for (const [id, name] of names.entries()) {
    const ctx = audioDevice();
    create(ctx, seeded(45)).cue(id);
    const [{ buffer }] = ctx.voices;
    assert.equal(pcm(buffer), original.effects[id], name);
    assert.equal(buffer.sampleRate, id >= 5 ? 12000 : 24000);
  }
});
test('combo, hire and chain flags do not change a base sound', () => {
  for (const [id, ...args] of [
    [1, 1],
    [2, 2],
    [5, 0, 4],
    [5, 0, 8],
    [5, 1],
  ]) {
    const ctx = audioDevice();
    create(ctx, seeded(45)).cue(id, ...args);
    assert.equal(ctx.voices.length, 1);
    assert.equal(pcm(ctx.voices[0].buffer), original.effects[id], names[id]);
  }
});
test('a burst of deposits plays one ordinary Collect, with no new voice or shortened tail', () => {
  const ctx = audioDevice(),
    m = create(ctx, seeded(45));
  m.cue(0);
  for (const at of [1.2, 1.37, 1.56, 1.74]) {
    ctx.currentTime = at;
    m.cue(0);
  }
  assert.equal(ctx.voices.length, 1);
  assert.equal(ctx.voices[0].until, undefined);
  assert.equal(pcm(ctx.voices[0].buffer), original.effects[0]);
  ctx.currentTime = 2.1;
  m.cue(0);
  assert.equal(ctx.voices.length, 2);
});
test('Half-time Citrus Dash, one paid win, no payout for closing or practice', () => {
  for (const won of [true, false]) {
    const ctx = audioDevice(),
      m = create(ctx, seeded(45));
    try {
      m.cue(7);
      assert.equal(pcm(ctx.voices[0].buffer), original.dash);
      assert.ok(ctx.voices[0].loop);
      m.cue(4);
      assert.equal(ctx.voices.length, 1);
      ctx.currentTime += 20;
      m.cue(8, won);
      m.cue(8, true);
      assert.equal(ctx.voices.length, won ? 3 : 2);
      if (won) assert.equal(pcm(ctx.voices[1].buffer), original.effects[0]);
      const [, start, fade] = ctx.curves.at(-1);
      assert.equal(fade, 2.1);
      assert.equal(start, ctx.voices.at(-1).at);
      assert.equal(ctx.voices[0].until, ctx.currentTime + 1.8);
      assert.deepEqual(ctx.targets.at(-1).slice(1), [0, ctx.currentTime, 0.31]);
    } finally {
      m.stop();
    }
  }
});
test('a rapid rematch or mute fades the previous Rush tail too', () => {
  for (const rematch of [true, false]) {
    const ctx = audioDevice(), m = create(ctx, seeded(45));
    m.cue(7);
    ctx.currentTime += 5;
    m.cue(8);
    const tail = ctx.targets.at(-1)[0];
    ctx.currentTime += 0.1;
    if (rematch) m.cue(7);
    else m.stop();
    assert.ok(ctx.targets.some(([bus, value, time, rate]) =>
      bus === tail && value === 0 && time === ctx.currentTime && rate === 0.035));
    m.stop();
  }
});
test('a Legendary reveal gets a single sound and suppresses the following burst', () => {
  const ctx = audioDevice(),
    m = create(ctx, seeded(45));
  m.cue(3);
  ctx.currentTime += 0.01;
  m.cue(1);
  m.cue(0);
  assert.equal(ctx.voices.length, 1);
  ctx.currentTime += 1;
  m.cue(0);
  assert.equal(ctx.voices.length, 2);
});
test('Avalon Union City with written breaths and legato junctions, including the loop', () => {
  assert.equal(lines.length, 26);
  assert.equal(
    ticks.reduce((a, b) => a + b),
    3024,
  );
  const ctx = audioDevice();
  for (const [i, line] of lines.entries()) {
    assert.ok(routes[i].includes((i + 1) % 26));
    assert.ok(line.every((n, k) => Number.isInteger(n) && (k % 2 ? n >= 2 : n >= 0)));
    if (line.at(-2) === 0) {
      assert.ok(line.at(-1) <= 6);
    } else {
      assert.ok(!exits.includes(i), 'never leave during a slur');
      for (const to of routes[i]) {
        assert.ok(Math.abs(line.at(-2) - lines[to][0]) <= 4, 'slurred notes must be within a major third');
      }
    }
    assert.ok(!exits.includes(i) || routes[i].length > 1);
    const m = create(ctx, seeded(538));
    m.play(i);
    const b = ctx.voices.at(-1).buffer,
      x = b.getChannelData(0);
    assert.equal(b.duration, (ticks[i] + 8) / 20);
    assert.equal(pcm(b), pcm(flute(ctx, line, quiet.includes(i) ? 0.78 : 1, seeded(538))));
    let peak = 0,
      diff = 0;
    for (let j = 1; j < x.length; j++) {
      peak = Math.max(peak, Math.abs(x[j]));
      diff = Math.max(diff, Math.abs(x[j] - x[j - 1]));
    }
    assert.ok(peak > 0.025 && peak < 0.5 && diff < 0.22, phrases[i][0]);
    assert.ok(Math.abs(x[0]) < 0.00001 && Math.abs(x.at(-1)) < 0.00001);
    m.stop();
  }
});
test('a sustained junction carries oscillator and breath state, then changes fingering without a hard splice', () => {
  const ctx = audioDevice();
  let slurs = 0;
  for (const [i, line] of lines.entries()) {
    if (!line.at(-2)) continue;
    for (const j of routes[i]) {
      const random = seeded(100 + i * 26 + j),
        player = [];
      const run = (id, state) =>
        flute(ctx, lines[id], quiet.includes(id) ? 0.78 : 1, random, state).getChannelData(0);
      const left = run(i, player);
      const [time, phase, speed, pressure, , , held] = player;
      assert.equal(held, line.at(-2));
      assert.ok(pressure > 0.01 && speed > 0 && phase > 0);
      const right = run(j, player);
      assert.equal(player[0], time + ticks[j] * 600);
      assert.ok(player[1] > phase);
      const k = ticks[i] * 600;
      assert.ok(Math.abs(left[k] + right[0] - left[k - 1]) < 0.08);
      for (let w = 0; w < 360; w += 120) {
        let power = 0;
        for (let n = w; n < w + 120; n++) power += (left[k + n] + right[n]) ** 2;
        assert.ok(Math.sqrt(power / 120) > 0.003, 'no dropout at a connected note');
      }
      slurs++;
    }
  }
  assert.ok(slurs >= 10);
});
test('11 variable-length passages only branch and end at their written boundaries', () => {
  const starts = routes.flatMap((_, i) => (!i || routes[i - 1].length > 1 ? [i] : []));
  assert.equal(starts.length, 11);
  assert.equal(Math.min(...ticks) / 20, 4.0);
  assert.equal(Math.max(...ticks) / 20, 8.0);
  const durations = starts.map((first, n) => {
    const end = starts[n + 1] ?? routes.length;
    for (let i = first; i < end - 1; i++) {
      assert.deepEqual(routes[i], [i + 1]);
      assert.ok(!exits.includes(i));
    }
    assert.equal(routes[end - 1].length, 3);
    for (const to of routes[end - 1]) assert.ok(starts.includes(to));
    return ticks.slice(first, end).reduce((a, b) => a + b, 0) / 20;
  });
  assert.equal(Math.min(...durations), 10.4);
  assert.equal(Math.max(...durations), 35.3);
  for (const i of entries) assert.ok(starts.includes(i));
});
test('ten minutes of uninterrupted village playback with just one entrance fade', (t) => {
  const { ctx, button } = openVillage(t);
  advance(t, ctx, 600);
  assert.ok(ctx.voices.at(-1).at + ctx.voices.at(-1).buffer.duration >= ctx.currentTime);
  for (let k = 1; k < ctx.voices.length; k++) {
    const prev = ctx.voices[k - 1];
    assert.ok(Math.abs(prev.at + prev.buffer.duration - 0.4 - ctx.voices[k].at) < 1e-6);
  }
  assert.equal(ctx.curves.length, 1);
  button.checked = false;
  button.onchange();
});
test('100 village hours visit the whole graph and change passages only at written exits', () => {
  const random = seeded(529),
    choose = director(random),
    seen = new Set();
  let i = choose(-1),
    time = 0,
    duration = 0,
    songs = 0,
    seconds = 0;
  while (time < 360000) {
    time += ticks[i] / 20;
    duration += ticks[i] / 20;
    const j = choose(i, random() < 0.1);
    if (j < 0) {
      assert.ok(exits.includes(i));
      assert.ok(duration >= 80 && duration < 180);
      songs++;
      seconds += duration;
      duration = 0;
      i = choose(-1);
      assert.ok(entries.includes(i));
    } else {
      assert.ok(routes[i].includes(j));
      seen.add(i + ',' + j);
      i = j;
    }
  }
  assert.equal(seen.size, routes.flat().length);
  assert.ok(Math.abs(seconds + duration - time) < 1e-4);
  assert.ok(seconds / songs > 110 && seconds / songs < 130);
  for (let n = 0; n < 100; n++) assert.ok(returns.includes(choose(-2)));
});
test('busy passages prefer a quieter neighbour but cannot break a locked sequence', () => {
  for (const [i, opts] of routes.entries()) {
    const choose = director(seeded(53));
    const j = choose(i, true);
    assert.ok(opts.includes(j));
    if (opts.some((k) => quiet.includes(k))) assert.ok(quiet.includes(j));
  }
});
test('two different approaches to the same junction change the answer even with identical random draws', () => {
  function after(...path) {
    const choose = director(() => 0.5);
    let next;
    for (const cue of path) next = choose(cue);
    return next;
  }
  // After a soft passage, Skipping stones wins over the quieter Last crossing.
  assert.equal(after(15, 20, 21), 6);
  assert.equal(after(7, 20, 21), 22);
});
test('Rush can interrupt every cue and resume from a soft entry without stale timers', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (let i = 0; i < 26; i++) {
    const ctx = audioDevice();
    const m = create(ctx, seeded(5000 + i));
    m.play(i);
    m.cue(7);
    advance(t, ctx, 20);
    assert.equal(ctx.voices.length, 2);
    assert.ok(ctx.voices[1].loop);
    m.cue(8);
    advance(t, ctx, 0.5);
    assert.equal(ctx.voices.length, 3);
    const resumed = ctx.voices[2];
    assert.ok(returns.some((id) => resumed.buffer.duration === (ticks[id] + 8) / 20));
    assert.ok(resumed.at >= 21 - 1e-6 && resumed.at < 21.1);
    m.stop();
    advance(t, ctx, 20);
    assert.equal(ctx.voices.length, 3);
  }
});

test('a result received while hidden retires Rush Hour without a delayed payout', (t) => {
  const { ctx, listeners, button, cue } = openVillage(t);
  cue(7);
  const dash = ctx.voices[1];
  assert.ok(dash.loop);
  document.hidden = true;
  listeners.visibilitychange();
  assert.equal(ctx.state, 'suspended');
  cue(4);
  cue(8, true);
  assert.ok(dash.until);
  assert.equal(ctx.voices.length, 3);
  document.hidden = false;
  listeners.visibilitychange();
  assert.equal(ctx.state, 'running');
  ctx.currentTime += 1;
  t.mock.timers.tick(1000);
  assert.equal(ctx.voices.length, 3);
  assert.equal(ctx.voices[2].loop, false);
  assert.ok(returns.some((i) => (ticks[i] + 8) / 20 === ctx.voices[2].buffer.duration));
  button.checked = false;
  button.onchange();
  assert.equal(ctx.state, 'running');
});

test('three Focus walks cover every cue with overlapping tails and no fade between passages', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  // Natural routes from three fixed seeds. No forced choices in the player.
  const paths = [
    [72563, [0,1,2,3,4,5,6,7,20,21,22,23,24,25,10,11,18,19,12,13]],
    [59228, [0,1,2,3,4,5,6,7,20,21,14,15,10,11,12,13,24,25,18,19,22,23,8,9,16,17]],
    [39872, [0,1,2,3,4,5,6,7,8,9,12,13,14,15,20,21,22,23,24,25]],
  ];
  assert.equal(new Set(paths.flatMap(([, path]) => path)).size, phrases.length);
  for (const [seed, path] of paths) {
    const ctx = audioDevice();
    const m = create(ctx, seeded(seed));
    m.play();
    advance(t, ctx, Math.ceil(path.reduce((sum, i) => sum + ticks[i], 0) / 20));
    m.stop();
    assert.deepEqual(ctx.voices.slice(0, path.length).map((v) => v.buffer.length), path.map((i) => 600 * ticks[i] + 4800));
    assert.ok(entries.includes(path[0]) && exits.includes(path.at(-1)));
    for (let k = 1; k < path.length; k++) {
      const prev = ctx.voices[k - 1];
      assert.ok(routes[path[k - 1]].includes(path[k]));
      assert.ok(Math.abs(prev.at + prev.buffer.duration - ctx.voices[k].at - 0.4) < 1e-6);
      assert.ok(prev.buffer.getChannelData(0).subarray(-4800).some((x) => Math.abs(x) > 0.00001));
    }
    assert.equal(ctx.curves.length, 1);
    const [[up, a, attack]] = ctx.curves;
    assert.equal(up[0], 0);
    assert.equal(up.at(-1), 1);
    assert.equal(a, ctx.voices[0].at);
    assert.equal(attack, 2.4);
    const last = ctx.voices[path.length - 1];
    assert.ok(Math.abs(last.at + last.buffer.duration - 0.4 - ctx.voices[path.length].at) < 1e-6);
  }
});

test('music preference silences both scores while keeping gameplay sounds and payouts', (t) => {
  const { ctx, button, cue } = openVillage(t);
  button.checked = false;
  button.onchange();
  assert.equal(localStorage.bayQuiet, 1);
  advance(t, ctx, 30);
  cue(7);
  cue(5);
  cue(6);
  cue(8, true);
  advance(t, ctx, 30);
  assert.deepEqual(ctx.voices.map(v => v.buffer.length), [ticks[0] * 600 + 4800, 4900, 4900, 36000]);
  button.checked = true;
  button.onchange();
  assert.equal(localStorage.bayQuiet, 0);
  assert.equal(ctx.voices.at(-1).buffer.sampleRate, 12000);
  cue(7);
  assert.ok(ctx.voices.at(-1).loop);
  cue(8);
  button.checked = false;
  button.onchange();
});
