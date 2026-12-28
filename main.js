import * as THREE from 'three';
import { sceneRenderer } from './scenery/render.js';
import { buildScenery } from './scenery/index.js';

const GRID_SIZE = 44;
const CELL_SIZE = 1;
const WORLD_SIZE = GRID_SIZE * CELL_SIZE;
const OUTER_SIZE = 160 * CELL_SIZE;

const HALF_WORLD = WORLD_SIZE / 2;

const root = document.querySelector('#scene-root');
const panTool = document.querySelector('#pan-tool');
const zoomOut = document.querySelector('#zoom-out');
const zoomIn = document.querySelector('#zoom-in');
const zoomLevel = document.querySelector('#zoom-level');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x122117);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(root.clientWidth, root.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

root.appendChild(renderer.domElement);

const pitch = THREE.MathUtils.degToRad(48.6);
const yaw = THREE.MathUtils.degToRad(45);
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

function syncCameraToTarget() {
  camera.position.copy(target).add(cameraTargetOffset);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}
syncCameraToTarget();

const scenery = buildScenery(scene, renderer);
const world = new THREE.Group();
world.name = '44x44-world-grid';
scene.add(world);

// Invisible interaction plane, aligned to the grid.
const interactionPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
);
interactionPlane.rotation.x = -Math.PI / 2;
interactionPlane.position.y = 0;
world.add(interactionPlane);

const hoverMaterial = new THREE.MeshBasicMaterial({
  color: 0xe8fa98,
  transparent: true,
  opacity: 0.48,
  depthWrite: false,
});
const hoverCell = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94), hoverMaterial);
hoverCell.rotation.x = -Math.PI / 2;
hoverCell.position.y = 0.14;
hoverCell.visible = false;
world.add(hoverCell);

const selectedMaterial = new THREE.MeshBasicMaterial({
  color: 0x9ff16b,
  transparent: true,
  opacity: 0.32,
  depthWrite: false,
});
const selectedCell = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94), selectedMaterial);
selectedCell.rotation.x = -Math.PI / 2;
selectedCell.position.y = 0.135;
selectedCell.visible = false;
world.add(selectedCell);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const groundHit = new THREE.Vector3();
let lastCell = null;
let startX = 0,
  startY = 0;
let lastPanClientX = 0;
let lastPanClientY = 0;
const panWorldPerPixelX = new THREE.Vector3();
const panWorldPerPixelY = new THREE.Vector3();
const panVelocity = new THREE.Vector3();
const PAN_FRICTION = 10.5;
const PAN_MAX_SPEED = 72;
const PAN_RELEASE_SCALE = 0.78;
let isPanning = false;
let didPan = false;
let lastPanTime = 0;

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

function groundPointAtNdc(ndcX, ndcY) {
  raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
  const point = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(groundPlane, point)) return null;
  return point;
}

function updatePanWorldScale() {
  const bounds = renderer.domElement.getBoundingClientRect();
  const center = groundPointAtNdc(0, 0);
  const right = groundPointAtNdc(2 / Math.max(bounds.width, 1), 0);
  const down = groundPointAtNdc(0, -2 / Math.max(bounds.height, 1));
  if (!center || !right || !down) return false;
  panWorldPerPixelX.copy(right).sub(center);
  panWorldPerPixelY.copy(down).sub(center);
  return true;
}

function pickCell(event) {
  updatePointer(event);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObject(interactionPlane, false)[0];
  if (!hit) return null;
  const col = Math.floor(hit.point.x + HALF_WORLD);
  const row = Math.floor(hit.point.z + HALF_WORLD);
  if (col < 0 || col >= GRID_SIZE || row < 0 || row >= GRID_SIZE) return null;
  return {
    col,
    row,
    x: col - HALF_WORLD + 0.5,
    z: row - HALF_WORLD + 0.5,
    index: row * GRID_SIZE + col,
  };
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (!panEnabled || event.button !== 0) return;
  const panPoint = pickPanPoint(event);
  if (!panPoint) return;
  currentView = null;
  isPanning = true;
  startX = event.clientX;
  startY = event.clientY;
  didPan = false;
  panVelocity.set(0, 0, 0);
  lastPanClientX = event.clientX;
  lastPanClientY = event.clientY;
  lastPanTime = performance.now();
  if (!updatePanWorldScale()) {
    isPanning = false;
    return;
  }
  renderer.domElement.setPointerCapture(event.pointerId);
  renderer.domElement.style.cursor = 'grabbing';
});

function endPan(event) {
  if (!isPanning) return;
  isPanning = false;
  // Keep the release glide short enough for precise building placement.
  panVelocity.multiplyScalar(PAN_RELEASE_SCALE);
  if (renderer.domElement.hasPointerCapture(event.pointerId))
    renderer.domElement.releasePointerCapture(event.pointerId);
  renderer.domElement.style.cursor = panEnabled ? 'grab' : 'default';
}

