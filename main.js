import { WebGLRenderer } from './engine.js';
import * as THREE from 'three';
import { sceneRenderer } from './scenery/render.js';
import { buildGlade } from './scenery/glade.js';
import { shot } from './atelier/meadow/camera.js';

import { portraitCanvas } from './game/portraits.js';
import { isWalker, localTrips } from './game/residents.js';
import { buildTown, designs, PREVIEW_LIFT } from './game/town.js';
import { roofHeight, roofAnchor } from './game/sight.js';
import { company } from './game/company.js';
import { developerSaves, libraryDialog, playback } from './game/library.js';
import { visitWait } from './game/rush.js';
import {
  catalog,
  businesses,
  tillFull,
  timeToSale,
  comboPreview,
  placementQuote,
  combos,
  starterLot,
  townLot,
  obstruction,
  freePlot,
  snap,
  LIMIT,
} from './game/economy.js';
import { villageUI } from './game/ui.js';
import { comboNotice } from './game/combo-ui.js';
import { COMBO_RANGE } from './game/combos.js';
import { placementLayer } from './game/placement.js';

const OUTER_SIZE = 160;
const NEAR_SIZE = 1.28;
const root = document.querySelector('#scene-root');
const arrival = document.querySelector('#arrival');

// Show the lemon while the forest is generated and both sets of shadows bake.
await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const parameters = new URLSearchParams(location.search);
const exhibit = parameters.get('preview');
const coast = parameters.get('scenery') === 'coast';
const buildScenery = coast ? (await import('./scenery/index.js')).buildScenery : buildGlade;
const business = ['businesses', 'full', 'crew', 'street', 'legendary', 'combos', 'rush', 'perks'].includes(exhibit)
  ? (await import('./atelier/showcase.js')).showcase(exhibit, Number(parameters.get('luck')), parameters)
  : await company();
let state = business.state, film, library, commands;
function openVillages() {
  if (film) endFilm();
  cancel(false);
  ui.close();
  stop();
  library ??= libraryDialog({ ...commands, rows: business.saves.list }, business.canSave());
  return library.show();
}
function endFilm() {
  if (!film) return;
  film.dispose();
  film = null;
  state = business.state;
  business.visibility(!document.hidden);
  document.querySelector('#hud').hidden = false;
  clearGesture();
  focusView('town');
  wake();
}
async function playRecording(id, { vault = 1, index } = {}) {
  const movie = await business.saves.replay(id);
  if (!Number.isSafeInteger(vault) || vault < 1) throw Error('Choose a positive Vault level');
  if (index !== undefined) {
    if (vault > 1) throw Error('Choose an action index or a Vault level');
    movie.step(index);
  } else if (vault > 1) {
    const gate = movie.events.filter((e) => e.action === 'upgrade-vault')[vault - 2];
    if (!gate) throw Error('That Vault level has not been reached yet');
    movie.step(gate.index);
  }
  endFilm();
  cancel(false);
  ui.close();
  library?.close();
  business.visibility(false);
  selectedCell.visible = false;
  document.querySelector('#hud').hidden = true;
  film = playback(movie, endFilm);
  state = film.state;
  focusView('town');
  wake();
}

if (exhibit === 'combos') business.comboLabels = parameters.get('labels') === 'numbers';
const canvas = portraitCanvas();
function graphics() {
  const driver = new WebGLRenderer({
    canvas,
    antialias: false,
    depth: false,
    alpha: true,
    powerPreference: 'high-performance',
  });
  driver.recover = recover;
  return driver;
}
let renderer;
try {
  renderer = graphics();
} catch (error) {
  arrival.classList.add('failed');
  arrival.querySelector('.track').replaceWith('Enable WebGL 2 and reload to play.');
  throw error;
}
root.appendChild(canvas);

const pitch = THREE.MathUtils.degToRad(48.6);
const yaw = THREE.MathUtils.degToRad(45);
const scaleY = Math.sin(pitch) * Math.SQRT1_2;
const safeHalfPlane = OUTER_SIZE / 2 - 0.25;
const cameraDistance = 130;
let orthoSize = 31.35;
const camera = new THREE.OrthographicCamera(-32, 32, 24, -24, 0.1, 260);
const horizontalDistance = cameraDistance * Math.cos(pitch);
camera.position.set(
  horizontalDistance * Math.cos(yaw),
  cameraDistance * Math.sin(pitch),
  horizontalDistance * Math.sin(yaw),
);

const target = new THREE.Vector3();
const cameraTargetOffset = camera.position.clone().sub(target);

let viewVersion = 0;
function syncCameraToTarget() {
  viewVersion++;
  camera.position.copy(target).add(cameraTargetOffset);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}
syncCameraToTarget();

