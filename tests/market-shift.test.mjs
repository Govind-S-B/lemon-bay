import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const { Group, MeshBasicMaterial, Vector3 } = await import('three');
const { market } = await import('../game/objects/market.js');
const { batch } = await import('../game/objects/kit.js');
const { person } = await import('../game/objects/person.js');
const { marketShift } = await import('../game/actors/market.js');
const { performanceFor } = await import('../game/actors/movement.js');
const { employeeScale } = await import('../game/actors/work.js');
hooks.deregister();

test('the grocer slides out a scoop, carries the same three berries, tips them and returns it empty', () => {
  const shop = new Group();
  const material = new MeshBasicMaterial();
  const sell = market(shop);
  batch(shop, material);
  const scoop = shop.getObjectByName('Market scoop');
  const rail = shop.getObjectByName('Cart slide');
  const fruit = [1, 2, 3].map((i) => shop.getObjectByName('Rolling berry ' + i));
  const stock = shop.getObjectByName('Strawberry harvest');
  const packed = shop.getObjectByName('Packed berries');
  const replacements = [1, 2, 3].map((i) => shop.getObjectByName('Replenishing berry ' + i));
  const chute = shop.getObjectByName('Market slide');
  sell(0, { phase: 0.5, stock: 0 });
  assert.equal(scoop.parent.visible, false);
  assert.equal(stock.visible, false);
  for (const face of ['press', 'mine', 'drill', 'works']) {
    const { root, limbs, who } = person(shop, face, material);
    const pose = performanceFor(who, root.getObjectByProperty('isSkinnedMesh', true), limbs);
    const scale = who.scale * employeeScale;
    root.scale.setScalar(scale);
    const shift = marketShift({ shop, root, limbs, who, scale });
    const stages = new Set();
    const landed = new Set();
    const last = new Map();
    const start = shift.sample(0);
    assert.deepEqual([start.x, start.y, start.z], shift.exit[0]);
    const end = shift.sample(shift.duration);
    assert.deepEqual([end.x, end.y, end.z, end.yaw], [start.x, start.y, start.z, start.yaw]);
    assert.equal(shift.finishMotion(0), false);
    sell(0, { phase: 0, stock: 0, service: start.service });
    assert.equal(packed.visible, false);
    const atCart = fruit.map((f) => f.position.clone());
    const atHamper = replacements.map((f) => f.position.clone());
    const deliveries = new Set();
    for (let i = 0; i <= shift.duration * 24; i++) {
      const t = i / 24;
      const step = shift.sample(t);
      const { service } = step;
      if (
        (service.fill > 0 && service.fill < 0.782) ||
        (service.pour > -0.213 && service.pour < 1.044) ||
        (service.pour > 1.262 && service.pour < 2.65)
      ) {
        assert.ok(shift.finishMotion(t), 'stock cannot freeze in midair during a greeting');
      }
      root.position.set(step.x, step.y, step.z);
      root.rotation.y = step.yaw;
      pose(t + 1.73, step);
      sell(t, { phase: 0, stock: 0, service });
      shift.update(service);
      assert.ok(scoop.parent.visible);
      if (service.hands === 1) {
        for (const arm of limbs) {
          const grip = new Vector3(arm.s * 0.144, 0, 0);
          const hand = arm.wrist.localToWorld(new Vector3(0, -arm.hand, 0));
          const gap = scoop.worldToLocal(hand).distanceTo(grip);
          assert.ok(gap < 0.007, face + ' missed the scoop by ' + gap);
        }
      }
      if (!service.hands) assert.ok(Math.abs(scoop.position.x - rail.position.x) < 0.001);
      if (service.rail === 1 && service.stock > 0.99) stages.add('load');
      for (const berry of fruit) {
        if (!berry.visible) continue;
        const p = berry.position;
        if (last.has(berry)) assert.ok(p.distanceTo(last.get(berry)) < 0.105, 'berry jumped');
        last.set(berry, p.clone());
        if (p.y < 0.31 && p.x > 1.14) landed.add(berry);
      }
      if (service.hands === 1 && step.x > 0.27 && step.x < 0.57) {
        assert.equal(service.rail, 0);
        if (!landed.size) {
          for (const berry of fruit) {
            assert.ok(berry.visible && berry.position.distanceTo(scoop.position) < 0.121);
          }
          stages.add('carry');
        } else {
          assert.equal(landed.size, 3);
          assert.ok(fruit.every((f) => f.position.distanceTo(scoop.position) > 0.32));
          stages.add('return');
        }
      }
      if (landed.size === 3) stages.add('pour');
      for (const f of replacements) {
        if (f.visible && f.position.y > 0.94 && f.position.z > 0.5) {
          assert.equal(landed.size, 3);
          assert.ok(chute.visible);
          deliveries.add(f);
        }
      }
      if (landed.size && !service.hands && service.rail === 0) stages.add('park');
    }
    assert.deepEqual([...stages], ['load', 'carry', 'pour', 'return', 'park']);
    assert.deepEqual(
      [...landed].map((b) => b.name),
      fruit.map((b) => b.name),
    );
    assert.deepEqual(
      [...deliveries].map((b) => b.name),
      replacements.map((b) => b.name),
    );
    for (let i = 0; i < 3; i++) {
      assert.ok(replacements[i].position.distanceTo(atCart[i]) < 0.001);
      assert.ok(fruit[i].position.distanceTo(atHamper[i]) < 0.001);
    }
    assert.equal(chute.visible, false);
    root.removeFromParent();
  }
  sell(3, { phase: 0, stock: 0.5 });
  assert.equal(scoop.parent.visible, false);
  assert.equal(packed.visible, true);
  assert.equal(shop.getObjectByName('Punnet 2').visible, true);
  assert.equal(shop.getObjectByName('Punnet 3').visible, false);
});
