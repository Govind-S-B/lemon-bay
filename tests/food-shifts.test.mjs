import { test, equal, deepEqual, ok, T } from './scene.mjs';
import { workshop } from './workshop.mjs';
import { coffeeShift } from '../src/characters/coffee.js';
import { marketShift } from '../src/characters/market.js';
import { pizzaShift } from '../src/characters/pizza.js';
import { faces } from '../src/interface/art.js';
import { coffee, pizza } from '../src/buildings/cafes.js';
import { market } from '../src/buildings/market.js';

test('every barista docks the same pot, reaches the steam valve and pours into the terrace cup', () => {
  const { update: serve, workers, part } = workshop(coffee, coffeeShift, 'coffee');
  const [valve, pot, tray] = ['Steam valve', 'Enamel milk pot', 'Milk tray'].map(part);
  const [stream, heart, takeaway] = ['Pouring milk', 'Milk heart', 'Coffee to go'].map(part);
  for (const { limbs, who, frames, hand, touch } of workers()) {
    const events = new Set();
    const reach = 0.061 * who.hand;
    for (const { t, service } of frames()) {
      equal(takeaway.visible, false);
      if (service.tap === 1) {
        touch(hand(limbs[1], reach), valve, [0, 0.017, 0]);
        events.add('press');
      }
      if (service.grip === 1) {
        for (const arm of limbs)
          touch(hand(arm, reach), pot, [arm.s * 0.133, -0.018, -0.108]);
        events.add('carry');
      } else if (!service.grip) {
        equal(pot.position.x, tray.position.x);
        if (events.has('pour')) events.add('dock');
      }
      if (stream.visible) {
        equal(service.grip, 1);
        ok(Math.hypot(stream.position.x - 1.183, stream.position.z - 1.218) < 0.16);
        ok(stream.position.y > 0.94);
        events.add('pour');
        serve(t, { service: { ...service, working: 0 }, phase: 0 });
        equal(stream.visible, false);
      }
      if (heart.scale.x === 1) events.add('heart');
    }
    deepEqual([...events], ['press', 'carry', 'pour', 'heart', 'dock']);
  }
  serve(0, { phase: 0.5 });
  equal(takeaway.visible, true);
  equal(heart.visible, true);
  equal(pot.parent.visible, false);
});

test('each cook draws and returns one pizza, keeping the peel and spoon in hand', () => {
  const { update: bake, worker, part } = workshop(pizza, pizzaShift, 'pizza');
  const [peel, pie, spoon] = ['Pizza peel', 'Baking pizza', 'Parmesan spoon'].map(part);
  const cheese = spoon.parent.children.filter((p) => p.name === 'Grated parmesan');
  equal(cheese.length, 3);
  for (const [variant, face] of faces.entries()) {
    const { root, limbs, pose, shift, sample, hand, touch } = worker(face, variant, variant + 1);
    const start = shift.sample(0);
    deepEqual([start.x, start.y, start.z], shift.exit[0]);
    equal(shift.exit.at(-1)[2], 1.94);
    equal(shift.finishMotion(0), false);
    const events = new Set();
    let previous = start;
    for (let frame = 0; frame <= Math.ceil(shift.duration * 24); frame++) {
      const t = (frame / 24) % shift.duration;
      const step = sample(t);
      const { service } = step;
      const delta = step.yaw - previous.yaw;
      ok(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) < 0.32, 'cook spun around');
      ok(Math.hypot(step.x - previous.x, step.z - previous.z) < 0.07, 'cook jumped');
      bake(t, { phase: (t % 8) / 8, service });
      pose(t, step);
      shift.update(service);
      const { grip, scoop, draw, lift, sprinkle } = service;
      equal(pie.parent, peel);
      equal(pie.scale.x, 1);
      for (const arm of limbs) {
        const palm = hand(arm);
        if (grip === 1) {
          const z = arm.s > 0 ? 0.769 : 0.959;
          touch(palm, peel, [0, (z - 0.196) * 0.0363, z]);
        } else if (scoop === 1 && arm.s < 0) {
          touch(palm, spoon, [0, 0, 0]);
        }
      }
      if (draw > 0 && draw < 1) {
        equal(grip, 1);
        events.add(draw > previous.service.draw ? 'pull' : 'push');
      }
      if (lift > 0) {
        equal(scoop, 1);
        equal(draw, 1);
        events.add('scoop');
      }
      if (sprinkle >= 0 && sprinkle < 2.62) {
        ok(shift.finishMotion(t), 'cheese could pause in midair');
      }
      if (sprinkle >= 3 && draw > 0.4) {
        for (const pinch of cheese) {
          const onPie = pie.worldToLocal(pinch.getWorldPosition(new T.Vector3()));
          ok(
            pinch.visible && Math.hypot(onPie.x, onPie.z) < 0.24 && onPie.y > 0.032 && onPie.y < 0.08,
            'topping left the crust',
          );
        }
        events.add('season');
      }
      if (sprinkle >= 3 && draw === 0 && grip === 0) {
        ok(cheese.every((pinch) => !pinch.visible));
        events.add('bake');
      }
      previous = step;
    }
    deepEqual([...events], ['pull', 'scoop', 'season', 'push', 'bake']);
    root.removeFromParent();
  }
  bake(0, { phase: 0 });
  equal(spoon.parent.visible, false);
  equal(pie.scale.x, 0.001);
});

