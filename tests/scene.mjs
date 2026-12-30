// Scene and camera tests can use these fixtures without loading the renderer.
import * as T from '../vendor/three.module.js';
import { chamfer } from '../src/rendering/geometry.js';
import { Shape } from '../src/rendering/meshes.js';
import { mockGL } from './fixtures.mjs';

export * from './fixtures.mjs';
export { T };

export function shader(values = {}, options) {
  const uniforms = {};
  for (const [name, value] of Object.entries(values)) uniforms[name] = { value };
  return new T.ShaderMaterial({
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'void main(){frag=vec4(1.);}',
    uniforms, ...options,
  });
}

export function finite(values) {
  for (let i = 0; i < values.length; i++) if (!Number.isFinite(values[i])) return false;
  return true;
}

export const skinOf = root => root.getObjectByProperty('isSkinnedMesh', true);

export function viewRay(point, distance = 100, near, far) {
  const direction = new T.Vector3(-0.4676, -0.7501, -0.4676).normalize();
  return new T.Raycaster(point.clone().addScaledVector(direction, -distance), direction, near, far);
}

export function sampleCaps(max, getInternalformatParameter) {
  return { getParameter: key => key === 'MAX_SAMPLES' ? max : 8192, getInternalformatParameter };
}

export const msaa = sampleCaps(4, () => [4, 2]);

// Keep the binding and crop state together. Each test observes only the draws
// or transfers relevant to its own cache invariant.
export function frameGL(options, fallback) {
  const { checkClip, checkBind, checkLayer, ...methods } = options ?? {};
  const state = { clipped: false };
  const gl = mockGL({
    ...msaa,
    COLOR_BUFFER_BIT: 1,
    DEPTH_BUFFER_BIT: 2,
    enable(k) {
      if (k === gl.SCISSOR_TEST) state.clipped = true;
    },
    disable(k) {
      if (k === gl.SCISSOR_TEST) state.clipped = false;
    },
    viewport(...rect) { state.viewport = rect; },
    scissor(...rect) {
      checkClip?.(state);
      state.clip = rect;
    },
    bindTexture(_, tex) { state.tex = tex; },
    bindRenderbuffer(_, store) { state.store = store; },
    bindFramebuffer(k, id) {
      checkBind?.(id);
      if (k !== gl.DRAW_FRAMEBUFFER) state.read = id;
      if (k !== gl.READ_FRAMEBUFFER) state.draw = id;
    },
    framebufferTextureLayer(k, a, id, level, layer) {
      checkLayer?.(id, layer);
      state.draw[a] = id;
      state.draw.layer = layer;
    },
    ...methods,
  }, fallback);
  return { gl, state };
}

// A minimal renderer for lighting tests that inspect draws directly.
export function passRenderer(methods, target) {
  return {
    getRenderTarget: () => target,
    setRenderTarget(t) { target = t; },
    releaseDepth() {},
    render() {},
    ...methods,
  };
}

const sunUniform = () => ({ value: new T.Vector2(-0.18, -0.74) });

export function villageLight(time = { value: 0 }) {
  return { time, sun: sunUniform() };
}

export function staticMaps() {
  const slot = () => ({ value: {} });
  return { skyMap: slot(), shadeMap: slot(), stillSky: slot(), stillShade: slot() };
}

// Exercise the beveled faces that actual workshop boards cast.
export const testBlock = (w = 1, h = 1, d = 1) => chamfer(w, h, d, 0.01);

export function boxTown(size, visible = true) {
  const scene = new T.Scene();
  const box = new T.Mesh(testBlock(size, size, size), shader());
  scene.add(box);
  scene.userData.staticLight = { ...staticMaps(), sun: sunUniform() };
  return {
    scene, box, visible,
    prepare() {
      scene.updateMatrixWorld();
      return this.visible;
    },
  };
}

export function markerFixture() {
  const markers = new T.Group(), mark = new T.Group();
  mark.visible = false;
  markers.add(mark);
  return { markers, mark };
}

export function triangleGeometry(radius) {
  const shape = new Shape();
  shape.point(-radius, 0, 0);
  shape.point(radius, 0, 0);
  shape.point(0, radius * 2, 0);
  shape.tri(0, 1, 2);
  return shape.geometry();
}

// Isolate the cache and pan tests from the cost of generating the meadow.
export function sceneryFixture(moving = false) {
  const motion = { patches: [], cull() {} };
  const sway = () => motion.patches.push([-400, 400, -400, 400, 0, 1, -402, 400]);
  if (moving) sway();
  return { air: new T.Group(), motion, sway, cull() {} };
}

// Match the village's orthographic view across zoom, pan and culling tests.
export const pitch = (48.6 * Math.PI) / 180;
const eye = 130 * Math.cos(pitch) * Math.SQRT1_2;

export function aimCamera(camera, x, z = 0, offset = eye, height = 130 * Math.sin(pitch)) {
  camera.position.set(x + offset, height, z + offset);
  camera.lookAt(x, 0, z);
  camera.updateMatrixWorld();
  return camera;
}

export function ortho(right, top, far = 260, near = 0.1) {
  return new T.OrthographicCamera(-right, right, top, -top, near, far);
}

export function cameraAt(x, z, top = 10, right = 1.6 * top) {
  return aimCamera(ortho(right, top), x, z);
}

export function resizeView(camera, top, width, height = 1) {
  camera.top = top;
  camera.bottom = -top;
  camera.right = (top * width) / height;
  camera.left = -camera.right;
  camera.updateProjectionMatrix();
}

export function bandView(camera, x, z = 10, frustum, matrix) {
  camera.position.set(x, 0, z);
  camera.updateMatrixWorld();
  return viewFrustum(camera, frustum, matrix);
}

export function viewProjection(camera, matrix = new T.Matrix4()) {
  return matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
}

export function viewFrustum(camera, frustum = new T.Frustum(), matrix) {
  return frustum.setFromProjectionMatrix(viewProjection(camera, matrix));
}
