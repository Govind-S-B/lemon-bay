import { collections, trades, headings, letters, selected, checkpoint, galleryCompany } from './sets.js';
import * as T from 'three';
import { buildScenery } from '../scenery/index.js';
import { sceneRenderer } from '../scenery/render.js';
import { catalog, advance, capacity, output } from '../game/economy.js';
import { village, workshopState } from '../game/town.js';
import { residents } from '../game/residents.js';
import { streets } from '../game/routes.js';
import { lanes } from '../game/lanes.js';
import { workshopLight } from '../game/light.js';
import { group, batch } from '../game/objects/kit.js';
import { plot } from '../game/objects/details.js';
import { inspection } from './inspect.js';

const $ = (id) => document.getElementById(id);
$('chosen').href = '#' + selected;
$('saved').href = '#' + checkpoint;
const route = new RegExp(`^#([${letters}]{${trades.length}})(?:/([1-${trades.length}]))?$`);
const tint = ['#ac452c', '#844d2b', '#22576a', '#7c3f5a', '#416a43', '#496775'];
const cells = collections.map(({ name, note }, i) => {
  const code = letters[i].repeat(trades.length);
  const choice = headings
    .map((title, k) => {
      const active = checkpoint[k] === letters[i] ? ' aria-description="In AEBCC"' : '';
      return `<a class="cell" href="#${code}/${k + 1}" aria-label="${name} ${title}"${active}><span class="thumb" style="--x:${k * 25}%;--y:${(i * 100) / (collections.length - 1)}%"></span></a>`;
    })
    .join('');
  return `<div class="row" style="--tint:${tint[i]}"><a href="#${code}" aria-label="Preview ${name} village" class="set"><strong>${letters[i]}</strong>${name}<small>${note}</small></a>${choice}</div>`;
});
$('choices').innerHTML =
  `<div class="row head"><span>STYLE</span>${headings.map((h) => `<span>${h}</span>`).join('')}</div>` +
  cells.join('');
$('views').innerHTML = ['Village', 'Stand', 'Mill', 'Farm', 'Bakery', 'Hall']
  .map((label, i) => `<button aria-keyshortcuts="${i}">${label}<em></em></button>`)
  .join('');
$('picks').innerHTML = collections
  .map(
    ({ name }, i) =>
      `<button aria-keyshortcuts="${letters[i]}" style="--tint:${tint[i]}"><b>${letters[i]}</b><span>${name}</span></button>`,
  )
  .join('');
let board,
  code = 'AAAAA',
  slot = -1,
  paused = matchMedia('(prefers-reduced-motion:reduce)').matches;
const stage = $('stage');
// A browser pinch can leave the gallery wider than the visible screen.
// Reflow the lineup and keep both rows of controls within reach.
const view = window.visualViewport;
if (view) {
  const page = document.body.style;
  const study = $('study').style;
  function fitGallery() {
    const zoomed = view.scale > 1.001;
    page.left = zoomed ? view.offsetLeft + 'px' : '';
    page.width = zoomed ? view.width + 'px' : '';
    page.setProperty('--page-height', zoomed ? view.height + 'px' : '');
    study.top = zoomed ? view.offsetTop + 'px' : '';
  }
  view.addEventListener('resize', fitGallery);
  view.addEventListener('scroll', fitGallery);
  fitGallery();
}
let app,
  booting = false;
function change(next, focus = slot) {
  if (focus === slot && next === code) {
    app?.recenter();
    return;
  }
  const url = '#' + next + (focus >= 0 ? '/' + (focus + 1) : '');
  history.replaceState(null, '', url);
  read();
}
function setStyle(i) {
  const next =
    slot < 0 ? letters[i].repeat(trades.length) : code.slice(0, slot) + letters[i] + code.slice(slot + 1);
  change(next);
}
const picks = [...$('picks').children],
  views = [...$('views').children];
picks.forEach((button, i) => (button.onclick = () => setStyle(i)));
views.forEach((button, i) => (button.onclick = () => change(code, i - 1)));
function play() {
  $('pause').textContent = paused ? 'Play' : 'Pause';
  app?.wake();
}
$('pause').onclick = () => {
  paused = !paused;
  play();
};
async function read() {
  const parts = route.exec(location.hash);
  board = !parts;
  $('board').hidden = !board;
  $('study').hidden = board;
  if (board) return;
  code = parts[1];
  slot = Number(parts[2] || 0) - 1;
  // Replacing the mix leaves the current focus, zoom and simulation intact.
  const other = code === selected ? checkpoint : selected;
  const swap = $('swap');
  swap.hidden = code !== selected && code !== checkpoint;
  swap.textContent = other === checkpoint ? '↔ AEBCC' : '↔ Sketchbook';
  swap.onclick = () => change(other);
  const whole = new Set(code).size === 1;
  const style = whole || slot >= 0 ? letters.indexOf(code[Math.max(0, slot)]) : -1;
  const name =
    style >= 0
      ? collections[style].name + (slot >= 0 ? ' · ' + headings[slot] : ' village')
      : code === checkpoint
        ? 'AEBCC village'
        : 'Mixed village';
  $('title').textContent = name;
  $('scope').textContent = slot >= 0 ? 'Change this building' : 'Change the whole village';
  picks.forEach((button, i) => button.setAttribute('aria-pressed', i === style));
  views.forEach((button, i) => {
    button.setAttribute('aria-pressed', i === slot + 1);
    button.querySelector('em').textContent = i > 0 ? code[i - 1] : '';
  });
  play();
  if (!app && !booting) {
    booting = true;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      app = workbench();
    } catch (e) {
      $('stage').querySelector('output').textContent = 'Enable WebGL and reload to preview the village.';
      throw e;
    }
  }
  if (!board) app?.paint();
}
addEventListener('hashchange', read);
addEventListener('keydown', (e) => {
  if (board || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key === 'Escape') location.hash = '';
  else if (e.key.length === 1 && letters.includes(e.key.toUpperCase()))
    setStyle(letters.indexOf(e.key.toUpperCase()));
  else if (/^[0-5]$/.test(e.key)) change(code, Number(e.key) - 1);
});
read();

