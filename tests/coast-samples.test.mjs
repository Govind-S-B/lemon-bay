import { test, assert, mapThree, mockGL } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { settings } = await import('../scenery/settings.js');
const { landscape } = await import('../scenery/ground.js');
const { buildScenery } = await import('../scenery/index.js');
hooks.deregister();

test('shore colour, bank defaults and both light grids keep the authored sampling positions', () => {
  let target,
    viewport,
    projections = 0;
  const gl = mockGL({
    getProgramParameter: (_, k) => k === 'LINK_STATUS',
    viewport(...v) {
      viewport = v;
    },
  });
  const renderer = {
    clear() {},
    getContext: () => gl,
    setRenderTarget(t) {
      target = t;
    },
    render(scene, camera) {
      assert.equal(target.width, 1536);
      assert.ok(target.height < 1536 && target.height > 1152);
      assert.equal(target.height % 8, 0);
      assert.deepEqual(viewport, [0, target.height - 1536, 1536, 1536]);
      assert.equal(camera.bottom, -84);
      assert.equal(camera.top, 84);
      assert.equal(scene.overrideMaterial.uniforms.sun.value.y, projections ? settings.light.z : 0);
      projections++;
    },
  };
  const scene = new T.Scene(),
    world = buildScenery(scene, renderer);
  assert.equal(projections, 2);
  const land = landscape(settings);
  const track = 1.5 * settings.trail.width + 1;
  const north = Math.min(-24 - track / 0.65, settings.trail.z - 1.15 - track);
  let coast = 0,
    bank = 0,
    carpets = 0;
  const stems = new Set(),
    indices = new Set();
  scene.traverse((m) => {
    if (!m.isMesh) return;
    const { attributes: a, index } = m.geometry;
    if (m.name.includes('branching trunks') && index) {
      stems.add(m.geometry);
      indices.add(index);
    }
    if (m.name.includes('turf shoulders')) {
      if (a.uv) {
        assert.equal(a.uv.itemSize, 1);
        bank++;
      } else {
        assert.equal(m.material.defaultAttributeValues.uv[0], 1024);
        carpets++;
      }
    }
    if (!a.elevation || m.position.z <= 25) return;
    const { position: p, color: c, elevation: y } = a;
    assert.ok(c.itemSize <= 2 && c.normalized);
    const step = m.scale.x;
    for (let i = 0; i < p.count; i++) {
      const x = m.position.x + p.array[2 * i] * step;
      const z = m.position.z + p.array[2 * i + 1] * step;
      const dist = Math.max(0, Math.min(255, Math.round((z - land.coast(x) + 4) * 63.75)));
      const path =
        x < -25 + 1.25 * track && z >= north && z <= 26.25
          ? Math.max(0, 255 - Math.round((land.path(x, z) * 255) / track))
          : 0;
      assert.equal(c.array[c.itemSize * i], dist);
      assert.equal(c.itemSize === 2 ? c.array[2 * i + 1] : 0, path);
      if (m.position.z > 34) {
        const h = m.position.y + (y.array[i] - 32768) * step;
        const edge = z + 4.1 * (h + 3) + 3 * Math.max(0, settings.light.z);
        const guard = world.light.sunMap.value.image.height - ((edge + 84) * 1536) / 168;
        assert.ok(guard >= 8);
      }
      coast++;
    }
  });
  assert.ok(coast > 100000 && bank && carpets);
  assert.ok(indices.size > 0 && indices.size < stems.size);
});
