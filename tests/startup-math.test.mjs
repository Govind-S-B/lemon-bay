import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const { hash, mix, noise, random, smooth } = await import('../scenery/core.js');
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