// The regular game loads only the installed village. A design preview URL
// can play another mix with the same company and plot coordinates.
const mix = parameters.get('mix');
const alternate = mix ? (await import('./atelier/sets.js')).buildingsFor(mix) : null;
const buildings = alternate ? { ...designs, press: alternate.press, vault: alternate.vault } : designs;
let scene, scenery, world, highlight, town, hoverCell, selectedCell;
const staff = new Map();
function subject(view) {
  if (view === 'coach') return town.coach?.root.visible ? town.coach : undefined;
  if (!view?.startsWith('crew/')) return isWalker(view) ? town.residents[view] : undefined;
  const id = view.slice(5);
  if (state.sites[id]?.manager) return town.models[id]?.employee;
}
function focusPoint(person) {
  return person?.focus ? person.focus() : person?.root;
}
function eyeInset(actor) {
  // The factory employee stands on an elevated landing.
  return 0.346 * actor.scale.x + (actor.home || actor.position.y > 0.3 ? (actor.position.y * Math.SQRT1_2) / Math.tan(pitch) : 0);
}
function assemble(first) {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x122117);
  scenery = buildScenery(scene, renderer);
  world = new THREE.Group();
  world.name = '44x44-world-grid';
  renderer.warm(scene);
  town = buildTown(scenery.light, buildings, renderer, null, scenery.road);
  // The UI already owns the finished portrait atlas on restoration.
  const portraits = first ? town.portraits(renderer) : null;
  renderer.seal(scene, scenery.water, town.scene);
  highlight = placementLayer(world);
  hoverCell = marker(0xe8fa98, 0.38, 0.14);
  selectedCell = marker(0x9ff16b, 0.39, 0.135);
  // Queue hover, selection and placement programs before the first pointer draw.
  renderer.warm(world);
  // The original three strollers are present before the first layout.
  for (const id of localTrips) {
    const resident = town.residents[id];
    if (!resident) continue;
    const name = resident.root.name.toLowerCase();
    const prior = staff.get(name);
    if (prior) {
      resident.delay = prior.delay;
      resident.hello = prior.hello;
    }
    staff.set(name, resident);
  }
  return portraits;
}
const sheet = assemble(true);
const clock = new THREE.Clock();

function marker(color, opacity, y) {
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(0.94, 0.94),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).convertLinearToSRGB(),
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = y;
  surface.visible = false;
  world.add(surface);
  return surface;
}
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const groundHit = new THREE.Vector3();
const panWorldPerPixelX = new THREE.Vector3();
const panWorldPerPixelY = new THREE.Vector3();
const panVelocity = new THREE.Vector3();
const PAN_FRICTION = 10.5;
// Integrate the exponential decay so subdividing a frame cannot add travel.
// Normalize to keep the existing distance at 60 Hz.
const PAN_TRAVEL = 1 / (60 * (1 - Math.exp(-PAN_FRICTION / 60)));
const PAN_MAX_SPEED = 72;
const PAN_RELEASE_SCALE = 0.78;
const pointers = new Map();
let gesture = null,
  pinch = null,
  preview = null,
  panEnabled = true,
  flight = null;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function stop() {
  flight = null;
  panVelocity.set(0, 0, 0);
  hoverCell.visible = false;
}
function updatePointer(event) {
  const bounds = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
}

function pickPanPoint(event) {
  updatePointer(event);
  raycaster.setFromCamera(pointer, camera);
  if (!raycaster.ray.intersectPlane(groundPlane, groundHit)) return null;
  return groundHit.clone();
}

// At fixed 45° yaw, a screen-right move has opposite x and z components.
// A screen-down move increases both, with pitch foreshortening undone.
function updatePanWorldScale() {
  const { width, height } = renderer.domElement.getBoundingClientRect();
  const dx = ((camera.right - camera.left) * Math.SQRT1_2) / Math.max(width, 1);
  const dy = orthoSize / (scaleY * Math.max(height, 1));
  panWorldPerPixelX.set(dx, 0, -dx);
  panWorldPerPixelY.set(dy, 0, dy);
}

// The two ground axes have equal half-extents per unit of camera size.
// Add the projections of the screen's horizontal and vertical half-spans.
function groundExtent() {
  return camera.aspect * Math.SQRT1_2 + 0.5 / scaleY;
}

function maxOrthoSizeForAspect() {
  return Math.min(coast ? 48 : 62, safeHalfPlane / groundExtent());
}

function containViewportInsideOuterPlane() {
  const limit = Math.max(0, safeHalfPlane - orthoSize * groundExtent());
  target.x = THREE.MathUtils.clamp(target.x, -limit, limit);
  target.z = THREE.MathUtils.clamp(target.z, -limit, limit);
  syncCameraToTarget();
}

function changeZoom(multiplier, event) {
  stop();
  const tracking = subject(currentView) && orthoSize * multiplier <= 4.7;
  if (!tracking) currentView = null;
  const next = THREE.MathUtils.clamp(orthoSize * multiplier, NEAR_SIZE, maxOrthoSizeForAspect());
  if (next === orthoSize) return;
  const anchor = !tracking && event && pickPanPoint(event);
  orthoSize = next;
  updateProjection();
  if (anchor) target.add(anchor.sub(pickPanPoint(event)));
  containViewportInsideOuterPlane();
}

function updateProjection() {
  viewVersion++;
  const aspect = camera.aspect;
  camera.top = orthoSize;
  camera.bottom = -orthoSize;
  camera.left = -orthoSize * aspect;
  camera.right = orthoSize * aspect;
  camera.updateProjectionMatrix();
}

