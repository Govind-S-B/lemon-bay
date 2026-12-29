import { test, assert, mapThree, mockGL } from './fixtures.mjs';

const hooks = mapThree();
const { canopyModels } = await import('../scenery/canopy.js');
hooks.deregister();

function crowns(density) {
  let marks;
  const gl = mockGL({
    getProgramParameter: (p, key) => key === 'LINK_STATUS',
    bufferData(target, data) {
      marks = data.length / 8;
    },
  }, () => {});
  const renderer = { getContext: () => gl, setRenderTarget() {}, clear() {} };
  const { trees, shrubs } = canopyModels(density, 8367, renderer);
  return { crowns: trees.concat(shrubs), marks };
}

test('each folded leaf keeps one tint, three atlas marks and both draw ranges', () => {
  const { crowns: models, marks } = crowns(1);
  const arrays = new Set();
  let vertices = 0;
  for (const { tips } of models) {
    const { position, color } = tips.attributes;
    const leaves = position.count / 25;
    assert.ok(Number.isInteger(leaves) && leaves > 0);
    assert.ok(color.array instanceof Uint8Array);
    assert.equal(color.itemSize, 1);
    assert.equal(tips.index, models[0].tips.index);
    assert.equal(tips.drawRange.count, 96 * leaves);
    for (const [start, n] of [
      [0, tips.drawRange.count],
      [tips.userData.flat, 30 * leaves],
    ]) {
      const indices = tips.index.array.subarray(start, start + n);
      assert.equal(indices.length, n);
      assert.ok(indices.every((i) => i < position.count));
    }
    for (const attr of Object.values(tips.attributes)) {
      assert.equal(attr.count, position.count);
      assert.equal(attr.array.byteLength, attr.array.buffer.byteLength);
      assert.ok(!arrays.has(attr.array.buffer));
      arrays.add(attr.array.buffer);
    }
    vertices += position.count;
  }
  assert.equal(vertices, 75425);
  assert.equal(marks, (vertices / 25) * 3);
});

test('leaf density zero leaves all shells and omits every raised blade and mark', () => {
  const { crowns: models, marks } = crowns(0);
  assert.ok(models.length > 0 && models.every((m) => m.body && !m.tips));
  assert.equal(marks, 0);
});
