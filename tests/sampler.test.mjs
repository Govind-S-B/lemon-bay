import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
hooks.deregister();

test('each paint sampler reads its own unit in every link order, across meshes and frames', () => {
  for (const order of [
    ['paletteMap', 'grain'],
    ['grain', 'paletteMap'],
  ]) {
    let active;
    const bound = [],
      read = {},
      assignments = new Map(),
      draws = [];
    const gl = mockGL({
      TEXTURE0: 0,
      getParameter: () => 4,
      getProgramParameter: (_, key) =>
        key === 'ACTIVE_ATTRIBUTES' || key === 'ACTIVE_UNIFORMS' ? 2 : key === 'LINK_STATUS',
      getActiveUniform: (_, i) => ({ name: order[i], type: 'SAMPLER_2D', size: 1 }),
      getActiveAttrib: (_, i) => ({ name: i ? 'pigment' : 'position', type: 'FLOAT' }),
      getAttribLocation: (_, name) => +(name === 'pigment'),
      getUniformLocation: (_, name) => name,
      uniform1i(name, unit) {
        assignments.set(name, unit);
      },
      activeTexture(unit) {
        active = unit;
      },
      bindTexture(_, handle) {
        bound[active] = handle;
      },
      texSubImage2D(...args) {
        bound[active].red = args.at(-1)[0];
      },
      drawArraysInstanced() {
        // Successful link initializes every sampler to texture unit zero.
        for (const name of order) read[name] = bound[assignments.get(name) ?? 0].red;
        draws.push([read.grain, read.paletteMap]);
      },
    }, () => ({}));
    const renderer = new WebGLRenderer({ canvas: canvasFor(gl) });
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera();
    const grain = new T.DataTexture(new Uint8Array([13, 0, 0, 255]), 1, 1);
    const mat = new T.ShaderMaterial({
      uniforms: { grain: { value: grain } },
      vertexShader:
        'in float pigment; out vec4 c; void main(){c=swatch(int(pigment));gl_Position=vec4(position,1.);}',
      fragmentShader:
        'uniform sampler2D grain; in vec4 c; void main(){gl_FragColor=c*texture(grain,vec2(0.));}',
    });
    for (const red of [53, 97]) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
      g.setAttribute('pigment', new T.BufferAttribute(new Uint8Array(12).fill(red), 4));
      const o = new T.Mesh(g, mat);
      o.frustumCulled = false;
      scene.add(o);
    }
    for (let i = 0; i < 2; i++) renderer.render(scene, camera);
    assert.deepEqual(
      draws,
      [
        [13, 53],
        [13, 97],
        [13, 53],
        [13, 97],
      ],
      order.join(', '),
    );
  }
});
