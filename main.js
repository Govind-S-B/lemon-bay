import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

const GRID_SIZE = 44;
const CELL_SIZE = 1;
const WORLD_SIZE = GRID_SIZE * CELL_SIZE;
const PERIMETER_WIDTH = 3 * CELL_SIZE;
const TOTAL_SIZE = WORLD_SIZE + (PERIMETER_WIDTH * 2);
const OUTER_SIZE = 120 * CELL_SIZE;
const OUTER_RADIUS = (OUTER_SIZE * Math.SQRT2) / 2;
const HALF_WORLD = WORLD_SIZE / 2;
const MAX_GAMEPLAY_FRAME = 60 * CELL_SIZE;

const root = document.querySelector('#scene-root');
const panTool = document.querySelector('#pan-tool');
const zoomOut = document.querySelector('#zoom-out');
const zoomIn = document.querySelector('#zoom-in');
const zoomLevel = document.querySelector('#zoom-level');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x122117);
// Fog will be added once scenery surrounds the board.
scene.fog = new THREE.FogExp2(0x6f9654, 0.0022);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(root.clientWidth, root.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
root.appendChild(renderer.domElement);

const pitch = THREE.MathUtils.degToRad(35.26);
const yaw = THREE.MathUtils.degToRad(45);
const cameraDistance = 100;
let orthoSize = 17;
const camera = new THREE.OrthographicCamera(-32, 32, 24, -24, 0.1, 220);
const horizontalDistance = cameraDistance * Math.cos(pitch);
camera.position.set(
  horizontalDistance * Math.cos(yaw),
  cameraDistance * Math.sin(pitch),
  horizontalDistance * Math.sin(yaw)
);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
// Panning is handled below with ground-plane picking so the locked camera
// angle and the outer-plane clamp stay deterministic.
controls.enablePan = false;
controls.screenSpacePanning = false;
controls.enableRotate = false;
controls.enableZoom = false;
controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
controls.target.set(0, 0, 0);
controls.update();
controls.saveState();
controls.enabled = false;
const cameraTargetOffset = camera.position.clone().sub(controls.target);

function syncCameraToTarget() {
  camera.position.copy(controls.target).add(cameraTargetOffset);
  camera.lookAt(controls.target);
  camera.updateMatrixWorld();
}
syncCameraToTarget();

const hemi = new THREE.HemisphereLight(0xc8e6c1, 0x1b2c20, 3.1);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff4d4, 4.3);
sun.position.set(-28, 52, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -72;
sun.shadow.camera.right = 72;
sun.shadow.camera.top = 72;
sun.shadow.camera.bottom = -72;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 140;
scene.add(sun);

const rim = new THREE.DirectionalLight(0x8fc9ff, 0.7);
rim.position.set(34, 18, -40);
scene.add(rim);

const world = new THREE.Group();
world.name = '44x44-world-grid';
scene.add(world);

const sceneryLayer = new THREE.Group();
sceneryLayer.name = 'scenery-layer';
world.add(sceneryLayer);

// Stage 3 uses a small, authored ring to lock tree scale and composition before density.
const treeLoader = new GLTFLoader();
function buildRadialShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(48, 48, 4, 48, 48, 46);
  gradient.addColorStop(0, 'rgba(22, 48, 22, 0.62)');
  gradient.addColorStop(0.45, 'rgba(22, 48, 22, 0.33)');
  gradient.addColorStop(1, 'rgba(22, 48, 22, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 96, 96);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const treeShadowTexture = buildRadialShadowTexture();
const treeShadowMaterial = new THREE.MeshBasicMaterial({
  map: treeShadowTexture,
  color: 0x2c4a22,
  transparent: true,
  opacity: 0.78,
  depthWrite: false
});
function buildGrassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  context.fillStyle = '#7fa955';
  context.fillRect(0, 0, 160, 160);
  for (let y = 0; y < 160; y += 8) {
    for (let x = 0; x < 160; x += 8) {
      const seed = (x * 17 + y * 31) % 23;
      const value = 118 + seed;
      context.fillStyle = `rgba(${value - 18}, ${value + 12}, ${value - 48}, ${0.08 + (seed % 4) * 0.015})`;
      context.fillRect(x, y, 8, 8);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const outerGroundTexture = buildGrassTexture();
const authoredTreePlacements = [
  [-30, 31, 1.08, -0.12], [-20, 32, 0.94, 0.18], [-10, 31, 1.02, -0.08],
  [0, 32, 0.90, 0.22], [10, 31, 1.10, -0.16], [20, 32, 0.96, 0.12], [30, 31, 1.05, -0.20],
  [31, 22, 0.90, 1.48], [32, 12, 1.08, 1.66], [31, 2, 0.94, 1.52], [32, -8, 1.06, 1.72], [31, -18, 0.88, 1.58],
  [30, -31, 1.02, 3.12], [20, -32, 0.92, 2.96], [10, -31, 1.06, 3.20],
  [-31, 22, 0.92, -1.62], [-32, 12, 1.04, -1.46], [-31, 2, 0.88, -1.70]
];
function isBeachCorridor(x, z) {
  const screenHorizontal = (x - z) * Math.SQRT1_2;
  const screenDepth = -(x + z) * Math.SQRT1_2;
  return screenHorizontal < -4 && screenDepth < -4;
}
function addAuthoredTree(source, x, z, scale, rotation, variationIndex = 0) {
  if (isBeachCorridor(x, z)) return;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.0), treeShadowMaterial.clone());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(x, 0.012, z);
  shadow.scale.set(scale, scale, 1);
  shadow.renderOrder = -1;
  sceneryLayer.add(shadow);
  const tree = source.clone(true);
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  tree.rotation.y = rotation;
  tree.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    if (child.material) {
      child.material = child.material.clone();
      child.material.roughness = 0.94;
      const materialName = (child.material.name || '').toLowerCase();
      if (materialName.includes('deep green')) child.material.color.set(0x5b8938);
      else if (materialName.includes('sun green')) child.material.color.set(0xb7d76a);
      else if (materialName.includes('soft green')) child.material.color.set(0x8fbc53);
      else if (materialName.includes('bark')) child.material.color.set(0x704126);
      if (materialName.includes('green')) {
        child.material.color.offsetHSL((variationIndex % 5 - 2) * 0.006, 0.015, (variationIndex % 3 - 1) * 0.012);
      }
    }
  });
  sceneryLayer.add(tree);
}
function addUnderstoryTree(source, x, z, scale, rotation, variationIndex = 0) {
  if (isBeachCorridor(x, z)) return;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), treeShadowMaterial.clone());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(x, 0.01, z);
  shadow.scale.set(scale * 1.25, scale, 1);
  shadow.renderOrder = -1;
  sceneryLayer.add(shadow);
  const bush = source.clone(true);
  bush.position.set(x, -0.86 * scale, z);
  bush.scale.set(scale * 1.12, scale * 0.58, scale * 1.05);
  bush.rotation.y = rotation;
  bush.traverse((child) => {
    if (!child.isMesh) return;
    const materialName = (child.material?.name || '').toLowerCase();
    if (materialName.includes('bark') || materialName.includes('trunk') || materialName.includes('branch') || materialName.includes('twig')) {
      child.visible = false;
      return;
    }
    child.castShadow = true;
    child.receiveShadow = true;
    if (child.material) {
      child.material = child.material.clone();
      child.material.roughness = 0.98;
      if (child.material.color) child.material.color.offsetHSL((variationIndex % 4 - 1.5) * 0.006, 0.012, -0.02);
    }
  });
  sceneryLayer.add(bush);
}
function addSoftGroveShade(x, z, width, depth, opacity = 0.28) {
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), treeShadowMaterial.clone());
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(x, 0.006, z);
  shade.scale.set(width, depth, 1);
  shade.material.opacity = opacity;
  shade.renderOrder = -2;
  sceneryLayer.add(shade);
}
function buildStageThreeRing(source) {
  authoredTreePlacements.forEach(([x, z, scale, rotation], index) => addAuthoredTree(source, x, z, scale, rotation, index));
}
const stageTreeSources = [];
const stageTreePaths = [22, 23, 24, 25, 26].map((version) => `./assets/hero-tree-sculpt-v${version}.glb`);
let stageTreeLoadCount = 0;
function maybeBuildStageThreeRing() {
  if (stageTreeLoadCount !== stageTreePaths.length) return;
  authoredTreePlacements.forEach(([x, z, scale, rotation], index) => {
    addAuthoredTree(stageTreeSources[index % stageTreeSources.length], x, z, scale, rotation, index);
  });
  const grovePattern = [
    [0, 0, 0.92, 0.10], [-2.2, 1.35, 0.72, -0.22], [2.0, 1.10, 0.78, 0.28],
    [-1.55, -1.55, 0.66, 0.44], [1.65, -1.45, 0.70, -0.36], [0.15, 2.25, 0.58, 0.18]
  ];
  const groveAnchors = [[-28, 30], [28, 30], [31, -27], [-31, 25]];
  let groveIndex = authoredTreePlacements.length;
  groveAnchors.forEach(([anchorX, anchorZ], anchorIndex) => {
    grovePattern.forEach(([offsetX, offsetZ, scale, rotation], patternIndex) => {
      const sourceIndex = (groveIndex + patternIndex + anchorIndex * 2) % stageTreeSources.length;
      addAuthoredTree(
        stageTreeSources[sourceIndex],
        anchorX + offsetX,
        anchorZ + offsetZ,
        scale,
        rotation + anchorIndex * 0.42,
        groveIndex
      );
      groveIndex += 1;
    });
  });
  const bandValues = Array.from({ length: 31 }, (_, index) => -42 + index * 2.8);
  const addBand = (side, fixed, values, bandIndex) => {
    values.forEach((value, index) => {
      const lowerLeftReserved = (side === 'left' && value < 0) || (side === 'bottom' && value < 0);
      if (lowerLeftReserved) return;
      const scale = 1.28 + ((bandIndex * 3 + index) % 5) * 0.11;
      const sourceIndex = (bandIndex * 11 + index) % stageTreeSources.length;
      const longitudinalJitter = (((bandIndex * 17 + index * 13) % 9) - 4) * 0.22;
      const lateralJitter = ((index % 3) - 1) * 0.28;
      let x = value + longitudinalJitter;
      let z = fixed + lateralJitter;
      let rotation = 0;
      if (side === 'right') { x = fixed + lateralJitter; z = value + longitudinalJitter; rotation = Math.PI / 2; }
      if (side === 'left') { x = fixed + lateralJitter; z = value + longitudinalJitter; rotation = -Math.PI / 2; }
      if (side === 'bottom') { x = value + longitudinalJitter; z = fixed - lateralJitter; rotation = Math.PI; }
      addAuthoredTree(stageTreeSources[sourceIndex], x, z, scale, rotation + ((index % 3) - 1) * 0.16, groveIndex++);
    });
  };
  [30, 36, 42].forEach((z, index) => addBand('top', z, bandValues, index));
  [30, 36, 42].forEach((x, index) => addBand('right', x, bandValues, index + 3));
  [30, 36, 42].forEach((x, index) => addBand('left', -x, bandValues, index + 6));
  [30, 36, 42].forEach((z, index) => addBand('bottom', -z, bandValues, index + 9));
  let understoryIndex = groveIndex;
  const addUnderstoryBand = (side, fixed, values, bandIndex) => {
    values.forEach((value, index) => {
      if (index % 3 === 1) return;
      const lowerLeftReserved = (side === 'left' && value < 0) || (side === 'bottom' && value < 0);
      if (lowerLeftReserved) return;
      const scale = 0.92 + ((bandIndex + index) % 4) * 0.12;
      const sourceIndex = (bandIndex * 5 + index) % stageTreeSources.length;
      let x = value;
      let z = fixed;
      let rotation = 0;
      if (side === 'right') { x = fixed; z = value; rotation = Math.PI / 2; }
      if (side === 'left') { x = fixed; z = value; rotation = -Math.PI / 2; }
      if (side === 'bottom') { x = value; z = fixed; rotation = Math.PI; }
      addUnderstoryTree(stageTreeSources[sourceIndex], x + ((index % 3) - 1) * 0.55, z + ((index % 2) ? 0.35 : -0.35), scale, rotation, understoryIndex++);
    });
  };
  [30, 36, 42].forEach((z, index) => addUnderstoryBand('top', z + 2.2, bandValues, index));
  [30, 36, 42].forEach((x, index) => addUnderstoryBand('right', x + 2.2, bandValues, index + 3));
  [30, 36, 42].forEach((x, index) => addUnderstoryBand('left', -x - 2.2, bandValues, index + 6));
  [30, 36, 42].forEach((z, index) => addUnderstoryBand('bottom', -z - 2.2, bandValues, index + 9));
  [[-34, 34, 8, 3], [-18, 40, 7, 3], [5, 40, 10, 3], [25, 40, 8, 3], [35, 30, 3, 9], [35, -3, 3, 10], [31, -35, 10, 3], [14, -40, 8, 3], [-35, 20, 3, 8], [-40, 5, 3, 8]].forEach(([x, z, width, depth]) => addSoftGroveShade(x, z, width, depth));
}
stageTreePaths.forEach((path, index) => treeLoader.load(path, (gltf) => {
  stageTreeSources[index] = gltf.scene;
  stageTreeLoadCount += 1;
  maybeBuildStageThreeRing();
}, undefined, (error) => console.error(`Hero tree variant ${index} failed to load`, error)));

