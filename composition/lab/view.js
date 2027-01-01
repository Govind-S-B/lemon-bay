// Offline score microscope. The only input here is the game's own notation,
// instrument and economy. Nothing from lab/ is imported by the game.
import { decisions, noteName, recurrence, seconds } from '../inspect.js';
import { simulate, fixed } from '../sessions.js';
import { renderPhrase, spectrum, rate } from '../render.js';

const report = __REPORT__;
const byId = (id) => document.getElementById(id);
const put = (id, value) => {
  byId(id).textContent = value;
};
const value = (id) => byId(id).value;
const clamp = (n, hi) => Math.max(0, Math.min(n, hi));
function timer(sec) {
  const deci = Math.round(10 * sec);
  const minutes = Math.floor(deci / 600);
  const before =
    minutes < 60 ? minutes : Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0');
  return before + ':' + ((deci % 600) / 10).toFixed(1).padStart(4, '0');
}
const tag = (n) => timer(n.time) + '  ' + n.phrase + ' / ' + n.instrument;
let rows, matrix, first, second, cache, seed, grid;
const data = (index, measure = false) => renderPhrase(rows[index].args, seed + index, measure);
const currentTime = () => value('head') / 1000;

// A canvas expects resolved RGB values. CSS light-dark() can otherwise
// leave fillStyle at its black default in Chrome.
const colors = {};
function resolveColors() {
  const probe = document.body.appendChild(document.createElement('span'));
  for (const name of ['field', 'paper', 'flute', 'guitar', 'low', 'ink', 'hair', 'reserve', 'flag']) {
    probe.style.color = 'var(--' + name + ')';
    colors[name] = getComputedStyle(probe).color;
  }
  probe.remove();
}
function paper(id) {
  const canvas = byId(id),
    dpr = devicePixelRatio || 1;
  const { width: w, height: h } = canvas.getBoundingClientRect();
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  const color = (name) => colors[name];
  function paint(x, y, width, height, fill, alpha = 1) {
    g.fillStyle = color(fill);
    g.globalAlpha = alpha;
    g.fillRect(x, y, width, height);
    g.globalAlpha = 1;
  }
  function text(x, y, label, ink = 'low', align = 'left', size = 11) {
    g.font = size + 'px system-ui';
    g.fillStyle = color(ink);
    g.textAlign = align;
    g.fillText(label, x, y);
  }
  function path(points, ink) {
    g.strokeStyle = color(ink);
    g.lineWidth = 1.2;
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.stroke();
  }
  return { g, w, h, paint, text, path, color };
}

// All six lanes share the exact same two-bar boundaries.
const left = 73;
function timeline() {
  const { w, h, paint, text } = paper('clock'),
    dx = (w - left) / rows.length;
  const lanes = ['Form', 'Flute', 'Guitar', 'Tension', 'Shops', 'Input'];
  for (const [i, name] of lanes.entries()) {
    paint(left, 13 + 26 * i, w - left, 22, 'field');
    text(0, 28 + 26 * i, name);
  }
  const step = Math.max(1, Math.ceil(48 / (dx * 5))) * 5;
  for (let i = 0; i < rows.length; i += step) {
    const x = left + i * dx;
    if (x + 30 < w) text(x, h - 5, timer(rows[i].time).split('.')[0]);
    paint(x, 12, 1, h - 32, 'hair');
  }
  for (const [i, n] of rows.entries()) {
    const x = left + i * dx;
    if (!(i % 4)) {
      paint(x, 13, 4 * dx - 1, 22, 'reserve', 0.08 + 0.12 * ((i / 4) % 2));
      if (4 * dx >= 16)
        text(x + dx * 2, 28, 4 * dx > 54 ? n.section : n.section.slice(0, 2), 'ink', 'center');
    }
    if (n.theme === 'stall_call') paint(x, 13, dx, 3, 'flute');
    for (const note of [...n.melody, ...n.accompaniment]) {
      const lead = note.pitch !== undefined;
      const player = lead ? n.instrument : 'guitar';
      const height = lead ? 6 + (note.pitch - 59) * 0.83 : 4 + (note.midi - 35) * 0.3;
      paint(
        x + (dx * note.at) / 96,
        (player === 'flute' ? 61 : 87) - height,
        Math.max(0.7, (dx * note.ticks) / 96),
        height,
        player,
        lead ? 0.84 : 0.25,
      );
    }
    paint(x, 113 - 22 * n.tension, dx, 22 * n.tension, 'reserve');
    const count = n.town.shops,
      scale = Math.max(9, count);
    paint(x, 139 - (22 * count) / scale, dx, (22 * count) / scale, 'flute', 0.28);
    paint(x, 139 - (22 * n.town.working) / scale, dx, (22 * n.town.working) / scale, 'flute');
    if (n.cause.live) paint(x, 143, dx, 22, 'reserve', 0.14);
    if (n.cause.fast) paint(x, 155, dx, 10, 'guitar', 0.36);
    for (const event of n.events)
      if (event.action !== 'initial') {
        const t = left + (dx * event.time) / seconds;
        paint(t, 143, Math.max(1, dx * 0.22), 18, event.action === 'collect' ? 'flute' : 'guitar');
      }
  }
  for (const [i, title] of [
    [second, 'B'],
    [first, 'A'],
  ]) {
    const x = left + (i + 0.5) * dx;
    paint(x - 0.6, 12, 1.2, 156, 'ink');
    text(Math.min(w - 5, x), 10, title, 'ink', 'center');
  }
}