// The cast and paths stay put for comparisons. Use a temporary company here
// so no choice or trade in this study can affect the player's save.
function workbench() {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const env = new T.Scene(),
    scene = new T.Scene();
  const world = buildScenery(env, renderer),
    light = workshopLight(world.light);
  const camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 260);
  const pitch = (48.6 * Math.PI) / 180,
    off = (130 * Math.cos(pitch)) / Math.sqrt(2);
  // Painted light falls through each window at a different position. The
  // light atlas and the lawn seeds follow the game's plot order, even when
  // the gallery columns have been rearranged.
  const demo = galleryCompany();
  const plots = Object.keys(village);
  const models = [],
    land = [];
  let dirty = true,
    t = 11.71,
    last,
    queued = false,
    currentSlot,
    drawn = '';
  scene.add(light.lawn);
  const draw = sceneRenderer(renderer, env, camera, world, new T.Group(), {
    scene,
    prepare(r) {
      light.shadows(r, scene, dirty);
      dirty = false;
      return true;
    },
  });
  for (const [j, id] of plots.entries()) {
    const i = trades.indexOf(id);
    const [x, z] = demo.sites[id].plot;
    const p = group(scene, x, 0, z);
    p.scale.setScalar(catalog[id].size / 4);
    plot(p, 317 + 424 * j, world.light);
    batch(p, light.material);
    land[i] = p;
  }
  const plan = streets(demo);
  lanes(scene, light)(plan);
  const crew = residents(scene, light);
  function switchTo(k, index) {
    const old = models[k];
    if (old) {
      old.node.traverse((o) => {
        if (!o.isMesh) return;
        // Decorative smoke and glows share a plane across all five plots.
        if (!o.userData.decor) o.geometry.dispose();
        if (o.material !== light.material) o.material.dispose();
      });
      old.node.removeFromParent();
    }
    const node = group(land[k]);
    const update = collections[index].buildings[trades[k]](node);
    batch(node, light.material);
    light.remember(node, false, trades[k]);
    models[k] = { node, update };
    dirty = true;
  }
  const aim = new T.Vector3();
  let fit = 1;
  function position() {
    camera.position.set(aim.x + off, 130 * Math.sin(pitch), aim.z + off);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    wake();
  }
  function project(size) {
    camera.top = T.MathUtils.clamp(size, 1.28, Math.max(10, fit * 1.32));
    camera.bottom = -camera.top;
    camera.right = (camera.top * stage.clientWidth) / Math.max(1, stage.clientHeight);
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    wake();
  }
  function recenter() {
    if (board) return;
    const w = Math.max(1, stage.clientWidth),
      h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h, false);
    const [x, z] =
      slot === -1
        ? demo.sites.vault.plot.map((v) => v - 1)
        : demo.sites[trades[slot]].plot.map((v) => v - [0.86, 1.03, 0.84, 1.043, 1.23][slot]);
    aim.set(x, 0, z);
    fit =
      slot < 0
        ? Math.max(9.42, (10.65 * h) / w)
        : (catalog[trades[slot]].size / 4) * Math.max(3.31, (3.22 * h) / w);
    project(fit);
    position();
  }
  function wake() {
    if (queued || board || document.hidden) return;
    queued = true;
    requestAnimationFrame(frame);
  }
  function frame(now) {
    queued = false;
    if (board || document.hidden || !drawn) return;
    if (!paused) t += Math.min(0.062, (now - (last ?? now)) / 1000);
    last = now;
    world.update(t, camera.top);
    advance(demo, Math.round(t * 1000));
    // Let the cart show all four punnets for a cycle before making room in the demo treasury.
    if (demo.sites.drill.till > 4 * output('drill', 1)) demo.coins = Math.round(capacity(demo) * 0.27);
    crew.update(t, demo, plan);
    models.forEach(({ update }, k) => update(t, workshopState(demo, trades[k], crew.cast)));
    draw();
    if (!paused) wake();
  }
  function paint() {
    for (const id of plots) {
      const i = trades.indexOf(id);
      if (drawn[i] !== code[i]) switchTo(i, letters.indexOf(code[i]));
    }
    if (!drawn) for (const { root } of Object.values(crew.cast)) light.remember(root, true);
    drawn = code;
    if (currentSlot !== slot) recenter();
    currentSlot = slot;
    wake();
  }
  stage.appendChild(renderer.domElement);
  stage.querySelector('output').hidden = true;
  inspection(renderer.domElement, camera, aim, project, position, (ray) => {
    const hit = ray.intersectObjects(land, true).find(({ object }) => !object.userData.decor);
    let target = -1;
    for (let o = hit?.object; o; o = o.parent)
      if (land.includes(o)) {
        target = land.indexOf(o);
        break;
      }
    if (target === slot) target = -1;
    change(code, target);
  });
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(recenter).observe(stage);
  return { paint, wake, recenter };
}