const views = {
  map: [1.44, 2.84, 31.35],
  falls: [4.64, -48.77, 15.65],
  ridge: [3.315, -45.115, 20.614],
  trail: [-31.5, -2, 7.5],
  stop: [-27.9, -4.7, 7.35],
  beach: [-9.2, 27.9, 6.8],
  forest: coast ? [29, 5, 5.75] : [-34, 13, 5.75],
  grove: [35, 3, 11.8],
  thicket: [38.61, -8.89, 3.5],
  spring: [-8.42, -59.1, 3.5],
  verge: [-23.7, 6.3, 3.5],
  curtain: [7.36, -48.3, 3.5],
  plunge: [13.4, -37.5, 3.5],
  leaves: [29, 5, 3.5],
  cove: [-9.2, 27.9, 3.5],
  path: [-27.55, -1.5, 3.5],
  bank: [3.9, -49.6, 3.5],
  upper: [-2.07, -52.66, 3.5],
  bend: [10.37, -43.76, 3.5],
  coast: [-4.15, 29.16, 3.5],
  trailhead: [-32.33, -2.75, 3.5],
  treeline: [26.63, 4.75, 3.5],
};

const gladeViews = new Set(['map', 'ridge', 'field', 'flowers', 'gold', 'edge', 'firs', 'hill', 'bloom']);
const currentHash = () => location.hash.slice(1);
const namedSites = { stand: 'press', newspaper: 'news', supermarket: 'market', hall: 'vault' };
let currentView = currentHash() || 'town';

// Frame only placed buildings, reserving space for the opening sign and
// the coin indicators above roofs. Include the actual height of the tower.
function townView() {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  const include = ([x, z], kind) => {
    const u = (x - z) * Math.SQRT1_2,
      v = (x + z) * scaleY;
    const size = catalog[kind].size;
    const half = size * 0.67;
    const rise = roofHeight(town.templates[kind].root) * Math.cos(pitch);
    left = Math.min(left, u - half);
    right = Math.max(right, u + half);
    top = Math.min(top, v - rise - (kind === 'vault' ? 0 : 0.95));
    bottom = Math.max(bottom, v + size * scaleY);
  };
  for (const site of Object.values(state.sites)) include(site.plot, site.kind);
  if (exhibit === 'rush') include(scenery.road.bays[state.rush?.bay ?? 0].stop, 'press');
  const lot = starterLot(state);
  if (lot) include(lot, 'press');
  const dx = (left + right) * 0.5 * Math.SQRT1_2;
  const dz = ((bottom + top) * 0.5) / (2 * scaleY);
  let size = Math.max(7.25, ((right - left + 1.7) * 0.5) / camera.aspect, (bottom - top) * 0.69);
  if (film) {
    const height = Math.max(innerHeight * 0.42, innerHeight - 263);
    size = Math.max(size, (bottom - top + 2) * innerHeight / (2 * height));
    const lift = (size * 72) / (2 * scaleY * innerHeight);
    return [dx + dz + lift, dz - dx + lift, size];
  }
  return [dx + dz, dz - dx, size];
}
function frame(x, z, size) {
  stop();
  target.set(x, 0, z);
  orthoSize = THREE.MathUtils.clamp(size, NEAR_SIZE, maxOrthoSizeForAspect());
  updateProjection();
  containViewportInsideOuterPlane();
}
function refreshResidents() {
  if (!film) business.tick();
  town.update(clock.getElapsedTime(), state, preview?.inspect ? null : preview, true);
}
function focusView(name) {
  currentView = name;
  const key = Object.hasOwn(namedSites, name) ? namedSites[name] : name;
  const site = state.sites[key] || Object.values(state.sites).find((s) => s.kind === key);
  // A visit can follow a hire or a storage event before the next frame.
  if (name.startsWith('crew/') || ((isWalker(name) || name === 'coach') && lastFrameTime == null)) refreshResidents();
  const person = subject(name);
  const actor = focusPoint(person);
  if (actor?.visible) {
    if (!reducedMotion.matches) person.greet?.(clock.elapsedTime);
    const inset = eyeInset(actor);
    const span = name === 'coach' ? Math.max(2.96, 2.75 / camera.aspect) : Math.max(1.719, 0.851 / camera.aspect);
    frame(actor.position.x - inset, actor.position.z - inset, span);
  } else if (site?.plot) {
    const spec = catalog[site.kind];
    const height = roofHeight(town.templates[site.kind].root) * Math.cos(pitch);
    const inset = (height + 0.75 - spec.size * scaleY) / (4 * scaleY);
    frame(
      site.plot[0] - inset,
      site.plot[1] - inset,
      Math.max(3.5, (height + 0.95 + spec.size * scaleY) * 0.67, (spec.size * 0.72 + 0.35) / camera.aspect),
    );
  } else if (!coast && gladeViews.has(name)) {
    frame(...shot(name, camera.aspect, 'glade'));
  } else if (Object.hasOwn(views, name)) {
    const [x, z, size] = views[name];
    frame(x, z, size === 3.5 ? size : size * Math.max(1, (name === 'map' ? 1.456 : 1) / camera.aspect));
  } else {
    currentView = 'town';
    frame(...townView());
  }
}

// The destination comes from the same bounded camera solve as a direct visit.
// Interpolating magnification in log space keeps long zooms from lurching.
function visit(name) {
  const from = target.clone(),
    span = orthoSize;
  focusView(name);
  if (reducedMotion.matches) return;
  const distance = from.distanceTo(target);
  if (distance < 0.01 && Math.abs(span - orthoSize) < 0.01) return;
  flight = {
    from,
    span,
    to: target.clone(),
    size: orthoSize,
    at: performance.now(),
    duration: 325 + Math.min(210, distance * 9),
  };
  travel(flight.at);
}
function travel(now) {
  if (!flight) return;
  const { from, span, to, size, at, duration } = flight;
  const u = Math.min(1, (now - at) / duration);
  const ease = u * u * (3 - 2 * u);
  target.lerpVectors(from, to, ease);
  orthoSize = u === 1 ? size : span * Math.pow(size / span, ease);
  syncCameraToTarget();
  updateProjection();
  if (u === 1) flight = null;
}