function heatmap() {
  const { w, h, paint, g, color } = paper('sim'),
    dx = w / rows.length,
    dy = h / rows.length;
  // Cache the raster rather than painting tens of thousands of cells on a seek.
  if (!grid || grid.width !== g.canvas.width || grid.height !== g.canvas.height) {
    grid = document.createElement('canvas');
    grid.width = g.canvas.width;
    grid.height = g.canvas.height;
    const ctx = grid.getContext('2d');
    // Resolve light-dark in a canvas with this document's color scheme.
    paint(0, 0, w, h, 'field');
    ctx.fillStyle = g.fillStyle;
    ctx.fillRect(0, 0, grid.width, grid.height);
    g.fillStyle = color('flute');
    ctx.fillStyle = g.fillStyle;
    const x = (i) => Math.round((i * grid.width) / rows.length);
    const y = (i) => Math.round((i * grid.height) / rows.length);
    for (const [j, row] of matrix.entries())
      for (const [i, m] of row.entries()) {
        ctx.globalAlpha = m / 100;
        ctx.fillRect(x(i), y(j), x(i + 1) - x(i), y(j + 1) - y(j));
      }
  }
  g.drawImage(grid, 0, 0, w, h);
  paint((first + 0.5) * dx - 0.5, 0, 1, h, 'guitar');
  paint(0, (second + 0.5) * dy - 0.5, w, 1, 'guitar');
  const d = Math.max(6, dx);
  g.strokeStyle = color('ink');
  g.lineWidth = 1.5;
  g.strokeRect((first + 0.5) * dx - d / 2, (second + 0.5) * dy - d / 2, d, d);
  put('distance', matrix[first][second] + '% match');
  put('ref', 'B   ' + tag(rows[second]) + ' · ' + rows[second].harmony.join(' → '));
}

const plotLeft = 40;
function roll() {
  const { w, h, text, paint } = paper('keys'),
    row = rows[first];
  const dx = (w - plotLeft) / 96,
    dy = (h - 40) / 44,
    y = (n) => 26 + (77 - n) * dy;
  const x = (k) => plotLeft + k * dx;
  for (let n = 34; n < 78; n++) {
    paint(plotLeft, y(n), w - plotLeft, dy, [1, 3, 6, 8, 10].includes(n % 12) ? 'paper' : 'field');
    if (n % 12 === 0 || n % 12 === 7) {
      text(0, y(n) + 4, noteName(n));
      paint(plotLeft, y(n), w - plotLeft, 0.6, 'hair');
    }
  }
  for (let k = 0; k < 96; k += 12) {
    paint(x(k), 22, k % 48 === 0 ? 1.5 : 0.65, h - 34, k % 48 === 0 ? 'low' : 'hair');
    text(x(k), h - 1, k / 12 + 1);
    if (!(k % 48)) text(x(k) + 4, 16, row.harmony[k / 48], 'ink', 'left', 13);
  }
  for (const a of row.accompaniment) {
    paint(x(a.at), y(a.midi), Math.min(96 - a.at, a.ticks) * dx - 1, dy, 'guitar', 0.48);
  }
  let prior;
  for (const m of row.melody) {
    const width = dx * m.ticks - 1;
    paint(x(m.at), y(m.midi) - 1, width, dy + 1, row.instrument);
    for (const f of m.friction)
      paint(x(f.at), y(m.midi) + dy, Math.max(1, f.ticks * dx - 1), f.semitones === 1 ? 3 : 1, 'flag');
    if (m.fill) paint(x(m.at), y(m.midi) - 4, width, 1, 'ink');
    if (width > 24) text(x(m.at) + 1, y(m.midi) - 5, m.note, row.instrument);
    if (prior && Math.abs(m.leap) >= 7)
      text(x(m.at), y(m.midi) + 18, (m.leap > 0 ? '+' : '') + m.leap, 'reserve');
    prior = m;
  }
  paint(x(currentTime() / 0.05), 21, 1, h - 33, 'ink');
}

