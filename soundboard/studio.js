import { scoreGain, effectsGain } from '../audio/levels.js';
import { phrases, entries, exits, returns, ticks } from '../audio/score.js';
import { routes } from '../audio/music.js';
import { duration, passages, passageOf, seconds, contour } from './score-map.js';
import { effect } from '../audio/effects.js?v=30';
import { scenes, names, round, seeded, walks } from './scenes.js?v=33';
import { plot } from './meter.js';
import { excerpt, references, pairs } from './listening.js';

const $ = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];
const show = (id, on) => ($(id).hidden = !on);
const active = (el, on) => el.setAttribute('aria-pressed', on);
const write = (id, text) => {
  if ($(id).textContent !== text) $(id).textContent = text;
};
function button(parent, label, fn) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = fn;
  $(parent).append(b);
  return b;
}
const stamp = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const code = (i) => String(i + 1).padStart(2, '0');
const title = (i) => (i < 0 ? 'Quiet' : phrases[i][0]);
const times = ticks.map((_, i) => ticks.slice(0, i).reduce((a, b) => a + b, 0) / 20);
const at = (t) =>
  Math.max(
    0,
    times.findLastIndex((x) => x <= t + 0.00001),
  );
const art = (id) => 'url(../wiki/assets/images/' + id + '.avif)';
const param = new URLSearchParams(location.search);
const seed = () => Math.max(1, Math.min(2147483646, Math.floor(+$('seed').value) || 528));
const live = () => mode === 'live',
  score = () => mode === 'score',
  listening = () => mode === 'listen';
let walk = 0,
  detailed = false,
  mapped,
  continuousStart = param.get('continuous') === '1';
const continuous = () => live() && $('continuous').checked;
const touring = () => score() && flow === 'walk';
function audition() {
  if (!score()) return;
  if (touring()) return walks[walk];
  if (flow === 'passage') return passageOf[first];
  if (flow === 'pair') return [...passageOf[first], ...passageOf[dest]];
  if (flow === 'route') return [first, dest];
  if (flow === 'single') return [first];
}
const clock = () => ctx?.currentTime || 0;
let mode = 'live',
  flow = 'all',
  scene = 0,
  first = 0,
  dest = 1,
  ref = 0,
  take = 2,
  order,
  blind = false;
let create,
  ctx,
  bus,
  engine,
  playing = false,
  paused = false,
  rushing = false,
  generation = 0;
let soloDash = false;
let base = 0,
  rushTime,
  cutoff,
  pending = [],
  plans = [],
  history = [],
  selected = 0,
  current = null;
let seek = 0,
  sources = [],
  elapsed = 0,
  visible = null,
  following = true,
  recorded = [];
const volume = [scoreGain, effectsGain];
const levels = () =>
  [engine?.score, engine?.fx].forEach((g, i) => g?.gain.setTargetAtTime(volume[i], clock(), 0.012));
