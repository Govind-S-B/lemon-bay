import { WebGLRenderer } from './engine.js';
import * as THREE from 'three';
import { sceneRenderer } from './scenery/render.js';
import { buildScenery } from './scenery/index.js';

import { portraitCanvas } from './game/portraits.js';
import { buildTown } from './game/town.js';
import { roofHeight } from './game/sight.js';
import { company } from './game/company.js';
import { catalog, ids, obstruction, freePlot, snap, LIMIT } from './game/economy.js';
import { villageUI } from './game/ui.js';
import { placementLayer } from './game/placement.js';

const OUTER_SIZE = 160;
const NEAR_SIZE = 1.28;
const root = document.querySelector('#scene-root');
const arrival = document.querySelector('#arrival');

// Show the lemon while the forest is generated and both sets of shadows bake.
await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const business = company();
const { state } = business;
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
const parameters = new URLSearchParams(location.search);
const mix = parameters.get('mix');
const buildings = mix ? (await import('./atelier/sets.js')).buildingsFor(mix) : undefined;
let scene, scenery, world, highlight, town, hoverCell, selectedCell;
const staff = new Map();
function assemble(first) {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x122117);
  scenery = buildScenery(scene, renderer);
  world = new THREE.Group();
  world.name = '44x44-world-grid';
  renderer.warm(scene);
  town = buildTown(scenery.light, buildings, renderer);
  // The UI already owns the finished portrait atlas on restoration.
  const portraits = first ? town.portraits(renderer) : null;
  renderer.seal(scene, scenery.water, town.scene);
  highlight = placementLayer(world);
  hoverCell = marker(0xe8fa98, 0.38, 0.14);
  selectedCell = marker(0x9ff16b, 0.39, 0.135);
  // Queue hover, selection and placement programs before the first pointer draw.
  renderer.warm(world);
  for (const resident of Object.values(town.residents)) {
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
  const dx = (camera.right - camera.left) * Math.SQRT1_2 / Math.max(width, 1);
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
  return Math.min(48, safeHalfPlane / groundExtent());
}

function containViewportInsideOuterPlane() {
  const limit = Math.max(0, safeHalfPlane - orthoSize * groundExtent());
  target.x = THREE.MathUtils.clamp(target.x, -limit, limit);
  target.z = THREE.MathUtils.clamp(target.z, -limit, limit);
  syncCameraToTarget();
}