test('the grocer slides out a scoop, carries the same three berries, tips them and returns it empty', () => {
  const { update: sell, workers, part } = workshop(market, marketShift, 'market');
  const [scoop, cartSlide] = ['Market scoop', 'Cart slide'].map(part);
  const fruit = [1, 2, 3].map((i) => part('Rolling berry ' + i));
  const [stock, packed] = ['Strawberry harvest', 'Packed berries'].map(part);
  const replacements = [1, 2, 3].map((i) => part('Replenishing berry ' + i));
  const chute = part('Market slide');
  sell(0, { phase: 0.5, stock: 0 });
  equal(scoop.parent.visible, false);
  equal(stock.visible, false);
  for (const { limbs, pose, shift, sample, hand, touch } of workers()) {
    const stages = new Set();
    const landed = new Set();
    const last = new Map();
    const start = shift.sample(0);
    deepEqual([start.x, start.y, start.z], shift.exit[0]);
    const end = shift.sample(shift.duration);
    deepEqual([end.x, end.y, end.z, end.yaw], [start.x, start.y, start.z, start.yaw]);
    equal(shift.finishMotion(0), false);
    sell(0, { phase: 0, stock: 0, service: start.service });
    equal(packed.visible, false);
    const atCart = fruit.map((f) => f.position.clone());
    const atHamper = replacements.map((f) => f.position.clone());
    const deliveries = new Set();
    for (let i = 0; i <= shift.duration * 24; i++) {
      const t = i / 24;
      const step = sample(t);
      const { service } = step;
      const { fill, pour } = service;
      if (
        (fill > 0 && fill < 0.782) ||
        (pour > -0.213 && pour < 1.044) ||
        (pour > 1.262 && pour < 2.65)
      ) {
        ok(shift.finishMotion(t), 'stock cannot freeze in midair during a greeting');
      }
      pose(t + 1.73, step);
      sell(t, { phase: 0, stock: 0, service });
      shift.update(service);
      const { hands, rail } = service;
      ok(scoop.parent.visible);
      if (hands === 1) {
        for (const arm of limbs) touch(hand(arm), scoop, [arm.s * 0.144, 0, 0], 0.007);
      }
      if (!hands) ok(Math.abs(scoop.position.x - cartSlide.position.x) < 0.001);
      if (rail === 1 && service.stock > 0.99) stages.add('load');
      for (const berry of fruit) {
        if (!berry.visible) continue;
        const p = berry.position;
        if (last.has(berry)) ok(p.distanceTo(last.get(berry)) < 0.105, 'berry jumped');
        last.set(berry, p.clone());
        if (p.y < 0.31 && p.x > 1.14) landed.add(berry);
      }
      if (hands === 1 && step.x > 0.27 && step.x < 0.57) {
        equal(rail, 0);
        if (!landed.size) {
          for (const berry of fruit) {
            ok(berry.visible && berry.position.distanceTo(scoop.position) < 0.121);
          }
          stages.add('carry');
        } else {
          equal(landed.size, 3);
          ok(fruit.every((f) => f.position.distanceTo(scoop.position) > 0.32));
          stages.add('return');
        }
      }
      if (landed.size === 3) stages.add('pour');
      for (const f of replacements) {
        if (f.visible && f.position.y > 0.94 && f.position.z > 0.5) {
          equal(landed.size, 3);
          ok(chute.visible);
          deliveries.add(f);
        }
      }
      if (landed.size && !hands && rail === 0) stages.add('park');
    }
    deepEqual([...stages], ['load', 'carry', 'pour', 'return', 'park']);
    const names = berries => Array.from(berries, b => b.name);
    deepEqual(names(landed), names(fruit));
    deepEqual(names(deliveries), names(replacements));
    for (let i = 0; i < 3; i++) {
      ok(replacements[i].position.distanceTo(atCart[i]) < 0.001);
      ok(fruit[i].position.distanceTo(atHamper[i]) < 0.001);
    }
    equal(chute.visible, false);
  }
  sell(3, { phase: 0, stock: 0.5 });
  equal(scoop.parent.visible, false);
  equal(packed.visible, true);
  equal(part('Punnet 2').visible, true);
  equal(part('Punnet 3').visible, false);
});
