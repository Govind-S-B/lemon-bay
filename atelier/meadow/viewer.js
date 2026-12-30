import { constrain, lens, parseView, reframe, shot, travel, views } from './camera.js';
import { createStudy, initialStyle, studies, village } from './studio.js';
import { gestures } from './gestures.js';

const root = document.querySelector('main');
const get = (id) => document.getElementById(id);
const tools = get('tools'),
  picker = get('picker'),
  list = get('styles');
const compare = get('switch'),
  motion = get('motion'),
  status = get('status');
const stops = Array.from(get('views').children);
const params = new URLSearchParams(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const state = params.has('empty') ? null : village();
const { camera, set } = lens();
const label = (key) => studies[key]?.[0] || 'Turf';
let active, other, loading, next, flight, notice;
let width = root.clientWidth,
  height = root.clientHeight;
let key = parseView(location.hash.slice(1));
const initial = initialStyle(params, key);
let frame = shot(key, width / height, initial);
let last,
  time = 1.7,
  resting = params.has('still') || reduce.matches,
  settleFrames = 0;

function saveView() {
  if (!active) return;
  // The two overviews have different centres. A shared comparison link
  // should reopen on exactly the frame that was on screen.
  const target = flight?.to || frame;
  const named = key && shot(key, width / height, active.style).every((v, i) => v === target[i]);
  const hash = named ? key : target.map((v) => +v.toFixed(4)).join(',');
  const url = new URL(location.href);
  url.searchParams.set('style', active.style);
  url.hash = hash;
  history.replaceState(null, '', url);
}
function schedule() {
  if (!next && !document.hidden && active && !active.lost) next = requestAnimationFrame(paint);
}
function refresh() {
  // After a gesture, replace the overscanned pan image with a stationary
  // one even when the user is inspecting a still frame.
  settleFrames = 2;
  schedule();
}
function paint(now) {
  next = null;
  if (document.hidden || !active || active.lost) return;
  if (last && !resting && !loading) time += Math.min(0.1, (now - last) * 0.001);
  last = now;
  if (flight) {
    const t = (now - flight.start) / flight.duration;
    frame = constrain(travel(flight.from, flight.to, Math.max(0, t)), width / height);
    if (t >= 1) flight = null;
    settleFrames = 2;
  }
  set(frame, width / height);
  active.render(time, touches.size);
  settleFrames--;
  if (!resting || flight || settleFrames > 0) schedule();
}
function markViews() {
  for (const button of stops) {
    const selected = button.dataset.shot === key;
    button.setAttribute('aria-pressed', selected);
  }
}
function go(name) {
  key = parseView(name);
  const destination = shot(key, width / height, active?.style || initial);
  const duration =
    530 + Math.min(460, 7.5 * Math.hypot(destination[0] - frame[0], destination[1] - frame[1]));
  flight =
    active && !resting && !reduce.matches
      ? { from: frame, to: destination, start: performance.now(), duration }
      : null;
  if (!flight) frame = destination;
  markViews();
  saveView();
  refresh();
}
function move(before, after, scale) {
  flight = null;
  frame = reframe(frame, width, height, before, after, scale);
  key = null;
  markViews();
  clearTimeout(move.delay);
  move.delay = setTimeout(saveView, 175);
  refresh();
}
function note(text, duration) {
  clearTimeout(notice);
  status.textContent = text;
  status.hidden = !text;
  if (duration)
    notice = setTimeout(() => {
      status.hidden = true;
    }, duration);
}
function setMenu(open) {
  list.hidden = !open;
  picker.setAttribute('aria-expanded', open);
  if (open) list.querySelector('[aria-pressed=true]')?.focus();
}
function show(showTools) {
  setMenu(false);
  tools.hidden = !showTools;
  if (!showTools) note('');
}
function tooltip(button, text, shortcut) {
  button.setAttribute('aria-label', text);
  button.dataset.tip = text + ' · ' + shortcut;
}
function showState() {
  const name = label(active.style);
  const dry = active.style === 'glade';
  stops[1].dataset.shot = dry ? 'ridge' : 'lake';
  stops[1].querySelector('use').setAttribute('href', dry ? '#ridge' : '#water');
  tooltip(stops[1], dry ? 'Forest ridge' : 'Lake', '2');
  document.title = name + ' · Lemon Bay';
  get('current').textContent = name;
  picker.setAttribute('aria-label', 'Scenery · ' + name);
  for (const button of list.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', button.dataset.style === active.style);
  }
  tooltip(compare, 'Compare with ' + label(comparison()), 'C');
  tooltip(motion, resting ? 'Play' : 'Pause', 'Space');
  motion.querySelector('use').setAttribute('href', resting ? '#play' : '#pause');
  markViews();
}
function toggleMotion() {
  resting = !resting;
  if (resting && flight) {
    frame = flight.to;
    flight = null;
  }
  last = null;
  refresh();
  showState();
}
function comparison() {
  return other?.style || (active.style === 'coast' || active.style === 'glade' ? 'summer' : 'coast');
}
async function select(name) {
  setMenu(false);
  if (loading || name === active?.style) return;
  loading = true;
  const first = !active;
  try {
    if (other?.style !== name || other.lost) {
      if (!first) note('Preparing ' + label(name) + '…');
      // Let the browser paint the scene and its loading state before building.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      other?.retire();
      other = null;
      const canvas = first ? root.querySelector('canvas') : document.createElement('canvas');
      other = await createStudy(name, params, state, camera, canvas);
    }
    other.resize(width, height);
    set(frame, width / height);
    other.render(time, touches.size);
    if (active) active.canvas.hidden = true;
    root.prepend(other.canvas);
    other.canvas.hidden = false;
    [active, other] = [other, active];
    if (first) {
      get('arrival').remove();
      show(!params.has('clean'));
    } else {
      note('');
      saveView();
    }
    showState();
    last = null;
    refresh();
  } catch (error) {
    console.error(error);
    if (first)
      get('arrival').querySelector('span').textContent =
        error.message === 'WebGL2 required'
          ? 'This preview needs WebGL 2.'
          : 'The scenery could not load. Refresh to try again.';
    else note('Could not prepare ' + label(name), 3500);
  } finally {
    loading = false;
  }
}

for (const [name, [title, description]] of Object.entries(studies)) {
  if (name === 'coast') list.append(document.createElement('hr'));
  const button = document.createElement('button');
  const heading = document.createElement('strong'),
    summary = document.createElement('span');
  button.dataset.style = name;
  heading.textContent = title;
  summary.textContent = description;
  button.append(heading, summary);
  button.onclick = () => {
    picker.focus({ preventScroll: true });
    select(name);
  };
  list.append(button);
}
picker.onclick = () => setMenu(list.hidden);
motion.onclick = () => {
  setMenu(false);
  toggleMotion();
};
compare.onclick = () => select(comparison());
get('clean').onclick = () => show(false);
for (const button of stops)
  button.onclick = () => {
    setMenu(false);
    go(button.dataset.shot);
  };
const touches = gestures(
  root,
  move,
  () => {
    if (tools.hidden) show(true);
  },
  () => setMenu(false),
  refresh,
);
function onKey(e) {
  if (!active || e.metaKey || e.ctrlKey || e.altKey) return;
  const keyboard = e.key.toLowerCase();
  if (keyboard === 'escape') {
    if (!list.hidden) {
      setMenu(false);
      picker.focus();
    } else show(true);
    return;
  }
  if (!list.hidden && (keyboard === 'arrowup' || keyboard === 'arrowdown')) {
    e.preventDefault();
    const buttons = [...list.querySelectorAll('button')];
    buttons[
      (buttons.indexOf(document.activeElement) + buttons.length + (keyboard === 'arrowdown' ? 1 : -1)) %
        buttons.length
    ].focus();
    return;
  }
  if (keyboard === ' ' && list.contains(e.target)) return;
  const pan = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (pan || ['=', '+', '-'].includes(keyboard)) {
    e.preventDefault();
    const middle = { x: width / 2, y: height / 2 };
    if (pan) move(middle, { x: middle.x + pan[0] * 48, y: middle.y + pan[1] * 48 }, 1);
    else move(middle, middle, keyboard === '-' ? 1.21 : 1 / 1.21);
    return;
  }
  if (e.repeat) return;
  const stop = stops[Number(keyboard) - 1];
  if (!stop && !['h', 'c', ' '].includes(keyboard)) return;
  setMenu(false);
  if (stop) go(stop.dataset.shot);
  else if (keyboard === 'h') show(tools.hidden);
  else if (keyboard === 'c') select(comparison());
  else if (keyboard === ' ') {
    e.preventDefault();
    toggleMotion();
  }
}
addEventListener('keydown', onKey);
addEventListener('hashchange', () => go(location.hash.slice(1)));
addEventListener('resize', () => {
  if (!root.clientWidth || !root.clientHeight) return;
  width = root.clientWidth;
  height = root.clientHeight;
  flight = null;
  frame =
    key && Object.hasOwn(views, key)
      ? shot(key, width / height, active?.style || initial)
      : constrain(frame, width / height);
  active?.resize(width, height);
  saveView();
  refresh();
});
document.addEventListener('visibilitychange', () => {
  last = null;
  if (!document.hidden) refresh();
});
await select(initial);