const projected = new THREE.Vector3();
function screen([x, z], height) {
  projected.set(x, height, z).project(camera);
  return [(1 + projected.x) * 0.5 * root.clientWidth, (1 - projected.y) * 0.5 * root.clientHeight];
}
function bubblePosition(id, ghost) {
  if (id === 'lot') {
    const { x, z } = town.lot.position;
    return screen([x, z], 2.96);
  }
  const {
    kind,
    plot: [x, z],
  } = ghost ?? state.sites[id];
  const root = town.templates[kind].root;
  const { offset, top } = roofAnchor(root);
  return screen([x + offset, z - offset], ghost ? roofHeight(root) + PREVIEW_LIFT : top);
}
function onscreen(plot) {
  const [x, y] = screen(plot, 1.2);
  const margin = Math.min(innerWidth * 0.3, innerHeight * 0.22, (1.35 * innerHeight) / orthoSize);
  return x > margin && x < innerWidth - margin && y > margin && y < innerHeight - margin - 138;
}

function pointTo(x, z) {
  const next = snap(preview.kind, x, z);
  if (next.every((v, i) => v === preview.plot[i])) return;
  preview.home = false;
  preview.plot = next;
  showPreview();
}
function showPreview() {
  const moving = preview && !preview.inspect;
  const error = moving ? obstruction(state, preview.id, preview.plot) : '';
  if (moving) preview.combo = error ? null : comboPreview(state, preview.id, preview.plot, business);
  highlight(preview, error);
  ui.placement(preview, error, preview?.direct);
  canvas.style.cursor = moving ? 'move' : panEnabled ? 'grab' : 'default';
}
// Fit the true plot boundary, partner roofs and pins in the part of the
// screen left by the inspector. Short landscape screens dock it to the side.
function frameRange() {
  const { id, kind, plot, combo, group } = preview;
  preview.camera ??= { view: currentView, point: [target.x, target.z, orthoSize] };
  currentView = null;
  const reach = COMBO_RANGE + catalog[kind].size * Math.SQRT1_2;
  let left = -reach, right = reach, top = -reach * Math.sin(pitch), bottom = -top;
  function include(site) {
    const x = site.plot[0] - plot[0], z = site.plot[1] - plot[1];
    const u = (x - z) * Math.SQRT1_2, v = (x + z) * scaleY;
    const size = catalog[site.kind].size;
    left = Math.min(left, u - size * 0.7);
    right = Math.max(right, u + size * 0.7);
    top = Math.min(top, v - roofHeight(town.templates[site.kind].root) * Math.cos(pitch));
    bottom = Math.max(bottom, v + size * scaleY);
  }
  include(group ? state.sites[id] : preview);
  for (const other of (group || combo).partners) include(state.sites[other]);
  if (!group) {
    for (const provider of combo.providers) include(state.sites[provider.id]);
    for (const other of combo.candidates) include(state.sites[other]);
    for (const other of [...combo.lost, ...combo.gained]) if (other !== id) include(state.sites[other]);
  }

  const panel = ui.rangeBounds();
  const side = panel.left > innerWidth / 2;
  const width = side ? panel.left : innerWidth;
  const height = side ? innerHeight : panel.top;
  // Leave a little more room above the tallest roof for its marker.
  const unit = Math.max(
    (right - left) / Math.max(width - 32, 1),
    (bottom - top) / Math.max(height - 64, 1),
    (reach * 2.3) / innerHeight,
  );
  const dx = (right + left + (innerWidth - width) * unit) * 0.5 * Math.SQRT1_2;
  const dz = (bottom + top + (innerHeight - height - 32) * unit) / (4 * scaleY);
  frame(plot[0] + dx + dz, plot[1] - dx + dz, (unit * innerHeight) / 2);
}
function inspect(id, index) {
  const combo = combos(state).get(id);
  if (!combo || (preview && !preview.inspect)) return;
  const group = combo.groups[index] || combo.groups.find((g) => g.active) || combo.groups[0];
  if (!group) return;
  // A row can extend beyond the end stand. Show the middle stand's
  // reach when it is the one that connects the other two.
  const { kind, plot } = state.sites[group.anchor || id];
  hoverCell.visible = selectedCell.visible = false;
  preview = { inspect: true, id, kind, plot, combo, group, camera: preview?.camera };
  showPreview();
  frameRange();
}
function start(id, direct = false, suggested = null) {
  document.getElementById('hud').hidden = false;
  stop();
  selectedCell.visible = false;
  const site = state.sites[id],
    kind = site?.kind ?? id;
  const clamp = (v) => THREE.MathUtils.clamp(v, -LIMIT + 3, LIMIT - 3);
  const home = !site && (currentView === 'town' || currentView === 'map' || !!suggested);
  const location =
    site?.plot ||
    suggested ||
    (home ? townLot(state, kind) : freePlot(state, kind, [clamp(target.x), clamp(target.z)]));
  if (!location) return ui.notify('No free plot for this building');
  preview = { id, kind, plot: [...location], direct, home };
  showPreview();
  // Preserve the drag anchor and only zoom out to show range on request.
  const reach = 4.35;
  if (
    !direct &&
    (!onscreen(location) || orthoSize > 16 || orthoSize < 5.1 || orthoSize * camera.aspect < reach)
  ) {
    preview.camera = { view: currentView, point: [target.x, target.z, orthoSize] };
    currentView = null;
    frame(location[0] + 0.5, location[1] + 0.5, Math.max(6.5, reach / camera.aspect));
  }
}
// Forget the drag anchor as well as its ghost. A storage event, Escape, or a
// lost window can invalidate the plot before its last pointer event arrives.
function clearGesture() {
  gesture = pinch = null;
  for (const id of pointers.keys()) {
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  pointers.clear();
  canvas.style.cursor = panEnabled ? 'grab' : 'default';
}
function cancel(restoreView = true) {
  clearGesture();
  if (!preview) return;
  if (restoreView && preview.camera) {
    const { view, point } = preview.camera;
    if (view) focusView(view);
    else frame(...point);
  }
  preview = null;
  showPreview();
}
function land(id) {
  town.land(id, clock.elapsedTime);
}
function confirm() {
  if (!preview || preview.inspect) return;
  const { id, plot, direct, home, combo } = preview;
  const error = obstruction(state, id, plot);
  if (error) {
    if (direct) cancel();
    return ui.notify(error);
  }
  const from = state.sites[id]?.plot;
  if (!from && placementQuote(state, id, business.boost, combo).price > state.coins)
    return ui.notify('Choose a cheaper plot or earn more money');
  cancel(false);
  if (from && from.every((n, i) => n === plot[i])) return;
  const result = business.purchase(from ? 'place' : 'build', id, plot);
  if (result === null) return ui.otherWindow();
  if (!result) return ui.notify('Check the price and plot');
  currentView = null;
  const placed = from ? id : result;
  const site = state.sites[placed];
  land(placed);
  if (from) {
    ui.moveNotice(combo, () => {
      if (!business.purchase('place', id, from)) return ui.notify('The original plot is unavailable');
      land(id);
    });
  } else {
    if (home) visit('town');
    if (businesses(state).length === 1 && site.kind === 'press')
      ui.notify('When the coin appears, tap the stand to collect.', null, 5500);
    else if (combo && (combo.luck || combo.construction || combo.changes.length)) ui.moveNotice(combo, null, placed);
    else if (Object.keys(site.perks).length) ui.discovery(placed);
    else ui.notify(comboNotice(combo) || `${site.name} is open!`);
  }
  ui.checkSave();
}
const ui = villageUI(business, sheet, {
  start,
  inspect,
  range() {
    if (!preview?.combo || preview.inspect || preview.direct) return;
    preview.showRange = !preview.showRange;
    showPreview();
    if (preview.showRange) frameRange();
  },
  cancel,
  confirm,
  stop,
  land,
  deposit: () => screen(state.sites.vault.plot, 1.3),
  removed(id) {
    if (
      currentView === id ||
      currentView === 'crew/' + id ||
      currentView === 'town' ||
      !businesses(state).length
    )
      visit('town');
  },
  updated(reason) {
    if (film) endFilm();
    clearGesture();
    if (reason === 'switched') {
      focusView('town');
      wake();
      return;
    }
    if (currentView?.startsWith('crew/')) focusView(currentView);
    else if (currentView === 'town' || (currentView?.includes('-') && !state.sites[currentView]))
      focusView('town');
  },
  view: visit,
  town: () => visit('town'),
  map: () => visit('map'),
  in: () => changeZoom(1 / 1.21),
  out: () => changeZoom(1.21),
  pan() {
    panEnabled = !panEnabled;
    stop();
    ui.panState(panEnabled);
    canvas.style.cursor = panEnabled ? 'grab' : 'default';
  },
});
canvas.style.cursor = 'grab';

function overPlot(point) {
  if (town.lot.visible && Math.hypot(point.x - town.lot.position.x, point.z - town.lot.position.z) < 1.25)
    return 'lot';
  if (
    preview &&
    Math.max(Math.abs(point.x - preview.plot[0]), Math.abs(point.z - preview.plot[1])) <
      catalog[preview.kind].size / 2
  )
    return preview.id;
  for (const id in state.sites) {
    if (preview?.id === id) continue;
    const { plot, kind } = state.sites[id];
    if (plot && Math.max(Math.abs(point.x - plot[0]), Math.abs(point.z - plot[1])) < catalog[kind].size / 2)
      return id;
  }
}
function pointCell(point, marker) {
  const inside = Math.max(Math.abs(point.x), Math.abs(point.z)) < LIMIT;
  marker.visible = inside && !overPlot(point);
  if (!marker.visible) return;
  marker.position.x = Math.floor(point.x) + 0.5;
  marker.position.z = Math.floor(point.z) + 0.5;
}

function pinchData() {
  const [a, b] = pointers.values();
  return {
    distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    clientX: (a.clientX + b.clientX) / 2,
    clientY: (a.clientY + b.clientY) / 2,
  };
}
// The canvas handles the tap on pointerup. Suppress the follow-on touch
// click, which can otherwise hit a newly opened Move or Demolish button.
canvas.addEventListener('touchend', (event) => event.preventDefault(), { passive: false });
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || ui.busy() || library?.open) return;
  if (subject(currentView)) currentView = null;
  stop();
  pointers.set(event.pointerId, event);
  canvas.setPointerCapture(event.pointerId);
  if (pointers.size > 1) {
    // Switching from a direct drag to a pinch keeps both touch points live.
    if (preview?.direct) {
      preview = null;
      showPreview();
    }
    gesture = null;
    pinch = pinchData();
    return;
  }
  const hit = pickPanPoint(event);
  // The marker is transparent to pan and zoom. Tapping its tip must
  // never collect or open a different roof visible underneath.
  const marker = !film && !preview && ui.overCoin(event.clientX, event.clientY);
  const resident = !film && !marker && !preview && orthoSize < 20 && town.personAt(raycaster);
  const found = film || marker || resident ? undefined : town.hit(raycaster) || overPlot(hit);
  const id = preview ? (!preview.inspect && found === preview.id ? found : null) : found === 'lot' ? null : found;
  const { clientX: x, clientY: y } = event;
  updatePanWorldScale();
  gesture = {
    pointer: event.pointerId,
    resident,
    marker,
    id,
    sign: found === 'lot',
    plot: preview?.plot || state.sites[id]?.plot,
    x,
    y,
    hit,
    lastX: x,
    lastY: y,
    when: event.timeStamp,
    moved: false,
  };
  canvas.style.cursor = id ? 'move' : panEnabled ? 'grabbing' : 'default';
  if (panEnabled && !id && !preview) draw.prime();
});

