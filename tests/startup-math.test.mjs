import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const { hash, mix, noise, random, smooth } = await import('../scenery/core.js');
const { cascade } = await import('../scenery/ravine.js');
const { landscape } = await import('../scenery/ground.js');
const { settings } = await import('../scenery/settings.js');
hooks.deregister();

test('neighboring lattice samples and seeded colors retain unsigned arithmetic across wraparound', () => {
  function direct(x, z) {
    let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const seed = 4294967295;
  const draw = random(seed);
  let state = seed;
  for (let k = 0; k < 4000; k++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    assert.equal(draw(), state / 4294967296);
    const x = state + 0.371,
      z = -state - 0.509,
      i = Math.floor(x),
      j = Math.floor(z),
      u = smooth(0, 1, x - i),
      v = smooth(0, 1, z - j);
    assert.equal(hash(i, j), direct(i, j));
    const a = mix(direct(i, j), direct(i + 1, j), u);
    const b = mix(direct(i, j + 1), direct(i + 1, j + 1), u);
    assert.equal(noise(x, z), mix(a, b, v));
  }
});

test('the plateau and its transition reproduce all four unclipped terrace profiles', () => {
  for (const rotation of [0, 45, 113, 249]) {
    const falls = { ...settings.falls, rotation, height: 1.27 };
    const river = cascade(falls);
    const { hills } = landscape({ ...settings, falls }, river);
    const steps = river.steps.slice().reverse();
    const slope = [2.12, 2.31, 2.07, 3.62];
    for (let along = -37.5; along < 41; along += 1.31) {
      for (let depth = -64.9; depth < -25.9; depth += 0.41) {
        const [x, z] = river.world(along, depth);
        const [u, v] = river.local(x, z);
        const edge = Math.max(-z, Math.abs(x));
        const apron =
          smooth(25.76, 35.43, edge) * smooth(-38, -15.8, u) * smooth(41, 16.5, u) * smooth(-65, -36, v);
        const turn =
          (noise(x * 0.24 + 1.9, z * 0.24 + 13) - 0.5) * 0.93 + (noise(x * 0.51, z * 0.51) - 0.5) * 0.37;
        const spread = 1 + 0.648 * smooth(14, 32, Math.abs(u));
        let y = 0;
        for (let i = 0; i < steps.length; i++) {
          const radius = slope[i] * spread;
          const d = hills.ledge(i, u) - v + turn;
          y += (steps[i].drop + (i === 3 ? 1.264 : 0)) * smooth(-radius, radius, d);
        }
        y += 0.92 * (noise(x * 0.13, z * 0.119) - 0.49) * smooth(6, 0, v);
        assert.equal(hills.relief(x, z), Math.max(0, y * (falls.height * apron)));
      }
    }
  }
});
