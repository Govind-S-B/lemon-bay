import { WebGLRenderer } from '../src/rendering/engine.js';
import { sceneRenderer } from '../src/scenery/render.js';
import { T, canvasFor, mockGL, ok, sceneryFixture } from './scene.mjs';

export * from './scene.mjs';
export { WebGLRenderer, sceneRenderer };

export function mapView(renderer, camera, {
  scene = new T.Scene(), meadow = sceneryFixture(), markers = new T.Group(), town,
} = {}) {
  return sceneRenderer(renderer, scene, camera, meadow, markers, town);
}

export const uniform = (name, type = 'SAMPLER_2D') => ({ name, type, size: 1 });
export const pixel = red => new T.DataTexture(new Uint8Array(red == null ? 4 : [red, 0, 0, 255]), 1, 1);

export function rendererFor(gl, size, options) {
  return new WebGLRenderer({ canvas: canvasFor(gl, size), ...options });
}

// Use one limit for all GL parameter queries.
export function mockRenderer(limit, { size, fallback, ...methods } = {}) {
  return rendererFor(mockGL({ getParameter: () => limit, ...methods }, fallback), size);
}

export function unculled(parent, material, geometry = new T.PlaneGeometry()) {
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

// Inspect a pass before submitting it to the real renderer.
export function watchPass(renderer, check) {
  const render = renderer.render;
  renderer.render = (scene, camera, ...args) => {
    check(scene, camera, scene.children[0]?.material?.uniforms, renderer.getRenderTarget());
    return render(scene, camera, ...args);
  };
}

export const bandCounts = [2, 3, 4, 5, 6, 7, 8];
export const bandStride = (width, sheets) => 2 * Math.ceil(width / (2 * sheets));

// Keep separate or pooled live sets, always rejecting a second deletion.
export function trackedHandles(sets, onDelete) {
  const methods = {};
  for (const [kind, live] of Object.entries(sets)) {
    methods['create' + kind] = () => {
      const handle = {};
      live.add(handle);
      return handle;
    };
    methods['delete' + kind] = (handle) => {
      ok(live.delete(handle));
      onDelete?.(handle);
    };
  }
  return methods;
}

export function depthTarget(width, height, samples, sheets) {
  const target = new T.WebGLRenderTarget(width, height, {
    samples, depthTexture: new T.DepthTexture(width, height),
  });
  if (sheets) target.texture.sheets = target.depthTexture.sheets = sheets;
  return target;
}