// A dark plinth extends below both the playable grid and its three-cell perimeter.
const plinth = new THREE.Mesh(
  new THREE.BoxGeometry(OUTER_SIZE + 2.2, 0.7, OUTER_SIZE + 2.2),
  new THREE.MeshStandardMaterial({ color: 0x203b24, roughness: 1, metalness: 0 })
);
plinth.position.y = -0.42;
plinth.receiveShadow = true;
world.add(plinth);

const outerSurface = new THREE.Mesh(
  new THREE.PlaneGeometry(OUTER_SIZE, OUTER_SIZE),
  new THREE.MeshStandardMaterial({ color: 0x82a957, map: outerGroundTexture, roughness: 1, metalness: 0, side: THREE.DoubleSide })
);
outerSurface.rotation.x = -Math.PI / 2;
outerSurface.position.y = -0.06;
outerSurface.name = '120x120-outer-plane';
world.add(outerSurface);

const tileGeometry = new THREE.BoxGeometry(0.965, 0.08, 0.965);
const tileMaterial = new THREE.MeshBasicMaterial({
  color: 0x8dbc59,
  transparent: true,
  opacity: 0.92,
  vertexColors: false
});
const tiles = new THREE.InstancedMesh(tileGeometry, tileMaterial, GRID_SIZE * GRID_SIZE);
tiles.name = '44x44-instanced-cells';
tiles.receiveShadow = true;
const tileMatrix = new THREE.Matrix4();
const tileColor = new THREE.Color();
let instanceIndex = 0;
for (let row = 0; row < GRID_SIZE; row += 1) {
  for (let col = 0; col < GRID_SIZE; col += 1) {
    const x = col - HALF_WORLD + 0.5;
    const z = row - HALF_WORLD + 0.5;
    tileMatrix.makeTranslation(x, 0, z);
    tiles.setMatrixAt(instanceIndex, tileMatrix);
    const shade = ((row + col) % 2 === 0) ? 0x98c866 : 0x88b958;
    tileColor.setHex(shade);
    tiles.setColorAt(instanceIndex, tileColor);
    instanceIndex += 1;
  }
}
tiles.instanceMatrix.needsUpdate = true;
tiles.instanceColor.needsUpdate = true;
tiles.computeBoundingSphere();
world.add(tiles);