function changeZoom(multiplier, event) {
  stop();
  const tracking = staff.has(currentView) && orthoSize * multiplier <= 4.7;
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
  beach: [-9.2, 27.9, 6.8],
  forest: [29, 5, 5.75],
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

const currentHash = () => location.hash.slice(1);
const namedSites = { stand: 'press', mill: 'mine', farm: 'drill', bakery: 'works', hall: 'vault' };
let currentView = currentHash() || 'town';

// Fit the plots in camera coordinates. Include a vacant spot for the first
// bakery so buying it doesn't shift the rest of the village under the HUD.
function townView() {
  const across = [],
    down = [];
  for (const id of ids) {
    const s = state.sites[id],
      p = s.plot || (!s.owned && catalog[id].plot);
    if (!p) continue;
    across.push((p[0] - p[1]) * Math.SQRT1_2);
    down.push((p[0] + p[1]) * scaleY);
  }
  const left = Math.min(...across),
    right = Math.max(...across);
  const top = Math.min(...down),
    bottom = Math.max(...down);
  const dx = (left + right) * 0.5 * Math.SQRT1_2;
  const dz = ((bottom + top) * 0.5 - 1.15) / (2 * scaleY);
  const size = Math.max(
    7.65,
    ((right - left) * 0.5) / camera.aspect + 3.72 / camera.aspect,
    (bottom - top) * 0.5 + 4.4,
  );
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
  business.tick();
  town.update(clock.getElapsedTime(), state, preview, true);
}
function focusView(name) {
  currentView = name;
  const site = state.sites[Object.hasOwn(namedSites, name) ? namedSites[name] : name];
  const actor = staff.get(name)?.root;
  // A hash link can reach a sleeping village before its next frame.
  if (actor && lastFrameTime == null) refreshResidents();
  if (actor?.visible) {
    if (!reducedMotion.matches) staff.get(name).greet();
    const inset = 0.346 * actor.scale.x;
    frame(actor.position.x - inset, actor.position.z - inset, Math.max(1.719, 0.851 / camera.aspect));
  } else if (site?.plot) {
    frame(site.plot[0] - 0.99, site.plot[1] - 0.99, Math.max(3.5, 3.13 / camera.aspect));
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
function bubblePosition(id) {
  const clearance = THREE.MathUtils.clamp((orthoSize - 6) * 0.018, 0, 0.31);
  return screen(state.sites[id].plot, roofHeight(town.models[id].root) + 0.1 + clearance);
}
function onscreen(plot) {
  const [x, y] = screen(plot, 1.2);
  const margin = Math.min(innerWidth * 0.3, innerHeight * 0.22, (1.35 * innerHeight) / orthoSize);
  return x > margin && x < innerWidth - margin && y > margin && y < innerHeight - margin - 52;
}

function pointTo(x, z) {
  const next = snap(preview.id, x, z);
  if (next.every((v, i) => v === preview.plot[i])) return;
  preview.plot = next;
  showPreview();
}
function showPreview() {
  const error = preview ? obstruction(state, preview.id, preview.plot) : '';
  highlight(preview, error);
  ui.placement(preview, error, preview?.direct);
  canvas.style.cursor = preview ? 'move' : panEnabled ? 'grab' : 'default';
}
function start(id, direct = false, suggested = null) {
  document.getElementById('hud').hidden = false;
  stop();
  selectedCell.visible = false;
  const site = state.sites[id],
    def = catalog[id];
  const desired = site.plot || def.plot;
  // If a player has panned to open land, prefer that part of the board.
  let location = desired;
  if (!site.plot) {
    const clamp = (v) => THREE.MathUtils.clamp(v, -LIMIT + 3, LIMIT - 3);
    const center = suggested || (onscreen(desired) ? desired : [clamp(target.x), clamp(target.z)]);
    location = freePlot(state, id, center);
  }
  preview = { id, plot: [...location], direct };
  if (
    !direct &&
    (!onscreen(location) || orthoSize > 16 || orthoSize < 5.1 || orthoSize * camera.aspect < 4)
  ) {
    preview.camera = { view: currentView, point: [target.x, target.z, orthoSize] };
    currentView = null;
    frame(location[0] - 0.5, location[1] - 0.5, Math.max(6.5, 4.35 / camera.aspect));
  }
  showPreview();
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
  if (!preview) return;
  const { id, plot, direct } = preview;
  const error = obstruction(state, id, plot);
  if (error) {
    if (direct) cancel();
    return ui.notify(error);
  }
  const site = state.sites[id],
    from = site.plot;
  cancel(false);
  if (from && from.every((n, i) => n === plot[i])) return;
  const result = business.purchase('place', id, plot);
  if (result === null) return ui.notify('Village updated in another tab');
  if (!result) return ui.notify('Check the price and plot');
  currentView = null;
  land(id);
  if (from) {
    ui.notify(`${site.name} moved`, () => {
      if (!business.purchase('place', id, from)) return ui.notify('The original plot is unavailable');
      land(id);
      ui.notify('Move undone');
    });
  } else ui.notify(`${site.name} is open!`);
}
const ui = villageUI(business, sheet, {
  start,
  cancel,
  confirm,
  stop,
  land,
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
  for (const id of ids) {
    const plot = preview?.id === id ? preview.plot : state.sites[id].plot;
    if (plot && Math.max(Math.abs(point.x - plot[0]), Math.abs(point.z - plot[1])) < catalog[id].size / 2)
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
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || ui.busy()) return;
  if (staff.has(currentView)) currentView = null;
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
  const resident = !preview && orthoSize < 20 && town.personAt(raycaster);
  const found = resident ? undefined : town.hit(raycaster) || overPlot(hit);
  const id = preview ? (found === preview.id ? found : null) : found === 'lot' ? null : found;
  const { clientX: x, clientY: y } = event;
  updatePanWorldScale();
  gesture = {
    pointer: event.pointerId,
    resident,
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
    if (!preview && event.pointerType !== 'touch' && !pointers.size) {
      const pt = pickPanPoint(event);
      pointCell(pt, hoverCell);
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
  canvas.style.cursor = preview ? 'move' : panEnabled ? 'grab' : 'default';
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
  } else if (preview) {
    if (!id) {
      const point = pickPanPoint(event);
      pointTo(point.x, point.z);
    }
  } else if (gesture.resident) {
    selectedCell.visible = false;
    visit(gesture.resident);
  } else if (gesture.sign) {
    if (state.coins >= catalog.works.price) start('works', false, catalog.works.plot);
    else ui.open('shop');
  } else if (id) ui.open(id);
  else pointCell(pickPanPoint(event), selectedCell);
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
document.querySelector('#bubbles').addEventListener('wheel', scrollCamera, { passive: false });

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
  if (ui.busy() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') {
    cancel();
    stop();
    selectedCell.visible = false;
    if (staff.has(currentView)) visit('town');
    return;
  }
  if (gesture) return;
  if (preview) {
    const direction = { ArrowUp: [-1, -1], ArrowDown: [1, 1], ArrowLeft: [-1, 1], ArrowRight: [1, -1] }[
      e.key
    ];
    if (direction) {
      e.preventDefault();
      pointTo(preview.plot[0] + direction[0], preview.plot[1] + direction[1]);
    } else if (e.key === 'Enter' && !e.repeat && document.activeElement?.tagName !== 'BUTTON') confirm();
    return;
  }
  const name = ['map', 'falls', 'trail', 'beach', 'forest', 'town'][Number(e.key) - 1];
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
// Every moving view, active interaction and receipt still runs every frame.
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

function animate() {
  if (renderer.lost) {
    interrupted = true;
    return;
  }
  // A final frame can arrive after visibilitychange. Keep the suspended
  // resident clock separate from a visible, sleeping camera.
  if (document.hidden) return requestAnimationFrame(animate);
  const waking = lastFrameTime == null;
  const now = performance.now();
  const deltaSeconds = waking ? frameSpan : Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;
  const t = clock.getElapsedTime();
  business.tick();
  travel(now);
  edgePan(deltaSeconds);
  applyPanMomentum(deltaSeconds, waking);
  scenery.update(t, orthoSize);
  town.update(t, state, preview, true);
  const worker = staff.get(currentView)?.root;
  if (worker && !gesture && !preview && !ui.busy() && !reducedMotion.matches) {
    if (!worker?.visible) currentView = null;
    else {
      const inset = 0.346 * worker.scale.x;
      const aim = flight ? flight.to : target;
      const ease = 1 - Math.exp(-9.8 * deltaSeconds);
      aim.x += (worker.position.x - inset - aim.x) * ease;
      aim.z += (worker.position.z - inset - aim.z) * ease;
      if (!flight) syncCameraToTarget();
    }
  }
  const quiet = draw(!preview && worker, panEnabled && gesture?.moved && !gesture.id && !preview && now - gesture.when < 45, !!pinch);
  ui.sync(t, bubblePosition, orthoSize, !!preview || !!worker, viewVersion);
  if (
    quiet &&
    !preview &&
    !gesture &&
    !flight &&
    panVelocity.lengthSq() < 0.0001 &&
    ui.quiet() &&
    town.sleep()
  ) {
    let next = 15000;
    for (const id of ids) {
      const site = state.sites[id],
        period = catalog[id].cycle;
      if (site.plot && period) next = Math.min(next, period * 1000 - site.elapsed);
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
arrival.classList.add('ready');
arrival.addEventListener('transitionend', () => arrival.remove(), { once: true });