renderer.domElement.addEventListener('pointerup', endPan);
renderer.domElement.addEventListener('pointercancel', endPan);

renderer.domElement.addEventListener('pointermove', (event) => {
  if (!isPanning) return;
  const deltaPixelsX = event.clientX - lastPanClientX;
  const deltaPixelsY = event.clientY - lastPanClientY;
  if (Math.abs(deltaPixelsX) + Math.abs(deltaPixelsY) < 0.01) return;
  if (Math.hypot(event.clientX - startX, event.clientY - startY) > 3) didPan = true;

  const now = performance.now();
  const deltaSeconds = Math.max((now - lastPanTime) / 1000, 0.008);
  const previousTargetX = target.x;
  const previousTargetZ = target.z;

  // Dragging moves the world with the pointer, so the camera target travels
  // by the opposite screen-to-ground delta.
  target.x -= panWorldPerPixelX.x * deltaPixelsX + panWorldPerPixelY.x * deltaPixelsY;
  target.z -= panWorldPerPixelX.z * deltaPixelsX + panWorldPerPixelY.z * deltaPixelsY;
  syncCameraToTarget();
  containViewportInsideOuterPlane();
  const actualShiftX = target.x - previousTargetX;
  const actualShiftZ = target.z - previousTargetZ;
  const measuredVelocityX = actualShiftX / deltaSeconds;
  const measuredVelocityZ = actualShiftZ / deltaSeconds;
  const measuredSpeed = Math.hypot(measuredVelocityX, measuredVelocityZ);
  const velocityScale = measuredSpeed > PAN_MAX_SPEED ? PAN_MAX_SPEED / measuredSpeed : 1;
  panVelocity.set(measuredVelocityX * velocityScale, 0, measuredVelocityZ * velocityScale);
  lastPanClientX = event.clientX;
  lastPanClientY = event.clientY;
  lastPanTime = now;
});

renderer.domElement.addEventListener('pointermove', (event) => {
  const cell = isPanning ? null : pickCell(event);
  if (!cell) {
    hoverCell.visible = false;
    lastCell = null;
    return;
  }
  hoverCell.visible = true;
  hoverCell.position.x = cell.x;
  hoverCell.position.z = cell.z;
  lastCell = cell;
});

renderer.domElement.addEventListener('pointerleave', () => {
  hoverCell.visible = false;
  lastCell = null;
});

renderer.domElement.addEventListener('click', (event) => {
  if (didPan) {
    didPan = false;
    return;
  }
  lastCell = pickCell(event);
  if (!lastCell) return;
  selectedCell.visible = true;
  selectedCell.position.x = lastCell.x;
  selectedCell.position.z = lastCell.z;
});

function viewportGroundBounds() {
  const corners = [];
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      raycaster.setFromCamera({ x, y }, camera);
      if (raycaster.ray.intersectPlane(groundPlane, groundHit)) corners.push(groundHit.clone());
    }
  }
  return {
    minX: Math.min(...corners.map((point) => point.x)),
    maxX: Math.max(...corners.map((point) => point.x)),
    minZ: Math.min(...corners.map((point) => point.z)),
    maxZ: Math.max(...corners.map((point) => point.z)),
  };
}

function maxOrthoSizeForAspect() {
  const bounds = viewportGroundBounds();
  const halfWidthPerUnit = (bounds.maxX - bounds.minX) / 2 / orthoSize;
  const halfDepthPerUnit = (bounds.maxZ - bounds.minZ) / 2 / orthoSize;
  const safeHalfPlane = OUTER_SIZE / 2 - 0.25;
  const outerContainmentCap = Math.min(safeHalfPlane / halfWidthPerUnit, safeHalfPlane / halfDepthPerUnit);

  return Math.min(48, outerContainmentCap);
}

function containViewportInsideOuterPlane() {
  const safeHalfPlane = OUTER_SIZE / 2 - 0.25;
  for (let iteration = 0; iteration < 3; iteration += 1) {
    const bounds = viewportGroundBounds();
    let shiftX = 0;
    let shiftZ = 0;
    if (bounds.minX < -safeHalfPlane) shiftX += -safeHalfPlane - bounds.minX;
    if (bounds.maxX > safeHalfPlane) shiftX -= bounds.maxX - safeHalfPlane;
    if (bounds.minZ < -safeHalfPlane) shiftZ += -safeHalfPlane - bounds.minZ;
    if (bounds.maxZ > safeHalfPlane) shiftZ -= bounds.maxZ - safeHalfPlane;
    if (shiftX === 0 && shiftZ === 0) break;
    // Move only the target, then derive the camera from the fixed angle offset.
    target.x += shiftX;
    target.z += shiftZ;
    syncCameraToTarget();
  }
}

