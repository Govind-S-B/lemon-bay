import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { Shape } = await import('../scenery/core.js');
const { carve, masonry } = await import('../scenery/stone.js');
const { cascade } = await import('../scenery/ravine.js');
const { settings } = await import('../scenery/settings.js');
hooks.deregister();

test('terrain staging preserves vertex data and index width across growth', () => {
  function grid(capacity, count, last) {
    const s = new Shape(capacity);
    for (let i = 0; i < count; i++) {
      s.point(i % 256, Math.sin(i / 7), Math.floor(i / 256), [i / count, 1, 0.2], i / 7, 0.44);
      if (i > 256 && i % 256 && i <= last) s.quad(i - 257, i - 256, i, i - 1);
    }
    return s.geometry();
  }
  for (const last of [65534, 65535]) {
    const plain = grid(undefined, 65536, last),
      staged = grid(1, 65536, last);
    for (const key of Object.keys(plain.attributes)) {
      assert.deepEqual(staged.attributes[key].array, plain.attributes[key].array);
    }
    assert.deepEqual(staged.index.array, plain.index.array);
    assert.equal(staged.index.array.constructor, last === 65535 ? Uint32Array : Uint16Array);
  }
});

test('cliff heights match the unpruned plane intersection for all stone families', () => {
  const pal = { paint: () => new T.ShaderMaterial() };
  const rock = masonry(new T.Group(), pal, cascade(settings.falls));
  const coords = [-1.26, -1.25, -1.24, 1.24, 1.25, 1.26];
  for (let i = -15; i <= 15; i++) coords.push(i * 0.1);
  for (const [size, small, ledge] of [
    [14, false, false],
    [10, true, false],
    [10, false, true],
  ]) {
    for (let i = 0; i < size; i++) {
      const block = i >= 10,
        y = ledge ? 2 : 0,
        rx = small ? 0.25 : 1;
      const { planes } = carve(1781 + i * 3157, block, small, ledge, true);
      const face = rock.put(() => i, 0, y, 0, rx, 1, 1, 0, [1, 1, 1], block, true);
      for (const u of coords)
        for (const v of coords) {
          let lo = -Infinity,
            hi = Infinity;
          for (const { n, d } of planes) {
            const distance = d - n.x * u - n.z * v;
            if (n.y > 0) hi = Math.min(hi, distance / n.y);
            else if (n.y < 0) lo = Math.max(lo, distance / n.y);
            else if (distance < 0) lo = Infinity;
          }
          assert.equal(face.top(rx * u, v), lo > hi ? null : y + hi);
        }
    }
  }
});