// The 50 × 50 ground plane leaves a three-cell darker green zone around the 44 × 44 grid.
const perimeterSurface = new THREE.Mesh(
  new THREE.PlaneGeometry(TOTAL_SIZE, TOTAL_SIZE),
  new THREE.MeshBasicMaterial({ color: 0x4f7d3d, side: THREE.DoubleSide })
);
perimeterSurface.rotation.x = -Math.PI / 2;
perimeterSurface.position.y = -0.05;
perimeterSurface.name = '50x50-perimeter-surface';
world.add(perimeterSurface);

const boardSurface = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
  new THREE.MeshBasicMaterial({ color: 0x6f9e4a, side: THREE.DoubleSide })
);
boardSurface.rotation.x = -Math.PI / 2;
boardSurface.position.y = -0.04;
boardSurface.name = '44x44-board-surface';
world.add(boardSurface);

// 45 lines in both directions produce exactly 44 by 44 cells.
const grid = new THREE.GridHelper(WORLD_SIZE, GRID_SIZE, 0xbedc85, 0x3e6338);
grid.name = '44x44-grid-lines';
grid.position.y = 0.065;
grid.material.transparent = true;
grid.material.opacity = 0.58;
world.add(grid);

// A soft outer frame keeps the board edge visible when the camera is zoomed out.
const border = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(WORLD_SIZE + 0.12, 0.12, WORLD_SIZE + 0.12)),
  new THREE.LineBasicMaterial({ color: 0xc9e58b, transparent: true, opacity: 0.72 })
);
border.position.y = 0.105;
world.add(border);