function dragBuilding(event) {
  const point = pickPanPoint(event);
  pointTo(gesture.plot[0] + point.x - gesture.hit.x, gesture.plot[1] + point.z - gesture.hit.z);
}

function panBy(dx, dy) {
  target.addScaledVector(panWorldPerPixelX, -dx);
  target.addScaledVector(panWorldPerPixelY, -dy);
  containViewportInsideOuterPlane();
}
canvas.addEventListener('pointermove', (event) => {
  if (pointers.has(event.pointerId)) pointers.set(event.pointerId, event);
  const { clientX: x, clientY: y } = event;
  if (pointers.size > 1) {
    const pair = pinchData();
    const before = pickPanPoint(pinch);
    changeZoom(pinch.distance / pair.distance, pair);
    if (panEnabled) {
      target.add(before.sub(pickPanPoint(pair)));
      containViewportInsideOuterPlane();
    }
    pinch = pair;
    return;
  }
  if (!gesture) {
    if (!film && !preview && event.pointerType !== 'touch' && !pointers.size) {
      const pt = pickPanPoint(event);
      pointCell(pt, hoverCell);
      if (ui.overCoin(x, y)) {
        hoverCell.visible = false;
        canvas.style.cursor = panEnabled ? 'grab' : 'default';
        return;
      }
      const walking = orthoSize < 20 && town.personAt(raycaster);
      if (walking) hoverCell.visible = false;
      canvas.style.cursor = walking || overPlot(pt) ? 'pointer' : panEnabled ? 'grab' : 'default';
    }
    return;
  }
  if (gesture.pointer !== event.pointerId) return;
  if (!gesture.moved && Math.hypot(x - gesture.x, y - gesture.y) < (event.pointerType === 'touch' ? 9 : 5))
    return;
  gesture.moved = true;
  currentView = null;
  if (gesture.id) {
    if (!preview) start(gesture.id, true);
    dragBuilding(event);
  } else if (panEnabled) {
    const prevX = target.x,
      prevZ = target.z;
    panBy(x - gesture.lastX, y - gesture.lastY);
    const now = event.timeStamp;
    const dt = Math.max((now - gesture.when) * 0.001, 0.008);
    panVelocity.set((target.x - prevX) / dt, 0, (target.z - prevZ) / dt).clampLength(0, PAN_MAX_SPEED);
    gesture.lastX = x;
    gesture.lastY = y;
    gesture.when = now;
  }
});

