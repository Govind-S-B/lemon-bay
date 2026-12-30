import { test, assert, mapThree } from './fixtures.mjs';
import { catalog } from '../game/economy.js';
import { employeeFor } from '../game/art.js';

const hooks = mapThree();
const { Group, MeshBasicMaterial, Vector3 } = await import('three');
const { news } = await import('../game/objects/news.js');
const { batch } = await import('../game/objects/kit.js');
const { person } = await import('../game/objects/person.js');
const { uniform } = await import('../game/actors/uniform.js');
const { groundContact } = await import('../game/actors/feet.js');
const { newsShift } = await import('../game/actors/news.js');
const { performanceFor } = await import('../game/actors/movement.js');
const { employeeScale } = await import('../game/actors/duty.js');
hooks.deregister();

test('every vendor lifts the print, calls out, and leaves that edition in the rack before walking away', () => {
  const material = new MeshBasicMaterial();
  const shop = new Group();
  shop.scale.setScalar(catalog.news.size / 4);
  shop.position.set(-3.5, 0, 8.5);
  const draw = news(shop);
  batch(shop, material);
  const paper = shop.getObjectByName('Evening edition');
  const feed = shop.getObjectByName('Print rollers');
  const pocket = shop.getObjectByName('Display pocket');
  const target = pocket.getWorldPosition(new Vector3());

  for (let sequence = 1; sequence <= 12; sequence++) {
    const { face, variant } = employeeFor('news-' + sequence);
    const { root, limbs, who } = person(shop, face, material, uniform('news', variant));
    const head = root.getObjectByName('Look');
    groundContact(root, who, limbs);
    const pose = performanceFor(who, root.getObjectByProperty('isSkinnedMesh', true), limbs);
    const scale = (who.scale * employeeScale) / shop.scale.x;
    root.scale.setScalar(scale);
    const job = newsShift({ shop, root, limbs, who, scale, sequence });
    const events = new Set();
    const previous = new Vector3();
    for (let frame = 0; frame < job.duration * 24; frame++) {
      const t = frame / 24;
      const step = job.sample(t);
      const { service: s } = step;
      root.position.set(step.x, step.y, step.z);
      root.rotation.y = step.yaw;
      pose(t + sequence * 1.723, step);
      draw(t, { service: s, phase: 0, stock: 0 });
      job.update(s);
      if (s.hold > 0) {
        assert.ok(paper.visible && feed.visible);
        assert.ok(previous.distanceTo(paper.position) < 0.15, face + ' dropped the paper at ' + t);
      }
      previous.copy(paper.position);
      if (s.hold === 1) {
        events.add('lift');
        for (const arm of limbs) {
          const palm = arm.wrist.localToWorld(new Vector3(0, -arm.hand, 0));
          const free = arm.s > 0 ? s.shout : 0;
          if (free === 0) {
            const grip = new Vector3(arm.s < 0 ? s.grip : -0.202, -s.low, s.edge);
            assert.ok(paper.worldToLocal(palm).distanceTo(grip) < 0.006, face + ' lost the fold at ' + t);
          } else if (free === 1) {
            events.add('call');
            const cheek = new Vector3(0.119 * who.head, 0.033, 0.126 * who.head);
            assert.ok(head.worldToLocal(palm).distanceTo(cheek) < 0.006, face + ' missed the call at ' + t);
          }
        }
      }
      if (s.seated === 1) {
        assert.ok(paper.getWorldPosition(new Vector3()).distanceTo(target) < 0.001);
        events.add(paper.visible ? 'rack' : 'release');
      }
    }
    assert.deepEqual([...events], ['lift', 'call', 'rack', 'release']);
    for (const t of [0, job.duration]) {
      const { x, y, z, carry } = job.sample(t);
      assert.equal(carry, 0);
      assert.ok(new Vector3(x, y, z).distanceTo(new Vector3(...job.exit[0])) < 0.001);
    }
    root.removeFromParent();
  }

  draw(0, { phase: 0.52, stock: 0.2 });
  assert.equal(feed.visible, false);
  assert.equal(paper.visible, true);
  draw(0, { phase: 0, stock: 1 });
  assert.equal(paper.visible, false);
});