const perimeterBorder = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(TOTAL_SIZE + 0.12, 0.12, TOTAL_SIZE + 0.12)),
  new THREE.LineBasicMaterial({ color: 0x799f54, transparent: true, opacity: 0.72 })
);
perimeterBorder.position.y = 0.095;
perimeterBorder.name = '50x50-perimeter-border';
world.add(perimeterBorder);

const outerBorder = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(OUTER_SIZE + 0.12, 0.12, OUTER_SIZE + 0.12)),
  new THREE.LineBasicMaterial({ color: 0xc4ccb9, transparent: true, opacity: 0.8 })
);
outerBorder.position.y = 0.085;
outerBorder.name = '120x120-outer-border';
world.add(outerBorder);

// Invisible interaction plane, aligned to the grid.
const interactionPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
);
interactionPlane.rotation.x = -Math.PI / 2;
interactionPlane.position.y = 0.11;
world.add(interactionPlane);

const hoverMaterial = new THREE.MeshBasicMaterial({
  color: 0xe8fa98,
  transparent: true,
  opacity: 0.48,
  depthWrite: false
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
  depthWrite: false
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
    index: row * GRID_SIZE + col
  };
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (!panEnabled || event.button !== 0) return;
  const panPoint = pickPanPoint(event);
  if (!panPoint) return;
  isPanning = true;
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
  renderer.domElement.releasePointerCapture?.(event.pointerId);
  renderer.domElement.style.cursor = panEnabled ? 'grab' : 'default';
}