function release(event) {
  if (!pointers.delete(event.pointerId)) return;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  if (pointers.size < 2) pinch = null;
  canvas.style.cursor = preview && !preview.inspect ? 'move' : panEnabled ? 'grab' : 'default';
  if (!gesture || event.pointerId !== gesture.pointer) return;
  const { moved, id, when } = gesture;
  if (event.type !== 'pointerup') {
    if (preview?.direct) cancel();
    stop();
  } else if (moved) {
    if (id && preview) {
      dragBuilding(event);
      if (preview.direct) confirm();
    } else panVelocity.multiplyScalar(event.timeStamp - when > 90 ? 0 : PAN_RELEASE_SCALE);
  } else if (preview?.inspect) {
    cancel();
  } else if (preview) {
    if (!id) {
      const point = pickPanPoint(event);
      pointTo(point.x, point.z);
    }
  } else if (gesture.resident) {
    selectedCell.visible = false;
    visit(gesture.resident);
  } else if (gesture.sign) {
    start('press', false, starterLot(state));
  } else if (id) ui.tapBuilding(id, event);
  else if (!film && !gesture.marker) pointCell(pickPanPoint(event), selectedCell);
  gesture = null;
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  canvas.addEventListener(type, release);
canvas.addEventListener('pointerleave', () => (hoverCell.visible = false));
function scrollCamera(e) {
  e.preventDefault();
  if (!gesture) changeZoom(Math.exp(e.deltaY * 0.001), e);
}
canvas.addEventListener('wheel', scrollCamera, { passive: false });

function edgePan(dt) {
  if (!gesture?.id || !gesture.moved || !preview || !panEnabled) return;
  const e = pointers.get(gesture.pointer);
  if (!e) return;
  const push = (n, length) =>
    THREE.MathUtils.clamp((32 - n) / 32, 0, 1) - THREE.MathUtils.clamp((32 - length + n) / 32, 0, 1);
  const x = push(e.clientX, innerWidth),
    y = push(e.clientY, innerHeight);
  if (!x && !y) return;
  panBy(x * dt * 416, y * dt * 416);
  dragBuilding(e);
}

window.addEventListener('keydown', (e) => {
  if (film) {
    if (e.key === 'Escape') endFilm();
    return;
  }
  if (library?.open || ui.busy() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') {
    cancel();
    stop();
    selectedCell.visible = false;
    if (subject(currentView)) visit('town');
    return;
  }
  if (gesture || preview?.inspect) return;
  if (preview) {
    const direction = { ArrowUp: [-1, -1], ArrowDown: [1, 1], ArrowLeft: [-1, 1], ArrowRight: [1, -1] }[
      e.key
    ];
    if (direction) {
      e.preventDefault();
      pointTo(preview.plot[0] + direction[0], preview.plot[1] + direction[1]);
      if (preview.showRange && preview.combo) frameRange();
      else if (!onscreen(preview.plot)) {
        preview.camera ??= { view: currentView, point: [target.x, target.z, orthoSize] };
        currentView = null;
        frame(...preview.plot, orthoSize);
      }
    } else if (e.key === 'Enter' && !e.repeat && document.activeElement?.tagName !== 'BUTTON') confirm();
    return;
  }
  const name = ['map', coast ? 'falls' : 'ridge', 'trail', coast ? 'beach' : 'field', 'forest', 'town'][Number(e.key) - 1];
  if (!e.repeat && e.key.toLowerCase() === 'i') document.querySelector('#hud').toggleAttribute('hidden');
  if (name) focusView(name);
  if (e.key.toLowerCase() === 'h') visit('town');
  if (e.key === '-' || e.key === '=') changeZoom(e.key === '-' ? 1.21 : 1 / 1.21);
});
window.addEventListener('hashchange', () => {
  cancel();
  ui.close();
  focusView(currentHash());
});
window.addEventListener('blur', () => {
  if (preview?.direct) cancel();
  else clearGesture();
  stop();
});

function fitBuffer(width, height) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
}
function resize() {
  panVelocity.set(0, 0, 0);
  const width = root.clientWidth;
  const height = root.clientHeight;
  if (!width || !height) return;
  fitBuffer(width, height);
  camera.aspect = width / height;

  if (preview?.inspect || (preview?.showRange && preview.combo && !gesture)) return frameRange();
  if (currentView) return focusView(currentView);
  orthoSize = Math.min(orthoSize, maxOrthoSizeForAspect());
  updateProjection();
  containViewportInsideOuterPlane();
}
let lastFrameTime = performance.now(),
  frameSpan = 1 / 60;