function updateZoomIndicator() {
  zoomLevel.textContent = `Zoom ${orthoSize.toFixed(1)}u`;
}

function changeZoom(multiplier, event) {
  const anchor = event && pickPanPoint(event);
  currentView = null;
  hoverCell.visible = false;
  // A direct zoom command takes ownership from any release glide.
  panVelocity.set(0, 0, 0);
  const maxOrthoSize = maxOrthoSizeForAspect();
  orthoSize = THREE.MathUtils.clamp(orthoSize * multiplier, 3.5, maxOrthoSize);
  updateProjection();
  if (anchor) {
    target.add(anchor.sub(pickPanPoint(event)));
    syncCameraToTarget();
  }
  containViewportInsideOuterPlane();
  updateZoomIndicator();
}

function updateProjection() {
  const aspect = root.clientWidth / Math.max(root.clientHeight, 1);
  camera.top = orthoSize;
  camera.bottom = -orthoSize;
  camera.left = -orthoSize * aspect;
  camera.right = orthoSize * aspect;
  camera.updateProjectionMatrix();
}

renderer.domElement.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    changeZoom(Math.exp(event.deltaY * 0.001), event);
  },
  { passive: false },
);

let panEnabled = true;
panTool.addEventListener('click', () => {
  panEnabled = !panEnabled;
  if (!panEnabled) panVelocity.set(0, 0, 0);
  panTool.setAttribute('aria-pressed', String(panEnabled));
  panTool.classList.toggle('active', panEnabled);
  renderer.domElement.style.cursor = panEnabled ? 'grab' : 'default';
});
zoomOut.addEventListener('click', () => changeZoom(1.16));
zoomIn.addEventListener('click', () => changeZoom(1 / 1.16));
renderer.domElement.style.cursor = 'grab';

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
let currentView = views[location.hash.slice(1)] ? location.hash.slice(1) : 'map';
function focusView(name) {
  currentView = name;
  panVelocity.set(0, 0, 0);
  const [x, z, size] = views[name];
  target.set(x, 0, z);
  syncCameraToTarget();
  orthoSize = Math.min(
    maxOrthoSizeForAspect(),
    size === 3.5 ? size : size * Math.max(1, (name === 'map' ? 1.456 : 1) / camera.aspect),
  );
  updateProjection();
  containViewportInsideOuterPlane();
  updateZoomIndicator();
  hoverCell.visible = false;
}
window.addEventListener('keydown', (e) => {
  const name = ['map', 'falls', 'trail', 'beach', 'forest'][Number(e.key) - 1];
  if (name && !e.metaKey && !e.ctrlKey && !e.altKey) focusView(name);
});
window.addEventListener('hashchange', () =>
  focusView(views[location.hash.slice(1)] ? location.hash.slice(1) : 'map'),
);
function resize() {
  panVelocity.set(0, 0, 0);
  const width = root.clientWidth;
  const height = root.clientHeight;
  renderer.setSize(width, height);
  camera.aspect = width / height;

  // Update the projection first so the 160x160 containment test uses the
  // current viewport aspect ratio. This matters when switching to a wide
  // desktop layout, where the horizontal footprint changes immediately.
  updateProjection();
  if (currentView) return focusView(currentView);
  const maxOrthoSize = maxOrthoSizeForAspect();
  if (orthoSize > maxOrthoSize) {
    orthoSize = maxOrthoSize;
    updateProjection();
  }
  containViewportInsideOuterPlane();
  updateZoomIndicator();
}
window.addEventListener('resize', resize);
resize();

const draw = sceneRenderer(renderer, scene, camera, scenery, world);
const clock = new THREE.Clock();
let lastFrameTime = performance.now();
function applyPanMomentum(deltaSeconds) {
  if (isPanning || panVelocity.lengthSq() < 0.0001) return;

  const previousTargetX = target.x;
  const previousTargetZ = target.z;
  const desiredShiftX = panVelocity.x * deltaSeconds;
  const desiredShiftZ = panVelocity.z * deltaSeconds;
  target.x += desiredShiftX;
  target.z += desiredShiftZ;
  syncCameraToTarget();
  containViewportInsideOuterPlane();

  const actualShiftX = target.x - previousTargetX;
  const actualShiftZ = target.z - previousTargetZ;
  // A smaller-than-requested movement means that axis reached the boundary.
  if (Math.abs(actualShiftX - desiredShiftX) > 0.01) panVelocity.x = 0;
  if (Math.abs(actualShiftZ - desiredShiftZ) > 0.01) panVelocity.z = 0;

  const damping = Math.exp(-PAN_FRICTION * deltaSeconds);
  panVelocity.multiplyScalar(damping);
  syncCameraToTarget();
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const deltaSeconds = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;
  const t = clock.getElapsedTime();
  scenery.update(t, orthoSize);
  applyPanMomentum(deltaSeconds);
  draw();
}
animate();