renderer.domElement.addEventListener('pointerup', endPan);
renderer.domElement.addEventListener('pointercancel', endPan);

renderer.domElement.addEventListener('pointermove', (event) => {
  if (!isPanning) return;
  const deltaPixelsX = event.clientX - lastPanClientX;
  const deltaPixelsY = event.clientY - lastPanClientY;
  if (Math.abs(deltaPixelsX) + Math.abs(deltaPixelsY) < 0.01) return;
  if (Math.abs(deltaPixelsX) + Math.abs(deltaPixelsY) > 2) didPan = true;

  const now = performance.now();
  const deltaSeconds = Math.max((now - lastPanTime) / 1000, 0.008);
  const previousTargetX = controls.target.x;
  const previousTargetZ = controls.target.z;

  // Dragging moves the world with the pointer, so the camera target travels
  // by the opposite screen-to-ground delta.
  controls.target.x -= (panWorldPerPixelX.x * deltaPixelsX) + (panWorldPerPixelY.x * deltaPixelsY);
  controls.target.z -= (panWorldPerPixelX.z * deltaPixelsX) + (panWorldPerPixelY.z * deltaPixelsY);
  containViewportInsideOuterPlane();
  syncCameraToTarget();
  const actualShiftX = controls.target.x - previousTargetX;
  const actualShiftZ = controls.target.z - previousTargetZ;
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
  const cell = pickCell(event);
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

renderer.domElement.addEventListener('click', () => {
  if (didPan) {
    didPan = false;
    return;
  }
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
    maxZ: Math.max(...corners.map((point) => point.z))
  };
}

function maxOrthoSizeForAspect() {
  const bounds = viewportGroundBounds();
  const halfWidthPerUnit = ((bounds.maxX - bounds.minX) / 2) / orthoSize;
  const halfDepthPerUnit = ((bounds.maxZ - bounds.minZ) / 2) / orthoSize;
  const safeHalfPlane = (OUTER_SIZE / 2) - 0.25;
  const outerContainmentCap = Math.min(
    safeHalfPlane / halfWidthPerUnit,
    safeHalfPlane / halfDepthPerUnit
  );

  // At maximum zoom-out, frame a 60x60 gameplay area. The projection is
  // fixed at a 45-degree yaw, so the square's horizontal and vertical screen
  // half-extents can be calculated directly from the current aspect ratio.
  const aspect = root.clientWidth / Math.max(root.clientHeight, 1);
  const gameplayHalf = MAX_GAMEPLAY_FRAME / 2;
  const projectedHorizontalHalf = gameplayHalf * Math.SQRT2;
  const projectedVerticalHalf = projectedHorizontalHalf * Math.sin(pitch);
  const gameplayFrameCap = Math.max(
    projectedHorizontalHalf / aspect,
    projectedVerticalHalf
  );

  // The 120x120 plane remains the absolute safety boundary, and 32u remains
  // the global camera ceiling for very tall screens.
  return Math.min(32, gameplayFrameCap, outerContainmentCap);
}

function containViewportInsideOuterPlane() {
  const safeHalfPlane = (OUTER_SIZE / 2) - 0.25;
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
    controls.target.x += shiftX;
    controls.target.z += shiftZ;
    syncCameraToTarget();
  }
}

function updateZoomIndicator() {
  zoomLevel.textContent = `Zoom ${orthoSize.toFixed(1)}u`;
}

function changeZoom(multiplier) {
  // A direct zoom command takes ownership from any release glide.
  panVelocity.set(0, 0, 0);
  const maxOrthoSize = maxOrthoSizeForAspect();
  orthoSize = THREE.MathUtils.clamp(orthoSize * multiplier, 7, maxOrthoSize);
  updateProjection();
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

renderer.domElement.addEventListener('wheel', (event) => {
  event.preventDefault();
  changeZoom(Math.exp(event.deltaY * 0.001));
}, { passive: false });

let panEnabled = true;
panTool.addEventListener('click', () => {
  panEnabled = !panEnabled;
  if (!panEnabled) panVelocity.set(0, 0, 0);
  panTool.classList.toggle('active', panEnabled);
  renderer.domElement.style.cursor = panEnabled ? 'grab' : 'default';
});
zoomOut.addEventListener('click', () => changeZoom(1.16));
zoomIn.addEventListener('click', () => changeZoom(1 / 1.16));
renderer.domElement.style.cursor = 'grab';

function resize() {
  panVelocity.set(0, 0, 0);
  const width = root.clientWidth;
  const height = root.clientHeight;
  renderer.setSize(width, height);

  // Update the projection first so the 120x120 containment test uses the
  // current viewport aspect ratio. This matters when switching to a wide
  // desktop layout, where the horizontal footprint changes immediately.
  updateProjection();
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

const clock = new THREE.Clock();
let lastFrameTime = performance.now();
function applyPanMomentum(deltaSeconds) {
  if (isPanning || panVelocity.lengthSq() < 0.0001) return;

  const previousTargetX = controls.target.x;
  const previousTargetZ = controls.target.z;
  const desiredShiftX = panVelocity.x * deltaSeconds;
  const desiredShiftZ = panVelocity.z * deltaSeconds;
  controls.target.x += desiredShiftX;
  controls.target.z += desiredShiftZ;
  containViewportInsideOuterPlane();

  const actualShiftX = controls.target.x - previousTargetX;
  const actualShiftZ = controls.target.z - previousTargetZ;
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
  // A tiny breathing shift gives the board a living, game-world feel without adding assets.
  const pulse = 1 + Math.sin(t * 0.7) * 0.002;
  world.scale.set(pulse, 1, pulse);
  applyPanMomentum(deltaSeconds);
  syncCameraToTarget();
  containViewportInsideOuterPlane();
  renderer.render(scene, camera);
}
animate();