window.addEventListener('resize', resize);
town.update(0, state, null);
resize();

let draw = sceneRenderer(renderer, scene, camera, scenery, world, town);
let interrupted = false;
// Keep the company, HUD, camera and pending placement alive, including
// in a session with no browser storage. Only GPU-backed objects change.
function recover() {
  renderer = graphics();
  renderer.canvasCleared = true;
  assemble(false);
  if (preview) showPreview();
  fitBuffer(root.clientWidth, root.clientHeight);
  draw = sceneRenderer(renderer, scene, camera, scenery, world, town);
  if (interrupted) {
    interrupted = false;
    requestAnimationFrame(animate);
  } else wake();
}

function applyPanMomentum(deltaSeconds, waking) {
  if (gesture || panVelocity.lengthSq() < 0.0001) return;

  const previousTargetX = target.x;
  const previousTargetZ = target.z;
  const damping = Math.exp(-PAN_FRICTION * deltaSeconds);
  const step = waking ? deltaSeconds : (1 - damping) * PAN_TRAVEL;
  const desiredShiftX = panVelocity.x * step;
  const desiredShiftZ = panVelocity.z * step;
  target.x += desiredShiftX;
  target.z += desiredShiftZ;
  containViewportInsideOuterPlane();

  const actualShiftX = target.x - previousTargetX;
  const actualShiftZ = target.z - previousTargetZ;
  // A smaller-than-requested movement means that axis reached the boundary.
  if (Math.abs(actualShiftX - desiredShiftX) > 0.01) panVelocity.x = 0;
  if (Math.abs(actualShiftZ - desiredShiftZ) > 0.01) panVelocity.z = 0;

  panVelocity.multiplyScalar(damping);
}

// Dry scenery can remain in the compositor until input or a payout.
// Every moving view and active interaction still runs every frame.
let dormant;
function wake(event) {
  // Finish visible recovery before the browser suspends animation frames.
  if (event?.type === 'visibilitychange' && document.hidden) {
    if (lastFrameTime == null) refreshResidents();
    draw.park();
  }
  if (dormant == null) return;
  clearTimeout(dormant);
  dormant = null;
  requestAnimationFrame(animate);
}
for (const event of 'pointerdown pointermove pointerup pointercancel wheel click keydown resize hashchange storage pageshow visibilitychange'.split(
  ' ',
))
  window.addEventListener(event, wake, { capture: true, passive: true });

