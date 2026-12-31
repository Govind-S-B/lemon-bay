import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { hash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { entries, exits, returns, phrases, ticks } from '../audio/score.js';
import { routes, lines, quiet } from '../audio/music.js';
import { director } from '../audio/director.js';
import { flute } from '../audio/flute.js';
import { scenes, names, seeded, walks } from '../soundboard/scenes.js';
import { duration, passages, passageOf } from '../soundboard/score-map.js';

const bank = readFileSync(new URL('../art/music', import.meta.url));
const { create } = await import('data:text/javascript;base64,' + inflateSync(bank).toString('base64'));
// Fingerprints from the approved Blend B and Mix 27 banks, with seed 45.
// Keeping the floating point checks independent of the rewritten generator catches changed envelopes.
const original = JSON.parse(readFileSync(new URL('./audio-approved.json', import.meta.url)));
const pcm = (buffer) => hash('sha256', buffer.getChannelData(0));
function audioDevice() {
  return {
    destination: {},
    currentTime: 1,
    voices: [],
    curves: [],
    createBuffer(channels, n, sampleRate) {
      assert.equal(channels, 1);
      const data = new Float32Array(n);
      return { duration: n / sampleRate, sampleRate, getChannelData: () => data };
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
      return {
        connect() {},
        gain: {
          setValueCurveAtTime: (values, at, length) => this.curves.push([Array.from(values), at, length]),
          cancelScheduledValues() {
            return this;
          },
          setValueAtTime() {
            return this;
          },
          linearRampToValueAtTime() {
            return this;
          },
          setTargetAtTime() {
            return this;
          },
        },
      };
    },
  };
}
test('packed audio is current and below the strict byte cap', () => {
  execFileSync(process.execPath, ['audio/pack.mjs', '--check'], { cwd: new URL('../', import.meta.url) });
  // Includes headroom for the loader and game call sites. Also compare release sizes after changing hooks.
  assert.ok(bank.length + 660 < 5000);
});
test('the seven approved effects match their original PCM exactly', () => {
  assert.deepEqual(names, ['Collect', 'Build', 'Upgrade', 'Legendary', 'Coach', 'Match', 'Miss']);
  assert.equal(original.effects.length, names.length);
  for (const [id, name] of names.entries()) {
    const m = create(audioDevice(), seeded(45));
    const buffer = m.cue(id);
    assert.equal(pcm(buffer), original.effects[id], name);
    assert.equal(buffer.sampleRate, id >= 5 ? 12000 : 24000);
  }
});
test('only a paid win carries a flag in the scenarios, and old flags cannot change a sound', () => {
  for (const [name, , , plan] of scenes) {
    for (const [, id, ...args] of plan) {
      assert.ok(Number.isInteger(id) && id >= 0 && id <= 8, name);
      assert.deepEqual(args, id === 8 && args.length ? [1] : [], name);
    }
  }
  for (const [id, ...args] of [
    [1, 1],
    [2, 2],
    [5, 0, 4],
    [5, 0, 8],
    [5, 1],
  ]) {
    const m = create(audioDevice(), seeded(45));
    assert.equal(pcm(m.cue(id, ...args)), original.effects[id], names[id]);
  }
});
test('a burst of deposits plays one ordinary Collect, with no new voice or shortened tail', () => {
  const ctx = audioDevice(),
    m = create(ctx, seeded(45));
  const first = m.cue(0);
  for (const at of [1.2, 1.37, 1.56, 1.74]) {
    ctx.currentTime = at;
    assert.equal(m.cue(0), undefined);
  }
  assert.equal(ctx.voices.length, 1);
  assert.equal(ctx.voices[0].until, undefined);
  assert.equal(pcm(first), original.effects[0]);
  ctx.currentTime = 2.1;
  assert.ok(m.cue(0));
  assert.equal(ctx.voices.length, 2);
});
test('Citrus Dash unchanged, one paid win, no payout for closing or practice', () => {
  for (const won of [true, false]) {
    const ctx = audioDevice(),
      m = create(ctx, seeded(45));
    try {
      m.cue(7);
      assert.equal(pcm(ctx.voices[0].buffer), original.dash);
      assert.ok(ctx.voices[0].loop);
      assert.equal(m.cue(4), undefined);
      ctx.currentTime += 20;
      m.cue(8, won);
      m.cue(8, true);
      assert.equal(ctx.voices.length, won ? 2 : 1);
      if (won) assert.equal(pcm(ctx.voices[1].buffer), original.effects[0]);
      assert.ok(ctx.voices[0].until <= ctx.currentTime + 0.65);
    } finally {
      m.stop();
    }
  }
});
test('one result per action and the default balance', () => {
  const ctx = audioDevice(),
    m = create(ctx, seeded(45));
  assert.equal(m.score.gain.value, 0.05);
  assert.equal(m.fx.gain.value, 0.35);
  m.cue(3);
  ctx.currentTime += 0.01;
  m.cue(1);
  m.cue(0);
  assert.equal(ctx.voices.length, 1);
  ctx.currentTime += 1;
  m.cue(0);
  assert.equal(ctx.voices.length, 2);
});
test('three minutes of flute with written breaths and legato junctions, including the loop', () => {
  assert.equal(lines.length, 26);
  assert.equal(
    ticks.reduce((a, b) => a + b),
    3600,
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
    const m = create(ctx, seeded(538), null, () => -3);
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
test('the board and game agree on every variable-length passage and turn', () => {
  assert.deepEqual(passages.flat(), [...routes.keys()]);
  assert.equal(passages.length, 13);
  assert.equal(Math.min(...ticks) / 20, 3.8);
  assert.equal(Math.max(...ticks) / 20, 10.55);
  assert.equal(Math.min(...passages.map(duration)), 6.6);
  assert.equal(Math.max(...passages.map(duration)), 26.8);
  for (const path of passages) {
    for (const [n, i] of path.entries()) {
      assert.equal(passageOf[i], path);
      if (n < path.length - 1) {
        assert.deepEqual(routes[i], [path[n + 1]]);
        assert.ok(!exits.includes(i));
      }
    }
    const turns = routes[path.at(-1)];
    assert.ok(turns.length > 1);
    for (const j of turns) assert.equal(passageOf[j][0], j);
  }
  for (const i of entries) assert.equal(passageOf[i][0], i);
  for (const path of walks) {
    assert.equal(new Set(path).size, path.length);
    assert.ok(entries.includes(path[0]) && exits.includes(path.at(-1)));
  }
});
test('Keep walking suppresses quiet intervals until released, without changing the written turns', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ctx = audioDevice(),
    path = [];
  let keep = true;
  const m = create(
    ctx,
    seeded(528),
    (i) => path.push(i),
    undefined,
    () => keep,
  );
  m.play();
  const advance = (n) => {
    for (let j = 0; j < n; j++) {
      ctx.currentTime += 0.1;
      t.mock.timers.tick(100);
    }
  };
  advance(1800);
  assert.ok(path.length > 20);
  for (let i = 1; i < path.length; i++) assert.ok(routes[path[i - 1]].includes(path[i]));
  keep = false;
  advance(400);
  assert.equal(path.at(-1), -1);
  assert.ok(exits.includes(path.at(-2)));
  m.stop();
});
test('100 village hours visit the whole graph and rest only at written exits', () => {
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
      assert.ok(duration >= 20 && duration < 135);
      songs++;
      seconds += duration;
      duration = 0;
      time += 45 + random() * 80;
      i = choose(-1);
      assert.ok(entries.includes(i));
    } else {
      assert.ok(routes[i].includes(j));
      seen.add(i + ',' + j);
      i = j;
    }
  }
  assert.equal(seen.size, routes.flat().length);
  assert.ok(seconds / time > 0.35 && seconds / time < 0.55);
  assert.ok(seconds / songs > 55 && seconds / songs < 80);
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
  // The same Shadow → Glimpse is preceded by either repose or a reprise.
  // All three alternatives are fresh and equally weighted for recency.
  assert.equal(after(3, 15, 16), 17);
  assert.equal(after(14, 15, 16), 22);
});
test('Rush can interrupt every cue and resume from a soft entry without stale timers', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (let i = 0; i < 26; i++) {
    const ctx = audioDevice(),
      plan = [];
    const m = create(ctx, seeded(5000 + i), (...args) => plan.push(args));
    m.play(i);
    m.cue(7);
    const wait = (ms) => {
      ctx.currentTime += ms / 1000;
      t.mock.timers.tick(ms);
    };
    wait(20000);
    assert.equal(plan.length, 1);
    m.cue(8);
    wait(500);
    assert.equal(plan.length, 1);
    wait(500);
    assert.equal(plan.length, 2);
    assert.ok(returns.includes(plan[1][0]));
    assert.ok(plan[1][1] >= 22.2);
    m.stop();
    wait(20000);
    assert.equal(plan.length, 2);
  }
});