function log(s) {
  const b = document.createElement('span');
  b.textContent = stamp(playing ? clock() - base : 0) + '  ' + s;
  $('feed').prepend(b);
  if ($('feed').children.length > 10) $('feed').lastChild.remove();
}
function inspect(buffer, name) {
  if (!buffer) return;
  visible = { buffer, name };
  write('tag', name);
  if (!$('scope').open) return;
  write('scopeTitle', name);
  write('stats', plot($('spectrum'), buffer, true));
}
function route(i) {
  if (!score()) return;
  const path = audition();
  if (path) return path[path.indexOf(i) + 1] ?? -3;
  if (flow === 'all') return (i + 1) % 26;
  if (flow === 'repeat') return i;
  return i === 25 ? -3 : i + 1;
}
function receive(i, start, end, data) {
  plans.push({ i, start, end, data });
  if (score() && route(i) === -3) cutoff = end;
}
function silence() {
  generation++;
  if (bus) bus.gain.setTargetAtTime(0, clock(), 0.012);
  engine?.stop();
  engine = null;
  for (const source of sources) source.stop(clock() + 0.08);
  sources = [];
  current = null;
  history = [];
  pending = [];
  plans = [];
  playing = paused = rushing = soloDash = false;
  cutoff = Infinity;
}
function stop() {
  silence();
  selected = first;
  seek = elapsed = 0;
  draw();
}
function unlock() {
  ctx ??= new AudioContext();
  if (ctx.state !== 'running') ctx.resume();
}
function fresh() {
  unlock();
  bus = ctx.createGain();
  bus.connect(ctx.destination);
  const context = {
    get currentTime() {
      return ctx.currentTime;
    },
    createGain: () => ctx.createGain(),
    createBuffer: (...p) => ctx.createBuffer(...p),
    createBufferSource: () => ctx.createBufferSource(),
    destination: bus,
  };
  engine = create(
    context,
    seeded(touring() ? 800 + walk : seed()),
    receive,
    score() ? route : undefined,
    continuous,
  );
  engine.score.gain.value = volume[0];
  engine.fx.gain.value = volume[1];
}
function solo() {
  silence();
  fresh();
  soloDash = playing = true;
  base = clock();
  event(7);
}
function selectMode(next) {
  silence();
  following = true;
  mode = next;
  selected = first;
  seek = elapsed = 0;
  draw();
}
function start(replay = false, offset = 0) {
  silence();
  fresh();
  $('feed').replaceChildren();
  playing = true;
  base = clock();
  selected = first;
  const trace = replay ? recorded.map(([t, id, v]) => [t, id, v || 0, true]) : [];
  seek = offset;
  if (listening()) {
    playClips(generation);
  } else if (live()) {
    if (!replay || !recorded.length) continuousStart = continuous();
    else $('continuous').checked = continuousStart;
    if (trace[0]?.[1] === 10) {
      const [, , origin] = trace.shift();
      engine.play(origin);
    } else engine.play(-1);
    pending = [...scenes[scene][3], ...trace].sort((a, b) => a[0] - b[0]);
    if (!replay) recorded = [];
  } else {
    // A short isolated cue needs room to reach full volume. A walk uses
    // the game's normal entrance and release, even across internal turns.
    const path = audition();
    engine.play(first, 0, path ? Math.min(3.5, duration(path) / 5) : undefined);
  }
  draw();
}
async function playClips(version) {
  try {
    write('now', 'Preparing listening copies…');
    const [, a, b, len] = pairs[+$('pair').value];
    const ids = take === 2 ? [0, 1] : [take];
    const pieces = blind
      ? await Promise.all(ids.map((i) => excerpt(ctx, ...[a, b][order[i]], len)))
      : [await excerpt(ctx, ref)];
    if (version !== generation) return;
    let t = (base = clock() + 0.04);
    for (const [i, { buffer, title }] of pieces.entries()) {
      const source = ctx.createBufferSource();
      sources.push(source);
      source.buffer = buffer;
      source.connect(engine.score);
      source.start(t, seek);
      const end = t + buffer.duration - seek;
      plans.push({
        i: 0,
        start: t - seek,
        end,
        data: buffer,
        label: blind ? 'Take ' + (ids[i] ? 'B' : 'A') : title,
      });
      cutoff = end;
      t = end + 0.45;
    }
  } catch (e) {
    if (version === generation) {
      stop();
      write('now', e.message);
    }
  }
}
function toggle() {
  if (!playing) return start(live());
  if (paused) ctx.resume();
  else ctx.suspend();
  paused = !paused;
  draw();
}
function hit(id, won = 0) {
  if (!engine) fresh();
  const data = engine.cue(id, won);
  const name = id === 8 || (id === 0 && won) ? 'Win · Collect' : names[id];
  if (!data) {
    log(name + ' · skipped');
    return;
  }
  const b = $('pads').children[id === 8 ? 0 : id];
  b.classList.add('hit');
  setTimeout(() => b.classList.remove('hit'), 175);
  plot(b.querySelector('canvas'), data);
  if (!following || !playing) inspect(data, name);
  log(name);
}
function manual(id, won = 0) {
  if (paused) toggle();
  unlock();
  if (!engine) fresh();
  if (live() && playing) recorded.push([+(clock() - base).toFixed(3), id, won]);
  if (id >= 7) return event(id, won, true);
  following = false;
  hit(id, won);
}
function event(id, won = 0, custom = false) {
  if (custom && (id === 7 || id === 8)) {
    // Discard the old scenario, but keep later manual actions on a replay.
    pending = pending.filter((e) => e[3]);
    if (id === 7) {
      const t = clock() - base;
      pending.push(...round.slice(1).map(([at, ...e]) => [t + at, ...e]));
      pending.sort((a, b) => a[0] - b[0]);
    }
  }
  if (id === 10) return;
  if (id === 11) {
    $('continuous').checked = !!won;
    if (continuous() && current?.i === -1) event(9);
    draw();
    return;
  }
  if (id === 9) {
    plans = [];
    current = null;
    engine.play(-1);
    return;
  }
  if (id === 7 || id === 8) {
    if (rushing === (id === 7)) return;
    rushing = id === 7;
    plans = [];
    current = null;
    cutoff = Infinity;
    if (rushing) {
      engine.cue(7);
      rushTime = clock();
      log('Citrus Dash');
    } else {
      if (won) hit(8, won);
      else engine.cue(8);
      log('Back to grass');
    }
    draw();
  } else hit(id, won);
}
function rush() {
  if (soloDash) return start();
  if (rushing) return manual(8);
  if (!playing || listening()) {
    mode = 'live';
    scene = 0;
    start();
  } else if (score()) {
    mode = 'live';
    scene = 0;
    clearHistory();
    recorded.push([0, 10, first]);
  }
  manual(7);
}
function go(i, style = ['walk', 'passage', 'pair'].includes(flow) ? 'single' : flow) {
  mode = 'score';
  first = (i + 26) % 26;
  flow = style;
  dest = routes[first][0];
  following = true;
  start();
}
function tick() {
  if (!playing || paused) return;
  const now = clock();
  elapsed = Math.max(0, now - base);
  while (pending.length && pending[0][0] <= elapsed) {
    const [, id, won, custom] = pending.shift();
    event(id, won, custom);
  }
  if (clock() >= cutoff) {
    stop();
    return;
  }
  while (plans.length && plans[0].start <= now) {
    current = plans.shift();
    if (current.i === -1 && continuous()) {
      event(9);
      break;
    }
    selected = current.i;
    if (!listening()) history.push(selected);
    if (history.length > 3) history.shift();
    if (following || listening()) inspect(current.data, current.label || title(selected));
    draw();
  }
  position();
}
function position() {
  const pos = current ? Math.max(0, clock() - current.start) : 0;
  const gap = current?.i === -1;
  const total = current ? current.end - current.start : 0;
  let label, detail, value, max;
  if (rushing) {
    value = (clock() - rushTime) % 24;
    max = 24;
    label = 'Citrus Dash · Loop';
  } else if (listening()) {
    label = current?.label || (playing ? 'Preparing…' : 'Ready');
    value = pos;
    max = total || references[ref][4];
    if (playing && current && clock() > current.end) label = 'Next take…';
  } else if (audition()) {
    const path = audition();
    max = duration(path);
    value = duration(path.slice(0, path.indexOf(selected))) + pos;
    label = 'Cue ' + code(selected) + ' · ' + title(selected);
  } else if (score()) {
    value = (times[selected] || 0) + pos;
    max = 180;
    label = 'Cue ' + code(selected) + ' · ' + title(selected);
  } else {
    value = pos;
    max = total || 1;
    label = gap
      ? 'Quiet · ' + Math.max(0, Math.ceil(total - pos)) + 's left'
      : current
        ? 'Cue ' + code(selected) + ' · ' + title(selected)
        : playing
          ? 'Next breath…'
          : 'Ready · Adaptive';
    detail = stamp(elapsed) + ' elapsed';
  }
  write('now', label);
  write('time', detail || stamp(value) + ' / ' + stamp(max));
  const input = $('progress');
  if (!input.matches(':active')) {
    input.max = max;
    input.value = value;
  }
  $('rail').firstChild.style.width = Math.min(100, (value / max) * 100) + '%';
  if (!$('phraseMap').hidden) {
    const offset = times[selected] - times[mapped[0]] + pos;
    $('contour').style.setProperty('--cursor', Math.min(100, (100 * offset) / duration(mapped)) + '%');
  }
}
function mapPhrase() {
  const path = passageOf[selected];
  const shown = path && !listening() && !rushing && (score() || current);
  show('phraseMap', shown);
  if (!shown || mapped === path) return;
  mapped = path;
  write('phraseName', title(path[0]));
  write(
    'phraseLength',
    (path.length > 1 ? 'Cues ' + code(path[0]) + '–' + code(path.at(-1)) : 'Cue ' + code(path[0])) +
      ' · ' +
      seconds(path),
  );
  contour($('contour'), path);
}
function choices() {
  const gap = current?.i === -1;
  const options = rushing ? returns : gap || !current ? entries : routes[selected];
  write(
    'path',
    rushing
      ? 'After the result, the flute returns through a quieter passage.'
      : gap
        ? 'A written exit. Only game sounds play until the next entry.'
        : !current
          ? continuous()
            ? 'The flute follows the same turns without long breaks.'
            : 'A solo flute wanders between passages, with quiet intervals for the village.'
          : options.length === 1
            ? 'This phrase carries straight into its written answer.'
            : 'The director favours less recent passages.' +
              (!continuous() && exits.includes(selected) ? ' It can rest here, too.' : ''),
  );
  $('trail').replaceChildren();
  for (const i of history.length ? history : []) {
    const c = document.createElement('span');
    c.textContent = title(i);
    $('trail').append(c);
  }
  if (!$('trail').children.length) $('trail').innerHTML = '<span>Opening choices</span>';
  $('options').replaceChildren();
  const optionHeading = $('options').previousElementSibling;
  optionHeading.textContent = rushing
    ? 'Return passages'
    : gap || !current
      ? 'Entry cues'
      : 'Possible next passages';
  for (const i of options) {
    const el = document.createElement('span');
    el.textContent = options.length > 5 ? code(i) : title(i);
    el.title = code(i) + ' · ' + title(i);
    $('options').append(el);
  }
}
function scorePanel() {
  const i = selected;
  const path = passageOf[i];
  const opts = routes[detailed ? i : path.at(-1)];
  active($('showCues'), detailed);
  active($('showPassages'), !detailed);
  show('passages', !detailed);
  show('cues', detailed);
  show('flows', detailed);
  all('#walks button').forEach((b, j) => active(b, touring() && walk === j));
  all('[data-flow]').forEach((b) => active(b, b.dataset.flow === flow));
  all('#passages button').forEach((b, k) => active(b, passages[k] === path));
  all('#cues button').forEach((b, k) => {
    active(b, i === k);
    b.toggleAttribute('data-link', opts.includes(k));
  });
  write(
    'role',
    !detailed
      ? 'Play ' + title(path[0]) + ' into'
      : code(i) +
          ' · ' +
          title(i) +
          ' · ' +
          phrases[i][1] +
          (entries.includes(i) ? ' · Entry' : '') +
          (returns.includes(i) ? ' · Return' : '') +
          (exits.includes(i) ? ' · Exit' : ''),
  );
  $('edges').replaceChildren();
  for (const j of opts) {
    const b = button('edges', '→ ' + title(j), () => {
      first = detailed ? i : path[0];
      dest = j;
      flow = detailed ? 'route' : 'pair';
      start();
    });
    b.title = 'Play ' + title(detailed ? i : path[0]) + ' into ' + title(j);
    active(b, (detailed ? flow === 'route' && i === first : flow === 'pair' && path[0] === first) && dest === j);
  }
}
function draw() {
  const [name, description, pic] = scenes[scene];
  all('[data-mode]').forEach((b) => {
    active(b, mode === b.dataset.mode);
    show(b.dataset.mode, mode === b.dataset.mode);
  });
  all('#scenes button').forEach((b, i) => active(b, live() && i === scene));
  all('#refs button').forEach((b, i) => active(b, ref === i));
  all('[data-take]').forEach((b, i) => active(b, take === i));
  show('scenarios', live());
  show('refs', !blind);
  show('ab', blind);
  write('blind', blind ? 'References' : 'Blind A/B');
  write(
    'phase',
    rushing ? 'Rush Hour' : live() ? name : score() ? 'Score study' : blind ? 'Blind A/B' : 'Reference',
  );
  write(
    'badge',
    rushing
      ? '24 s loop'
      : live()
        ? continuous()
          ? 'Continuous'
          : 'Adaptive'
        : score()
          ? 'Solo flute'
          : blind
            ? 'Matched RMS'
            : references[ref][1],
  );
  write(
    'title',
    rushing
      ? 'Citrus Dash'
      : listening()
        ? blind
          ? 'Blind comparison'
          : references[ref][0]
        : current?.i === -1
          ? 'Quiet interval'
          : 'Through the Grass',
  );
  write(
    'desc',
    soloDash
      ? 'The 24-second Rush Hour performance, looping without effects.'
      : rushing
        ? 'Follow the hits. A win pays out once, then the flute returns.'
        : live()
          ? description
          : score()
            ? {
                walk:
                  'Walk ' +
                  (walk + 1) +
                  ' · ' +
                  walks[walk].length +
                  ' connected cues, played once without a long pause.',
                all: 'All 26 cues, looping in score order.',
                single: title(first) + ' · Hear this cue on its own.',
                passage: title(first) + ' · ' + seconds(passageOf[first]) + ' · Play the whole passage once.',
                pair: title(first) + ' → ' + title(dest) + ' · Two whole passages in one performance.',
                once: 'Play from this cue to the end of the score.',
                repeat: 'Repeat this breath with a fresh performance.',
                route: title(first) + ' → ' + title(dest) + ' · Play both sides of the junction.',
              }[flow]
            : blind
              ? 'Two takes with a short gap. Reveal the order after listening.'
              : ref < 4
                ? 'Original produced recording · Local listening copy.'
                : ref === 4
                  ? 'Previous soundboard render · Before the solo rewrite.'
                  : ref === 9
                    ? 'Previous solo flute · Before the new phrasing and transitions.'
                    : 'Current solo performance · Same flute as the game.',
  );
  $('hero').style.setProperty('--art', art(rushing ? 'coach' : live() ? pic : score() ? 'forest' : 'lane'));
  write('play', playing && !paused ? 'Ⅱ Pause' : paused ? '▶ Resume' : '▶ Play');
  write('dash', soloDash ? '← Through the Grass' : '▶ Citrus Dash');
  write('jump', rushing ? '← Flute' : '⚡ Rush now');
  show('jump', !listening());
  show('skip', live() && current?.i === -1);
  $('progress').disabled = rushing || live() || !!audition() || (listening() && blind);
  show('rail', $('progress').disabled);
  $('progress').title = score() ? 'Choose a breath to play from' : 'Playback position';
  if (live()) choices();
  if (score()) scorePanel();
  mapPhrase();
  position();
}
function shuffle() {
  stop();
  order = Math.random() > 0.5 ? [0, 1] : [1, 0];
  write('answer', 'Order hidden until you reveal it.');
}
function clearHistory() {
  recorded = [];
}
function newScene(i) {
  mode = 'live';
  scene = i;
  following = true;
  clearHistory();
  start();
}
function setup() {
  $('rail').append(document.createElement('div'));
  $('play').onclick = toggle;
  $('replay').onclick = () => (soloDash ? solo() : start(true));
  $('dash').onclick = () => (soloDash ? start() : solo());
  $('continuous').checked = continuousStart;
  $('continuous').onchange = () => {
    if (playing) {
      const value = +continuous();
      recorded.push([+(clock() - base).toFixed(3), 11, value]);
      event(11, value);
    } else {
      continuousStart = continuous();
      clearHistory();
      draw();
    }
  };
  $('stop').onclick = stop;
  $('jump').onclick = rush;
  $('skip').onclick = () => manual(9);
  $('payout').onclick = () => {
    if (soloDash) {
      mode = 'live';
      scene = 0;
      soloDash = false;
      clearHistory();
    }
    if (!rushing) return manual(0, 1);
    manual(8, 1);
  };
  $('shuffle').onclick = () => {
    $('seed').value = 1 + Math.floor(Math.random() * 2147483645);
    newScene(0);
  };
  $('seed').value = Number(param.get('seed')) || 528;
  $('seed').onchange = () => {
    $('seed').value = seed();
    newScene(scene);
  };
  $('copy').onclick = async () => {
    const url = new URL(location.href);
    url.search = new URLSearchParams({
      mix: 33,
      scene,
      seed: seed(),
      events: JSON.stringify(recorded),
      continuous: +continuousStart,
      score: volume[0],
      effects: volume[1],
    });
    try {
      await navigator.clipboard.writeText(url.href);
      write('copy', 'Copied ✓');
      setTimeout(() => write('copy', 'Copy replay link'), 1600);
    } catch {
      prompt('Replay link', url.href);
    }
  };
  $('progress').onchange = (e) => {
    if (score()) go(at(+e.target.value));
    else if (!blind) start(false, +e.target.value);
  };
  $('progress').oninput = (e) => write('time', stamp(+e.target.value));
  $('scope').ontoggle = () => {
    if (visible) inspect(visible.buffer, visible.name);
  };
  $('track').onclick = () => {
    following = true;
    if (current?.data) inspect(current.data, current.label || title(current.i));
    else log('Waiting for the flute');
  };
  for (const b of all('[data-mode]'))
    b.onclick = () => {
      if (b.dataset.mode !== mode) selectMode(b.dataset.mode);
    };
  for (const b of all('[data-flow]'))
    b.onclick = () => go(b.dataset.flow === 'all' ? 0 : selected, b.dataset.flow);
  $('showCues').onclick = $('showPassages').onclick = (e) => {
    detailed = e.currentTarget.id === 'showCues';
    scorePanel();
  };
  const longest = Math.max(...passages.map(duration));
  for (const path of passages) {
    const b = button('passages', title(path[0]), () => go(path[0], 'passage'));
    b.style.setProperty('--length', (duration(path) * 100) / longest + '%');
    b.title = path.map(title).join(' → ') + ' · ' + seconds(path);
    b.innerHTML += '<span>' + seconds(path) + '</span>';
  }
  walks.forEach((path, i) => {
    const b = button('walks', 'Walk ' + (i + 1) + ' · ' + stamp(duration(path)), () => {
      walk = i;
      go(path[0], 'walk');
    });
    b.title = path.map(title).join(' → ');
  });
  for (const [i, p] of phrases.entries()) {
    const b = button('cues', code(i), () => go(i));
    const stampLabel = stamp(times[i]);
    b.title = 'Cue ' + code(i) + ' · ' + p[0] + ' · ' + seconds([i]) + ' at ' + stampLabel;
    b.setAttribute('aria-label', b.title);
    b.innerHTML += '<span>' + seconds([i]) + '</span>';
  }
  scenes.forEach(([name, desc, pic], i) => {
    const b = button('scenes', name, () => newScene(i));
    b.title = desc;
    b.style.setProperty('--pic', art(pic));
  });
  for (const [i, id] of ['Score', 'Effects'].entries()) {
    const user = param.get(id.toLowerCase());
    if (user != null && +user >= 0 && +user <= 1) volume[i] = +user;
    const row = document.createElement('div');
    const v = Math.round(volume[i] * 100);
    row.className = 'row mixrow';
    row.innerHTML =
      '<label for="' +
      id +
      '">' +
      id +
      '</label><input type="range" id="' +
      id +
      '" min="0" max="100" value="' +
      v +
      '"><output>' +
      v +
      '</output><button class="small">Mute</button>';
    $('mix').append(row);
    const b = row.lastChild;
    let muted = false;
    const set = () => {
      volume[i] = muted ? 0 : +$(id).value / 100;
      row.querySelector('output').value = Math.round(volume[i] * 100);
      active(b, muted);
      b.textContent = muted ? 'Unmute' : 'Mute';
      b.setAttribute('aria-label', b.textContent + ' ' + id);
      levels();
    };
    b.onclick = () => {
      muted = !muted;
      set();
    };
    $(id).oninput = () => {
      muted = false;
      set();
    };
    set();
  }
  names.forEach((name, i) => {
    const b = button('pads', '', () => manual(i));
    b.innerHTML =
      '<span class="padTop">' +
      name +
      '<kbd>' +
      (i + 1) +
      '</kbd></span><canvas width="160" height="56" aria-hidden="true"></canvas>';
    const context = {
      createBuffer: (_, n, sampleRate) => {
        const x = new Float32Array(n);
        return { sampleRate, duration: n / sampleRate, getChannelData: () => x };
      },
    };
    const data = effect(context, i, seeded(45));
    if (i === 0) inspect(data, name);
    plot(b.lastChild, data);
  });
  references.forEach(([name, d], i) => {
    const b = button('refs', '▶ ' + name, () => {
      ref = i;
      following = true;
      start();
    });
    b.innerHTML += '<span>' + d + '</span>';
  });
  pairs.forEach(([title], i) => $('pair').add(new Option(title, i)));
  $('blind').onclick = () => {
    blind = !blind;
    take = 2;
    shuffle();
  };
  $('pair').onchange = $('swap').onclick = shuffle;
  $('reveal').onclick = () => {
    const ids = pairs[+$('pair').value].slice(1, 3);
    write('answer', order.map((j, i) => (i ? 'B · ' : 'A · ') + references[ids[j][0]][0]).join('    /    '));
  };
  all('[data-take]').forEach(
    (b, i) =>
      (b.onclick = () => {
        take = i;
        start();
      }),
  );
  document.onkeydown = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      stop();
      return;
    }
    if (e.target.matches('select,input')) return;
    if (/^[1-7]$/.test(e.key)) manual(+e.key - 1);
    if (e.key.toLowerCase() === 'r' && !listening()) rush();
    if (['[', ']'].includes(e.key)) go(Math.max(0, selected) + (e.key === '[' ? -1 : 1));
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      toggle();
    }
  };
  document.onvisibilitychange = () => {
    if (document.hidden && playing && !paused) toggle();
  };
  if (scenes[+param.get('scene')]) scene = +param.get('scene');
  if (param.get('mode') === 'listen') mode = 'listen';
  try {
    const events = JSON.parse(param.get('events'));
    if (Array.isArray(events))
      recorded = events
        .slice(0, 1000)
        .filter(
          (x) =>
            Array.isArray(x) &&
            Number.isFinite(x[0]) &&
            x[0] >= 0 &&
            Number.isInteger(x[1]) &&
            x[1] >= 0 &&
            x[1] <= 11 &&
            (!x[2] || (Number.isInteger(x[2]) && x[2] >= 0 && x[2] < 26)),
        );
  } catch {}
  if (param.has('cue') && phrases[+param.get('cue') - 1]) {
    mode = 'score';
    detailed = true;
    first = selected = +param.get('cue') - 1;
    dest = routes[first][0];
    if (['route', 'once', 'repeat', 'single'].includes(param.get('flow'))) flow = param.get('flow');
    const to = +param.get('to') - 1;
    if (routes[first].includes(to)) dest = to;
  }
  if (passages[+param.get('passage') - 1]) {
    mode = 'score';
    detailed = false;
    flow = 'passage';
    first = selected = passages[+param.get('passage') - 1][0];
    dest = routes[first][0];
  }
  if (walks[+param.get('walk') - 1]) {
    walk = +param.get('walk') - 1;
    mode = 'score';
    flow = 'walk';
    first = selected = walks[walk][0];
    dest = walks[walk][1];
  }
  draw();
  setInterval(tick, 20);
}
try {
  const response = await fetch('../art/music?v=33');
  const bytes = await response.arrayBuffer();
  const data = await new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')),
  ).blob();
  const url = URL.createObjectURL(new Blob([data], { type: 'text/javascript' }));
  create = (await import(url)).create;
  URL.revokeObjectURL(url);
  setup();
  write('status', bytes.byteLength.toLocaleString('en-US') + ' B audio bank');
  $('desk').inert = false;
} catch (e) {
  console.error(e);
  write('status', 'Audio unavailable');
}
