import * as T from 'three';
import { WebGLRenderer } from '../engine.js';
import { settings } from '../scenery/settings.js';
import { palette } from '../scenery/materials.js';
import { workshopLight } from '../game/light.js';
import { shops, catalog } from '../game/economy.js';
import { pulse } from '../game/actors/steps.js';
import { employees, residents, fitting } from './fitting.js';

const get = (id) => document.getElementById(id);
const stage = get('stage');
const renderer = new WebGLRenderer({ alpha: true, antialias: true });
const { domElement: canvas } = renderer;
canvas.tabIndex = 0;
canvas.setAttribute('aria-label', 'Turn with the arrow keys. Home resets the view.');
stage.append(canvas);
const { material } = workshopLight(palette(settings.light).uniforms);
// Studio light has neither scenery nor baked character maps.
material.uniforms.portrait.value = true;
const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
for (const key of ['actorCuts', 'workshops', 'skyMap', 'shadeMap']) material.uniforms[key].value = blank;
const stageScene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
const pressed = (el, on) => el.setAttribute('aria-pressed', on);
const enabled = (id) => get(id).getAttribute('aria-pressed') === 'true';

function draw(scene, w, h, size, y, angle) {
  const half = ((size * w) / h) * 0.5;
  renderer.setSize(w, h, false);
  camera.left = -half;
  camera.right = half;
  camera.top = size * 0.5;
  camera.bottom = -size * 0.5;
  camera.position.set(0, y + 10 * Math.sin(angle), 10 * Math.cos(angle));
  camera.lookAt(0, y, 0);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

const pageSize = 9;
const roles = ['', ...shops];
const labels = ['Everyday', 'Lemonade', 'News', 'Pizza', 'Coffee', 'Market', 'Factory', 'Office'];
const colors = [
  '#dcebe2',
  '#f2dbd5',
  '#f6e5be',
  '#f3dbdc',
  '#dee9ee',
  '#e2e4f0',
  '#e7ebca',
  '#f5dfcf',
  '#dfebe1',
];
let group = residents,
  actor = residents[3],
  role = '',
  model;
let yaw = 0.29,
  pitch = 0.22,
  time = 0.84,
  stride = 0;
let last = 0,
  frame,
  hello = -Infinity;
function render(now) {
  frame = null;
  const dt = last ? Math.min(0.08, (now - last) * 0.001) : 0;
  last = now;
  const walk = enabled('walk'),
    spin = enabled('turn'),
    close = enabled('zoom');
  if (spin) yaw += dt * 0.87;
  const age = (now - hello) / 1000,
    wave = pulse(age, 0, 0.42, 1.82, 2.22);
  const pace = walk ? 1 - wave : 0;
  if (walk || age <= 2.22) time += dt;
  stride += dt * 8 * pace;
  const { who, root } = model;
  model.pose(time, { walk: pace, stride, wave, attention: wave });
  if (!walk) {
    const head = root.getObjectByName('Look').rotation;
    head.set(-0.135 + (head.x + 0.135) * wave, head.y * wave, head.z * wave);
  }
  root.rotation.y = yaw;
  const w = stage.clientWidth,
    h = stage.clientHeight;
  const scale = Math.max(1.5, Math.min(2, devicePixelRatio));
  const size = close ? Math.max(0.91, (1.04 * h) / w) : Math.max(1.44, (1.11 * h) / w);
  // Leave the name clear of a tall toque when the preview is narrow.
  const center = who.eyeY * 0.001 * who.scale - (w < 430 ? 0.018 : 0.078);
  draw(stageScene, w * scale, h * scale, size, close ? center : 0.59, pitch);
  if (walk || spin || age < 2.22) invalidate();
}
function invalidate() {
  frame ??= requestAnimationFrame(render);
}

// Render an entire row in one pass, then release its rig buffers. Keep the
// buttons and their canvases when choosing another person in the same group.
function thumbnails(id, choices, select) {
  const portrait = id === 'people';
  const w = portrait ? 240 : 180,
    h = portrait ? 194 : 236;
  const scene = new T.Scene();
  const size = portrait ? 0.83 : 1.43;
  const models = choices.map(({ person, job }, i) => {
    const m = fitting(scene, material, person, job);
    m.pose(0.84);
    m.root.getObjectByName('Look').rotation.set(-0.135, 0, 0);
    m.root.rotation.y = portrait ? -0.08 : 0.21;
    m.root.position.x = ((i - (choices.length - 1) * 0.5) * size * w) / h;
    if (portrait) {
      m.root.scale.setScalar(1);
      m.root.position.y = 0.81 - m.who.eyeY * 0.001;
    }
    return m;
  });
  draw(scene, w * choices.length, h, size, portrait ? 0.774 : 0.59, 0.16);
  const buttons = choices.map((choice, i) => {
    const button = document.createElement('button');
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    image.getContext('2d').drawImage(canvas, w * i, 0, w, h, 0, 0, w, h);
    const { person, job } = choice;
    const name = portrait ? person.name : labels[roles.indexOf(job)];
    if (portrait) button.style.setProperty('--wash', colors[i]);
    else button.title = job ? catalog[job].title : name;
    button.dataset.value = portrait ? person.id : job;
    button.append(image, name);
    button.onclick = () => select(choice);
    return button;
  });
  get(id).replaceChildren(...buttons);
  for (const m of models) m.dispose();
  scene.footfallPlane.dispose();
}

const mark = (id, value) => {
  for (const button of get(id).children) pressed(button, button.dataset.value === value);
};
let lastRow, lastOutfits;
function show() {
  hello = -Infinity;
  model?.dispose();
  model = fitting(stageScene, material, actor, role);
  const crew = group === employees;
  pressed(get('locals'), !crew);
  pressed(get('staff'), crew);
  get('name').textContent = actor.name;
  get('wearing').textContent = role ? catalog[role].title : 'Everyday';
  get('roster-heading').textContent = crew ? 'Choose an employee' : 'Choose a villager';
  get('pager').hidden = !crew;
  const page = Math.floor(group.indexOf(actor) / pageSize);
  const start = page * pageSize;
  get('page').textContent = page + 1 + ' / ' + Math.ceil(group.length / pageSize);
  const row = crew ? role + page : 'village';
  if (row !== lastRow) {
    thumbnails(
      'people',
      group.slice(start, start + pageSize).map((person) => ({ person, job: crew ? role : '' })),
      (choice) => {
        actor = choice.person;
        show();
      },
    );
    lastRow = row;
  }
  if (lastOutfits !== actor) {
    const styles = crew ? shops : roles;
    get('outfits').style.setProperty('--count', styles.length);
    thumbnails(
      'outfits',
      styles.map((job) => ({ person: actor, job })),
      (choice) => {
        role = choice.job;
        show();
      },
    );
    lastOutfits = actor;
  }
  mark('people', actor.id);
  mark('outfits', role);
  history.replaceState(null, '', '#' + actor.id + (role ? '/' + role : ''));
  invalidate();
}
function switchTo(list) {
  if (group === list) return;
  group = list;
  actor = group[0];
  if (group === employees) role ||= shops[0];
  else role = '';
  show();
}
get('locals').onclick = () => switchTo(residents);
get('staff').onclick = () => switchTo(employees);
function pageBy(delta) {
  const count = Math.ceil(group.length / pageSize);
  const page = Math.floor(group.indexOf(actor) / pageSize);
  actor = group[((page + delta + count) % count) * pageSize];
  show();
}
get('next').onclick = () => pageBy(1);
get('prev').onclick = () => pageBy(-1);
for (const key of ['walk', 'turn', 'zoom']) {
  get(key).onclick = () => {
    pressed(get(key), !enabled(key));
    invalidate();
  };
}
function reset() {
  yaw = 0.29;
  pitch = 0.22;
  pressed(get('turn'), false);
  pressed(get('zoom'), false);
  invalidate();
}
get('reset').onclick = reset;
get('greet').onclick = () => {
  hello = performance.now();
  invalidate();
};
function rotate(dx, dy) {
  pressed(get('turn'), false);
  yaw += dx;
  pitch = Math.max(0.03, Math.min(1.24, pitch + dy));
  invalidate();
}
let drag;
canvas.onpointerdown = (e) => {
  if (drag || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  drag = e;
};
canvas.onlostpointercapture = () => {
  drag = null;
};
canvas.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag.pointerId) return;
  rotate((e.clientX - drag.clientX) * 0.014, (drag.clientY - e.clientY) * 0.009);
  drag = e;
};
canvas.onkeydown = (e) => {
  const direction = {
    ArrowLeft: [-0.23, 0],
    ArrowRight: [0.23, 0],
    ArrowUp: [0, 0.13],
    ArrowDown: [0, -0.13],
  }[e.key];
  if (direction) rotate(...direction);
  else if (e.key === 'Home') reset();
  else return;
  e.preventDefault();
};
function openLink() {
  const [id, job] = location.hash.slice(1).split('/');
  const selected = [...residents, ...employees].find((p) => p.id === id);
  if (selected) {
    group = employees.includes(selected) ? employees : residents;
    actor = selected;
    role = shops.includes(job) ? job : group === employees ? shops[0] : '';
  }
  show();
}
window.addEventListener('hashchange', openLink);
openLink();
new ResizeObserver(invalidate).observe(stage);