test('a result received while hidden retires Rush Hour without a delayed payout', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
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
  const { attach } = await import('data:text/javascript;base64,' + inflateSync(bank).toString('base64'));
  const button = {};
  const cue = attach(button);
  listeners.pointerup();
  cue(7);
  const dash = ctx.voices[0];
  assert.ok(dash.loop);
  document.hidden = true;
  listeners.visibilitychange();
  assert.equal(ctx.state, 'suspended');
  cue(4);
  cue(8, true);
  assert.ok(dash.until);
  assert.equal(ctx.voices.length, 1);
  document.hidden = false;
  listeners.visibilitychange();
  assert.equal(ctx.state, 'running');
  ctx.currentTime += 1;
  t.mock.timers.tick(1000);
  assert.equal(ctx.voices.length, 2);
  assert.equal(ctx.voices[1].loop, false);
  assert.ok(returns.some((i) => (ticks[i] + 8) / 20 === ctx.voices[1].buffer.duration));
  button.onclick();
  assert.equal(ctx.state, 'closed');
});

test('three continuous walks cover every cue with overlapping tails and one entrance and exit per walk', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  assert.equal(new Set(walks.flat()).size, phrases.length);
  for (const [j, path] of walks.entries()) {
    const ctx = audioDevice(),
      plans = [];
    const m = create(
      ctx,
      seeded(800 + j),
      (i, start, end) => plans.push({ i, start, end }),
      (i) => path[path.indexOf(i) + 1] ?? -3,
    );
    m.play(path[0]);
    for (let k = 0; k < 900; k++) {
      ctx.currentTime += 0.1;
      t.mock.timers.tick(100);
    }
    assert.deepEqual(
      plans.map((p) => p.i),
      path,
    );
    for (let k = 1; k < path.length; k++) {
      const prev = ctx.voices[k - 1];
      assert.ok(routes[path[k - 1]].includes(path[k]));
      assert.ok(Math.abs(prev.at + prev.buffer.duration - plans[k].start - 0.4) < 1e-6);
      assert.ok(Math.abs(plans[k].start - plans[k - 1].end) < 1e-6);
      assert.ok(
        prev.buffer
          .getChannelData(0)
          .slice(-4800)
          .some((x) => Math.abs(x) > 0.00001),
      );
    }
    assert.equal(ctx.curves.length, 2);
    const [[up, a, attack], [down, b, release]] = ctx.curves;
    assert.equal(up[0], 0);
    assert.equal(up.at(-1), 1);
    assert.deepEqual(up, down.reverse());
    assert.equal(a, plans[0].start);
    assert.ok(attack > 2 && release > 2 && Math.abs(b + release - plans.at(-1).end) < 1e-6);
    m.stop();
  }
});