function trace() {
  const { w, h, text, paint, path } = paper('meter'),
    dx = (w - plotLeft) / seconds,
    x = (t) => plotLeft + t * dx;
  const guitar = rows[first].instrument === 'guitar';
  for (let i = 0; i < 4; i++) {
    const y = 38 * i + 1;
    paint(plotLeft, y, w - plotLeft, 36, 'field');
    text(0, y + 21, [guitar ? 'Pick' : 'Air', guitar ? 'Tail' : 'Vibr.', 'Cents', 'Δ ms'][i]);
    if (i > 0) paint(plotLeft, y + 18, w - plotLeft, 1, 'hair');
  }
  const { lead, curves, notes, mix } = cache;
  const thumb = rows[first].selection.rest;
  const signal = thumb ? mix : lead;
  const signals = Math.ceil(w - plotLeft);
  for (let i = 0; i < signals; i++) {
    const at = Math.floor((i / dx) * rate);
    let peak = 0;
    for (let j = at; j < ((i + 1) / dx) * rate; j++) peak = Math.max(peak, Math.abs(signal[j]));
    const len = clamp(peak * 305, 17);
    paint(plotLeft + i, 19 - len, 1, 2 * len, guitar ? 'guitar' : 'flute', 0.4);
  }
  if (guitar) {
    for (const n of notes)
      if (thumb || n.player === 'guitar') {
        const points = [];
        // The exposed string rings for 3,600 extra samples. Reflect the
        // renderer's exponential loss and the pick and damper envelopes.
        const end = n.length + (thumb ? 0 : 0.3);
        for (let i = 0; i < end; i += 0.005)
          points.push([
            x(n.at + i),
            72 - 28 * 0.99986 ** (i * rate) * Math.min(1, (i * rate) / 32, (end - i) / 0.08),
          ]);
        path(points, 'guitar');
      }
  } else {
    path(
      curves.map((a) => [x(a.at), 36 - a.pressure * 515]),
      'flute',
    );
    path(
      curves.map((a) => [x(a.at), 57 - a.wave * 16]),
      'reserve',
    );
    path(
      curves.map((a) => [x(a.at), 95 - clamp(a.cents * 0.4 + 17, 34) + 17]),
      'flute',
    );
  }
  for (const a of notes) {
    const me = a.player === 'flute';
    const v = clamp(a.offset / 4 + 16, 32) - 16;
    paint(x(a.at), 133 - Math.max(0, v), 2, Math.abs(v) + 1, me ? 'flute' : 'guitar');
  }
  paint(x(currentTime()), 0, 1, h, 'ink');
  const s = paper('spectrum');
  const hz = 12.5,
    amplitude = spectrum(mix, currentTime()),
    peak = Math.max(...amplitude);
  const bw = (s.w - plotLeft) / amplitude.length;
  s.paint(plotLeft, 2, s.w - plotLeft, s.h - 21, 'field');
  for (const [i, d] of amplitude.entries()) {
    const height = ((s.h - 22) * clamp(d + 95, 95)) / 95;
    s.paint(plotLeft + i * bw, s.h - 20 - height, Math.max(1, bw), height, d === peak ? 'guitar' : 'flute');
  }
  for (let t = 0; t < 5; t++)
    s.text(plotLeft + (t * (s.w - plotLeft)) / 4, s.h - 4, t + 'k', 'low', t === 4 ? 'right' : 'left');
  s.text(0, 11, '0 dB');
  s.text(0, s.h - 20, '−95');
  const tone = notes
    .filter(
      (n) => (thumb || n.player !== 'backing') && n.at <= currentTime() && n.at + n.length >= currentTime(),
    )
    .at(-1);
  put(
    'detail',
    currentTime().toFixed(2) +
      ' s · ' +
      (tone ? noteName(tone.midi) + ' · ' + tone.offset.toFixed(1) + ' ms' : guitar ? 'damped' : 'breath'),
  );
  put(
    'measure',
    '80 ms window · strongest bin ' +
      amplitude.indexOf(peak) * hz +
      ' Hz at ' +
      peak.toFixed(1) +
      ' dBFS before bus gain. ' +
      (guitar
        ? 'Guitar tail is the modeled damping curve. Breath and pitch controls are inactive.'
        : 'Lead pressure and waveform, vibrato drive, pitch deviation (±42 cents), onset deviations (±64 ms).'),
  );
}

