import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { hash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lines } from '../src/audio/music.js';
import { hash as color, random } from '../src/scenery/noise.js';
import { stages } from '../composition/sessions.js';
import { score, enableSound, sound } from '../src/runtime/sound.js';
import { scoreGain, effectsGain } from '../src/audio/levels.js';
import { renderPhrase } from '../composition/render.js';
import createEngine from '../src/audio/engine.js';

// Isolate the players from Node's optional file-backed storage, including
// tests that start the source engine without a mock browser clock.
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
test.beforeEach(() => Object.defineProperty(globalThis, 'localStorage', { value: {}, configurable: true }));
test.after(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else delete globalThis.localStorage;
});

// Identical UUID prefixes give source and bank a matched initial arrangement,
// while separate keys keep writing one memory from restarting the other.
const town = (reading = stages.empty, key = 'source') => [reading, '00000000-' + key];
const scoreVillage = (reading, key = 'game') => {
  [score[0], score[1]] = town(reading, key);
};
const create = (ctx, rng, music = { checked: true }, state = town()) =>
  createEngine(ctx, rng, music, state, color);
const history = (key = 'game') => localStorage['bay.00000000-' + key]?.split(',').map(Number);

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
    targets: [],
    buses: [],
    createBuffer(channels, n, sampleRate) {
      assert.equal(channels, 1);
      const data = new Float32Array(n);
      return { length: n, duration: n / sampleRate, sampleRate, getChannelData: () => data };
    },
    createBufferSource() {
      const voice = {
        connect(output) {
          this.output = output;
        },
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
          this.parent = output;
          if (output === device.destination) device.buses.push(this);
        },
        gain: {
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

function clock(t) {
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
  return { ctx, listeners };
}

function openVillage(t, stage = town(stages.empty, 'packed'), resume) {
  const { ctx, listeners } = clock(t);
  const button = {};
  if (resume) localStorage['bay.' + stage[1]] = resume;
  const cue = attach(button, stage, random(Date.now()), color);
  assert.equal(ctx.voices.length, 1);
  listeners.pointerup();
  assert.equal(ctx.voices.length, 1);
  return { ctx, listeners, button, cue };
}

test('packed audio is current and below the strict byte cap', async () => {
  execFileSync(process.execPath, ['build/pack-audio.mjs', '--check'], {
    cwd: new URL('../', import.meta.url),
  });
  // Recheck the combined cap independently. The history and the director
  // now both ship in the bank. Include the complete standalone loader.
  const { minify } = await import('terser');
  const loader = await minify(readFileSync(new URL('../src/runtime/sound.js', import.meta.url), 'utf8'), {
    module: true,
  });
  assert.ok(bank.length + Buffer.byteLength(loader.code) + 64 < 5000);
});
test('packed entrance and a single shared clock for both players', (t) => {
  const { ctx, button } = openVillage(t);
  advance(t, ctx, 42);
  assert.equal(ctx.voices.length, 9);
  assert.ok(ctx.voices.every((v) => v.buffer.length === 62400 && v.buffer.sampleRate === 12000 && !v.loop));
  assert.ok(ctx.voices[0].at === 1.27);
  assert.deepEqual(
    ctx.buses.map((b) => b.gain.value),
    [scoreGain, effectsGain],
  );
  assert.ok(ctx.voices.every((v) => v.output === ctx.voices[0].output));
  button.checked = false;
  button.onchange();
});

test('building or removing a stand changes the next part without interrupting the flute', (t) => {
  const state = town(stages.empty, 'packed');
  const { ctx, button } = openVillage(t, state);
  const bare = audioDevice();
  const engine = create(bare, random(Date.now()));
  engine.play();
  for (let i = 0; i < 130; i++) {
    if (i === 32) state[0] = stages.stand;
    if (i === 65) state[0] = stages.empty;
    ctx.currentTime += 0.1;
    bare.currentTime += 0.1;
    t.mock.timers.tick(100);
  }
  engine.stop();
  button.checked = false;
  button.onchange();
  assert.equal(ctx.voices.length, 3);
  assert.deepEqual(
    ctx.voices.map((v) => v.at),
    bare.voices.map((v) => v.at),
  );
  for (const i of [0, 2]) assert.equal(pcm(ctx.voices[i].buffer), pcm(bare.voices[i].buffer));
  assert.notEqual(pcm(ctx.voices[1].buffer), pcm(bare.voices[1].buffer));
});

test('source and packed score produce the same samples, clocks and fades during growth, attention and Rush', (t) => {
  const state = town(stages.empty, 'packed'),
    refState = town();
  const resume = '6001,1,145760317';
  const { ctx, cue, button, listeners } = openVillage(t, state, resume);
  const ref = audioDevice();
  localStorage['bay.' + refState[1]] = resume;
  const engine = create(ref, random(Date.now()), undefined, refState);
  engine.play();
  for (const [key, ...events] of [
    ['stand', 1],
    ['row', 0, 1],
    ['crew', 2],
    ['district', 3],
    ['mature', 4],
    ['mature'],
    ['mature', 7],
    ['mature', 8],
    ['mature', 1, 2],
    ['stand'],
    ['empty'],
  ]) {
    state[0] = refState[0] = stages[key];
    if (events.length) {
      listeners.pointerup({});
      engine.cue(-1);
    }
    for (const id of events) {
      cue(id);
      engine.cue(id);
    }
    for (let i = 0; i < 215; i++) {
      ref.currentTime += 0.1;
      ctx.currentTime += 0.1;
      t.mock.timers.tick(100);
    }
  }
  engine.stop();
  button.checked = false;
  button.onchange();
  const trace = (device) => device.voices.map((v) => [v.at, v.until, v.loop, pcm(v.buffer)]);
  assert.deepEqual(trace(ctx), trace(ref));
  assert.deepEqual(history('source'), history('packed'));
  assert.deepEqual(
    ctx.targets.map((x) => x.slice(1)),
    ref.targets.map((x) => x.slice(1)),
  );
  assert.equal(ctx.voices.filter((v) => v.loop).length, 1);
});

test('the strings and the flute share one buffer and independent noise', () => {
  for (const [i, line] of lines.entries()) {
    const take = (pattern) => renderPhrase([line, 1, pattern, 2, false, false, 0], i + 13, true);
    const solo = take([-1, -1]),
      full = take([1, 4]);
    assert.deepEqual(solo.lead, full.lead);
    assert.notDeepEqual(solo.mix, full.mix);
    assert.ok(full.mix.every((n) => Math.abs(n) < 0.4));
    assert.equal(Math.abs(full.mix.at(-1)), 0);
    assert.ok(solo.notes.some((n) => n.player === 'flute'));
    assert.ok(full.notes.some((n) => n.player === 'backing'));
  }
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
  assert.deepEqual(
    ctx.voices.map((v) => pcm(v.buffer)),
    reference.voices.map((v) => pcm(v.buffer)),
  );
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
test('rapid repeats leave room for other gestures and can sound again during sustained tapping', () => {
  const ctx = audioDevice(),
    engine = create(ctx, seeded(45));
  for (let k = 0; k < 10; k++) {
    ctx.currentTime = 1 + 0.15 * k;
    engine.cue(0);
    engine.cue(2);
  }
  assert.deepEqual(
    ctx.voices.map((v) => v.at),
    [1, 1, 1.9, 1.9],
  );
  assert.ok(ctx.voices.every((v) => v.until === undefined));
});
test('each Match still sounds during a fast run, with space for the whistle and full level after a pause', () => {
  const ctx = audioDevice(),
    m = create(ctx, seeded(99));
  try {
    m.cue(7);
    const fx = ctx.buses[1];
    for (const [time, id] of [
      [2, 5],
      [2.2, 5],
      [2.4, 5],
      [2.6, 6],
      [3, 5],
    ]) {
      ctx.currentTime = time;
      m.cue(id);
    }
    const [first, a, b, miss, next] = ctx.voices.slice(1);
    assert.equal(ctx.voices.length, 6);
    for (const voice of [first, miss, next]) assert.equal(voice.output, fx);
    for (const voice of [a, b]) {
      assert.equal(voice.output.parent, fx);
      assert.equal(voice.output.gain.value, 0.16);
    }
  } finally {
    m.stop();
  }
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
      const [, target, start, fade] = ctx.targets.at(-1);
      assert.equal(target, 1);
      assert.equal(fade, 0.68);
      assert.equal(start, ctx.voices.at(-1).at);
      assert.equal(ctx.voices[0].until, ctx.currentTime + 1.8);
      assert.deepEqual(ctx.targets.at(-2).slice(1), [0, ctx.currentTime, 0.31]);
    } finally {
      m.stop();
    }
  }
});
test('a rapid rematch or mute fades the previous Rush tail too', () => {
  for (const rematch of [true, false]) {
    const ctx = audioDevice(),
      m = create(ctx, seeded(45));
    m.cue(7);
    ctx.currentTime += 5;
    m.cue(8);
    const tail = ctx.targets.at(-2)[0];
    ctx.currentTime += 0.1;
    if (rematch) m.cue(7);
    else m.stop();
    assert.ok(
      ctx.targets.some(
        ([bus, value, time, rate]) =>
          bus === tail && value === 0 && time === ctx.currentTime && rate === 0.035,
      ),
    );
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
test('ten minutes of uninterrupted village playback with just one entrance fade', (t) => {
  const { ctx, button } = openVillage(t);
  advance(t, ctx, 600);
  assert.ok(ctx.voices.at(-1).at + ctx.voices.at(-1).buffer.duration >= ctx.currentTime);
  for (let k = 1; k < ctx.voices.length; k++) {
    const prev = ctx.voices[k - 1];
    assert.ok(Math.abs(prev.at + prev.buffer.duration - 0.4 - ctx.voices[k].at) < 1e-6);
  }
  assert.equal(ctx.targets.length, 1);
  assert.deepEqual(ctx.targets[0].slice(1), [1, ctx.voices[0].at, 0.35]);
  assert.equal(ctx.voices.length, 126);
  button.checked = false;
  button.onchange();
});
test('Rush can interrupt any phrase position and resume at a section boundary without stale timers', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (let i = 0; i < 4; i++) {
    const ctx = audioDevice(),
      signals = [];
    const stage = town(stages.row);
    Object.defineProperty(stage, 0, {
      get() {
        signals.push(ctx.currentTime);
        return stages.row;
      },
    });
    const engine = create(ctx, seeded(5000 + i), undefined, stage);
    engine.play();
    advance(t, ctx, i * 4.8 + 1);
    const start = ctx.currentTime;
    assert.equal(signals.length, i + 1);
    engine.cue(7);
    advance(t, ctx, 20);
    assert.equal(ctx.voices.length, i + 2);
    assert.ok(ctx.voices.at(-1).loop);
    assert.equal(signals.length, i + 1);
    engine.cue(8);
    advance(t, ctx, 0.5);
    assert.equal(ctx.voices.length, i + 3);
    assert.equal(signals.length, i + 2);
    const resumed = ctx.voices.at(-1);
    assert.equal(resumed.buffer.duration, 5.2);
    assert.ok(resumed.at >= start + 20.26 && resumed.at < start + 20.28);
    engine.stop();
    advance(t, ctx, 20);
    assert.equal(ctx.voices.length, i + 3);
  }
});

test('successive visits to an old save use different recorded attacks with the same noise seed', (t) => {
  const { ctx } = clock(t);
  const stage = town(stages.mature, 'old'),
    recent = [];
  localStorage['bay.' + stage[1]] = '750001,0,843914546';
  for (let i = 0; i < 18; i++) {
    const button = {};
    localStorage.bayQuiet = 0;
    const start = ctx.voices.length;
    attach(button, stage, random(92361), color);
    advance(t, ctx, 6);
    assert.equal(ctx.voices.length, start + 2);
    const played = ctx.voices.slice(start).map((v) => pcm(v.buffer));
    assert.ok(!recent.slice(-3).some((row) => row[0] === played[0]));
    assert.notEqual(played[1], recent.at(-1)?.[1]);
    assert.equal(history('old')[0], 750002 + i);
    recent.push(played);
    button.checked = false;
    button.onchange();
  }
});

test('changing towns in a running game keeps each listening history separate', (t) => {
  const stage = town(stages.mature, 'old');
  const { ctx, button } = openVillage(t, stage, '750001,0,843914546');
  const prior = history('old');
  assert.equal(prior[0], 750002);
  localStorage.bayPairs = '700';
  stage.splice(0, 2, ...town(stages.empty, 'new'));
  advance(t, ctx, 6);
  assert.deepEqual(history('old'), prior);
  assert.deepEqual(history('new'), [1, 0, 0]);
  stage.splice(0, 2, ...town(stages.mature, 'old'));
  advance(t, ctx, 5);
  assert.deepEqual(history('new'), [1, 0, 0]);
  assert.equal(history('old')[0], 750003);
  assert.notEqual(history('old')[1], prior[1]);
  assert.equal(history('old')[2], prior[2]);
  button.checked = false;
  button.onchange();
});

test('the loader adopts legacy listening time and only books scheduled village sections', async (t) => {
  const { ctx } = clock(t);
  const music = { disabled: true };
  t.mock.method(globalThis, 'fetch', async () => new Response(bank));
  localStorage.bayPairs = '1500';
  scoreVillage(stages.mature);
  await enableSound(music, random, color);
  assert.equal(music.disabled, false);
  const ref = audioDevice();
  assert.equal(history()[0], 1501);
  const m = create(ref, random(Date.now()), undefined, town(stages.mature));
  m.play();
  assert.equal(pcm(ctx.voices[0].buffer), pcm(ref.voices[0].buffer));
  m.stop();
  advance(t, ctx, 22);
  assert.equal(history()[0], 1505);
  sound(7);
  advance(t, ctx, 40);
  assert.equal(history()[0], 1505);
  sound(8);
  music.checked = false;
  music.onchange();
  advance(t, ctx, 60);
  assert.equal(history()[0], 1506);
  assert.equal(localStorage.bayPairs, '1500');
  assert.deepEqual(Object.keys(localStorage).sort(), [
    'bay.00000000-game',
    'bay.00000000-source',
    'bayPairs',
    'bayQuiet',
  ]);
});
test('the loader can fetch early and waits for the saved town before it scores the first note', async (t) => {
  const { ctx } = clock(t);
  const ready = Promise.withResolvers();
  const downloaded = Promise.withResolvers();
  const music = { disabled: true };
  scoreVillage(stages.empty);
  t.mock.method(globalThis, 'fetch', async () => {
    downloaded.resolve();
    return new Response(bank);
  });
  const loading = enableSound(ready.promise, random, color);
  await downloaded.promise;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(ctx.voices.length, 0);
  assert.equal(music.disabled, true);
  scoreVillage(stages.crew);
  ready.resolve(music);
  await loading;
  const ref = audioDevice();
  const player = create(ref, random(Date.now()), undefined, town(stages.crew));
  player.play();
  player.stop();
  assert.equal(ctx.voices.length, 1);
  assert.equal(pcm(ctx.voices[0].buffer), pcm(ref.voices[0].buffer));
  music.checked = false;
  music.onchange();
});

test('a returning muted player can use the effects before switching the score on', async (t) => {
  const { ctx, listeners } = clock(t);
  localStorage.bayQuiet = '1';
  localStorage.bayPairs = '6000';
  scoreVillage(stages.stand);
  const music = { disabled: true };
  t.mock.method(globalThis, 'fetch', async () => new Response(bank));
  await enableSound(Promise.resolve(music), random, color);
  assert.equal(music.checked, false);
  listeners.pointerup({});
  sound(0);
  advance(t, ctx, 24);
  assert.equal(localStorage.bayPairs, '6000');
  assert.equal(history(), undefined);
  assert.deepEqual(
    ctx.voices.map((v) => v.buffer.length),
    [36000],
  );
  music.checked = true;
  music.onchange();
  assert.equal(ctx.voices.at(-1).buffer.length, 62400);
  music.checked = false;
  music.onchange();
});

test('a blocked storage device still plays music and effects', async (t) => {
  const { ctx } = clock(t);
  scoreVillage(stages.empty);
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw Error('blocked');
    },
    configurable: true,
  });
  const music = { disabled: true };
  t.mock.method(globalThis, 'fetch', async () => new Response(bank));
  await enableSound(music, random, color);
  assert.ok(music.checked);
  assert.equal(ctx.voices.length, 1);
  music.checked = false;
  music.onchange();
  sound(0);
  assert.equal(ctx.voices[1].buffer.length, 36000);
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
  assert.equal(ctx.voices[2].buffer.duration, 5.2);
  button.checked = false;
  button.onchange();
  assert.equal(ctx.state, 'running');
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
  assert.deepEqual(
    ctx.voices.map((v) => v.buffer.length),
    [62400, 4900, 4900, 36000],
  );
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