let monitor;
function animate() {
  // A queued frame can precede the webglcontextlost event. Skip drawing
  // as soon as the context reports the loss, even on the first frame.
  const lost = renderer.lost || renderer.getContext?.().isContextLost();
  if (lost && !ui.inRush()) {
    interrupted = true;
    return;
  }
  // A final frame can arrive after visibilitychange. Keep the suspended
  // resident clock separate from a visible, sleeping camera.
  if (document.hidden) return requestAnimationFrame(animate);
  const waking = lastFrameTime == null;
  const now = performance.now();
  monitor?.begin(renderer);
  const deltaSeconds = waking ? frameSpan : Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;
  const t = clock.getElapsedTime();
  if (film) {
    film.update(now);
    state = film.state;
    if (film.shown !== film.index) {
      film.shown = film.index;
      if (!gesture && currentView === 'town') focusView('town');
    }
  } else business.tick();
  // The modal owns the frame. Keep the last village image behind the
  // glass, repainting only when a resize cleared it. Earnings, the Rush
  // deadline and controls still run, even while WebGL is recovering.
  if (ui.inRush() && (lost || !renderer.canvasCleared)) {
    ui.sync(t, bubblePosition, orthoSize, true, viewVersion, currentView);
    monitor?.end(now);
    return requestAnimationFrame(animate);
  }
  travel(now);
  edgePan(deltaSeconds);
  applyPanMomentum(deltaSeconds, waking);
  scenery.update(t, orthoSize);
  town.update(t, state, preview?.inspect ? null : preview, true);
  ui.fillPortraits(town.fillPortraits);
  // A smaller village may retire the route we were following. Keep
  // the camera for brief visits inside the hall, but release a removed
  // route so regular building controls and full tills are visible again.
  if (!preview && ((isWalker(currentView) && !town.residents[currentView]?.onRoute) ||
      (currentView === 'coach' && !subject('coach')))) visit('town');
  const worker = focusPoint(subject(currentView));
  if (worker?.visible && !gesture && !preview && !ui.busy() && !reducedMotion.matches) {
    const inset = eyeInset(worker);
    const aim = flight ? flight.to : target;
    const ease = 1 - Math.exp(-9.8 * deltaSeconds);
    aim.x += (worker.position.x - inset - aim.x) * ease;
    aim.z += (worker.position.z - inset - aim.z) * ease;
    if (!flight) syncCameraToTarget();
  }
  const quiet = draw(
    !preview && worker,
    panEnabled && gesture?.moved && !gesture.id && !preview && now - gesture.when < 45,
    !!pinch,
  );
  if (film) film.locate(bubblePosition, screen);
  else ui.sync(t, bubblePosition, orthoSize, !!preview || !!worker, viewVersion, currentView);
  monitor?.end(now);
  if (
    quiet &&
    !film &&
    !preview &&
    !gesture &&
    !flight &&
    panVelocity.lengthSq() < 0.0001 &&
    ui.quiet() &&
    town.sleep()
  ) {
    let next = Math.min(15000, visitWait(state));
    for (const id of businesses(state)) {
      const site = state.sites[id];
      if (!tillFull(site)) next = Math.min(next, Math.ceil(timeToSale(state, id)));
    }
    // A flick can begin and end before the first frame back. Integrate
    // inertia for one frame, never for the entire sleeping interval.
    if (deltaSeconds > 0 && deltaSeconds < 0.05) frameSpan = deltaSeconds;
    lastFrameTime = null;
    draw.park();
    dormant = setTimeout(wake, next);
    return;
  }
  requestAnimationFrame(animate);
}
animate();
await ui.ready;
if (exhibit === 'perks' && !currentHash()) ui.open(state.rush.shop);
// Direct play links only spend a visit in a temporary Rush preview.
if (exhibit === 'rush' && parameters.has('play')) await ui.play(state.rush.shop);
arrival.classList.add('ready');
arrival.addEventListener('transitionend', () => arrival.remove(), { once: true });
const readyAt = performance.now();
let pendingMonitor;
window.lemonDebug = {
  start() {
    if (monitor || pendingMonitor) return pendingMonitor;
    const request = import('./game/debug.js')
      .then(({ diagnostics }) => {
        if (pendingMonitor === request) monitor = diagnostics(canvas, readyAt);
      })
      .finally(() => {
        if (pendingMonitor === request) pendingMonitor = undefined;
      });
    pendingMonitor = request;
    return request;
  },
  stop() {
    pendingMonitor = undefined;
    const summary = monitor?.stop();
    monitor = undefined;
    return summary;
  },
  snapshot: () => monitor?.snapshot() ?? 'Monitor off or starting. Use await lemonDebug.start().',
};
if (business.saves) {
  commands = developerSaves(business, openVillages, playRecording);
  window.lemonDebug.saves = commands;
  for (const event of ['pointerdown', 'keydown', 'wheel'])
    window.addEventListener(event, () => { if (!film) business.input(); }, { capture: true, passive: true });
  function visibility(visible) {
    business.visibility(visible && !film);
    if (visible) business.refresh().catch(() => ui.checkSave());
  }
  document.addEventListener('visibilitychange', () => visibility(!document.hidden));
  window.addEventListener('pagehide', () => visibility(false));
  window.addEventListener('pageshow', () => visibility(!document.hidden));
  if (commands.legacy().length) console.info('Incompatible old save retained. Manage it with lemonDebug.saves.open().');
}
if (parameters.has('debug')) window.lemonDebug.start();