function detail() {
  const row = rows[first],
    town = row.town;
  put('line', 'A · ' + row.phrase + ' · ' + row.harmony.join(' → '));
  put(
    'story',
    row.selection.key +
      ' · ' +
      (row.selection.exchange ? row.selection.exchange + ' → ' + row.section + ' · ' : '') +
      row.reason.replaceAll('_', ' ') +
      ' · ' +
      row.transformation.join(' / ').replaceAll('_', ' ') +
      '. Picking · ' +
      row.pattern.join(' → ') +
      '. Last call · ' +
      (row.lastThemeAppearance === null ? 'outside window' : timer(row.lastThemeAppearance)) +
      '.',
  );
  const rub = row.melody.flatMap((n) =>
    n.friction.map((f) => n.note + ' / ' + f.with + ' at beat ' + (1 + f.at / 12).toFixed(2)),
  );
  const resolutions = row.melody.filter((n) => n.resolves).map((n) => n.note + ' → ' + n.resolves);
  put(
    'harmonic',
    'Tension estimate ' +
      row.tension +
      ' · chord motion ' +
      row.voiceLeading.map((n) => (n > 0 ? '+' : '') + n).join(' / ') +
      ' semitones · ' +
      (rub.length ? rub.join(', ') : 'no semitone friction') +
      (resolutions.length ? ' · stepwise resolution ' + resolutions.join(', ') : '') +
      '.',
  );
  put(
    'context',
    town.shops +
      ' shops · ' +
      town.working +
      ' automated · ' +
      town.links +
      ' linked · Vault ' +
      town.vault +
      ' · ' +
      town.milestones +
      ' milestones. ' +
      (row.cause.live ? 'Active' : 'Idle') +
      ' · ' +
      (row.cause.fast ? 'expanding' : 'steady') +
      ' · ' +
      row.cause.library +
      ' forms available.',
  );
  put(
    'changes',
    row.events.map((e) => timer(e.time) + ' ' + e.action + ' ' + (e.id ?? '')).join(' · ') ||
      'No input since last decision',
  );
  put('events', row.melody.length + ' lead notes · ' + row.accompaniment.length + ' strokes');
  put('stamp', 'A ' + timer(row.time));
  const { args, ...decision } = row;
  put('trace', JSON.stringify({ ...decision, actualAttacks: cache.notes }, null, 2));
}
function repaint() {
  timeline();
  heatmap();
  roll();
  trace();
}
function select(a, b) {
  first = clamp(a, rows.length - 1);
  second = clamp(b, rows.length - 1);
  byId('seek').value = first;
  byId('pairSeek').value = second;
  cache = data(first, true);
  detail();
  repaint();
}
function reset() {
  stop();
  const scene = value('scene'),
    length = +value('length'),
    time = (length + 750 * value('age')) * seconds;
  const action = scene === 'watching' ? 'watch' : scene === 'expanding' ? 'burst' : 'quiet';
  seed = clamp(Math.trunc(+value('seed')), 999999) || 1;
  byId('seed').value = seed;
  const events =
    scene === 'developing'
      ? simulate(time, seed)
      : fixed(action === 'quiet' ? scene : 'mature', time, action);
  rows = decisions(events, length, 750 * value('age'));
  matrix = recurrence(rows);
  grid = null;
  byId('seek').max = byId('pairSeek').max = rows.length - 1;
  put(
    'marks',
    rows.reduce((a, r) => a + r.events.filter((e) => e.action !== 'initial').length, 0) +
      ' events · ' +
      rows.filter((n) => n.theme === 'stall_call').length +
      ' calls · ' +
      rows.filter((n) => n.instrument === 'guitar').length +
      ' guitar leads',
  );
  select(
    0,
    rows.findIndex((n, i) => i && n.theme === 'stall_call'),
  );
}

