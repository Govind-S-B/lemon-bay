import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { glow } = await import('../game/objects/effects.js');
const { groundContact } = await import('../game/actors/feet.js');
hooks.deregister();

test('villages share their own sprite and contact planes across concurrent builds and restoration', () => {
  function village() {
    const scene = new T.Scene(),
      residents = new T.Group();
    scene.add(residents);
    const lights = [],
      shadows = [];
    for (let i = 0; i < 7; i++) {
      const workshop = new T.Group(),
        roof = new T.Group(),
        actor = new T.Group();
      scene.add(workshop);
      workshop.add(roof);
      glow(roof, 0, 0, 0, 1);
      lights.push(roof.children[0]);
      residents.add(actor);
      groundContact(actor, { weight: 1 }, [{}, {}]);
      shadows.push(actor.children[0]);
    }
    for (const list of [lights, shadows]) {
      assert.equal(new Set(list.map((m) => m.geometry)).size, 1);
    }
    return { scene, list: [...lights, ...shadows] };
  }
  function draw({ scene, list }) {
    let uploads = 0,
      draws = 0;
    const gl = mockGL({
      getParameter: (k) => (k === 'MAX_SAMPLES' ? 4 : 4096),
      getProgramParameter: (_, k) => (k === 'ACTIVE_ATTRIBUTES' ? 1 : k === 'LINK_STATUS'),
      getActiveAttrib: () => ({ name: 'position' }),
      getAttribLocation: () => 0,
      bufferData(_, data) {
        assert.ok(data.byteLength);
        uploads++;
      },
      drawElementsInstanced() {
        draws++;
      },
    }, () => ({}));
    const renderer = new WebGLRenderer({ canvas: canvasFor(gl) });
    renderer.seal(scene);
    renderer.render(scene, new T.Camera(), list);
    assert.equal(uploads, 4, 'one position and index upload for each shared plane');
    assert.equal(draws, 14);
    for (const mesh of list) {
      assert.equal(mesh.geometry.attributes.position.array, null);
      assert.equal(mesh.geometry.index.array, null);
    }
  }
  const a = village(),
    b = village();
  draw(a);
  draw(b);
  draw(village());
});