// Schedule only a short lookahead. The game clock stays in Web Audio.
let ctx, transport;
function stop() {
  if (!transport) return;
  clearInterval(transport.poll);
  transport.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  for (const src of transport.voices) src.stop(ctx.currentTime + 0.1);
  transport = undefined;
}
function play(indices, follow) {
  stop();
  ctx ??= new AudioContext();
  ctx.resume();
  const gain = ctx.createGain(),
    origin = ctx.currentTime + 0.08,
    voices = new Set();
  gain.gain.value = 3;
  gain.connect(ctx.destination);
  let count = 0,
    cursor = -1;
  function pump() {
    const at = ctx.currentTime - origin;
    while (count < indices.length && count * seconds < at + 0.8) {
      const { mix } = data(indices[count]),
        b = ctx.createBuffer(1, mix.length, rate);
      b.getChannelData(0).set(mix);
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.connect(gain);
      voices.add(src);
      src.onended = () => voices.delete(src);
      src.start(origin + count++ * seconds);
    }
    const i = Math.floor(at / seconds);
    if (follow && i >= 0 && i < indices.length && i !== cursor) {
      cursor = i;
      select(indices[i], second);
    }
    if (at >= indices.length * seconds + 0.4) stop();
  }
  transport = { gain, voices, poll: setInterval(pump, 90) };
  pump();
}
for (const id of ['scene', 'age', 'length', 'seed']) byId(id).onchange = reset;
byId('play').onclick = () =>
  play(
    Array.from({ length: rows.length - first }, (_, i) => first + i),
    true,
  );
byId('one').onclick = () => play([first]);
byId('two').onclick = () => play([second]);
byId('both').onclick = () => play([first, second]);
byId('stop').onclick = stop;
byId('seek').oninput = () => select(+value('seek'), second);
byId('pairSeek').oninput = () => select(first, +value('pairSeek'));
byId('clock').onclick = (e) =>
  select(Math.floor(((e.offsetX - left) / (e.target.clientWidth - left)) * rows.length), second);
byId('sim').onclick = (e) =>
  select(
    Math.floor((e.offsetX / e.target.clientWidth) * rows.length),
    Math.floor((e.offsetY / e.target.clientHeight) * rows.length),
  );
byId('head').oninput = () => {
  roll();
  trace();
};
byId('keys').onclick = byId('meter').onclick = (e) => {
  byId('head').value = ((e.offsetX - plotLeft) / (e.target.clientWidth - plotLeft)) * seconds * 1000;
  byId('head').oninput();
};
byId('export').onclick = () => {
  const a = document.createElement('a');
  const text = JSON.stringify(
    rows.map(({ args, ...item }) => item),
    null,
    2,
  );
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = [value('scene'), seed, value('age'), rows.length].join('-') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
function table(headers, body) {
  const el = document.createElement('table');
  for (const [i, row] of [headers, ...body].entries()) {
    const tr = el.insertRow();
    for (const field of row) {
      const cell = document.createElement(i ? 'td' : 'th');
      cell.textContent = field;
      tr.append(cell);
    }
  }
  byId('report').append(el);
}
table(
  ['2 min · fixed town', 'RMS dBFS', 'Lead onsets', 'Common with empty¹', 'Guitar leads', 'Section starts'],
  report.comparison.map((r) => [
    r.scenario,
    r.dBFS,
    r.attacks,
    Math.round(100 * r.onsetJaccard) + '%',
    r.guitar,
    r.sections,
  ]),
);
const note = document.createElement('small');
note.textContent =
  '¹ Overlap as a fraction of all distinct lead onset times in either take, on the score grid.';
byId('report').append(note);
table(
  ['10 min · developing', 'Observed', '10th percentile', 'Median', '90th percentile'],
  Object.entries(report.batch.metrics).map(([k, m]) => [k, m.observed, m.p10, m.median, m.p90]),
);
table(
  [
    (report.long.developing.length / 3600).toLocaleString('en-US') + ' h',
    'Arrangements',
    'Same parts',
    'Same tune',
    'Same form',
    'Last new arrangement',
    'Unplayed slots',
    'Unplayed forms',
    'Flags',
  ],
  Object.entries(report.long)
    .filter(([k]) => k !== 'end')
    .map(([key, r]) => [
      key,
      r.arrangements,
      timer(r.longestRepeat.seconds),
      timer(r.longestMelody.seconds),
      timer(r.longestSectionRun.seconds),
      (r.lastNewArrangement / 3600).toFixed(2) + ' h',
      r.unvisited.join(', ') || '—',
      r.unexploredForms.join(', ') || '—',
      r.invalid,
    ]),
);
const percent = (r) => ((100 * r.recent) / r.count).toFixed(2) + '%';
table(
  ['Eight bars', 'Heard', 'Distinct arrangements', 'Same parts in 10 min', 'Same tune in 10 min'],
  Object.entries(report.long)
    .filter(([k]) => k !== 'end')
    .map(([key, r]) => [
      key,
      r.partsReturns.count,
      r.partsReturns.unique,
      percent(r.partsReturns),
      percent(r.tuneReturns),
    ]),
);
window.onresize = repaint;
matchMedia('(prefers-color-scheme:dark)').onchange = () => {
  grid = null;
  resolveColors();
  repaint();
};
resolveColors();
reset();
