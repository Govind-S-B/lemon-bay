import * as T from 'three';
import { smooth } from '../scenery/core.js';
import { catalog, output, capacity, obstruction } from './economy.js';
import { layoutKey, streets } from './routes.js';
import { residents } from './residents.js';
import { villageView } from './sight.js';
import { lanes } from './lanes.js';
import { workshopLight } from './light.js';
import { portraits } from './portraits.js';
import { batch, group } from './objects/kit.js';
import { plot } from './objects/details.js';
import { settle } from './objects/effects.js';
import { mill as mine } from './objects/mill.js';
import { press } from './objects/press.js';
import { farm as drill } from './objects/farm.js';
import { hall as vault } from './objects/hall.js';
import { bakery as works } from './objects/bakery.js';
import { signpost } from './objects/lot.js';
export const village = { mine, press, drill, vault, works };

// The preview and the playable village use the same production clock.
// A full cart represents four uncollected batches.
export function workshopState(state, id, cast) {
  const site = state.sites[id];
  const { cycle } = catalog[id];
  // A visitor approaching the entrance opens the sliding door. Use the
  // actual stop on this layout, including people who have paused to wave.
  let arrival = 0;
  if (id === 'vault' && cast && site.plot) {
    const [x, z] = site.plot;
    for (const { root } of Object.values(cast)) {
      if (!root.visible) continue;
      const d = Math.hypot(root.position.x - x - 2.26, root.position.z - z + 0.17);
      arrival = Math.max(arrival, 1 - smooth(0.68, 2.34, d));
    }
  }
  // The farm measures the distance to the cart in its own model.
  const picker = id === 'drill' && site.plot && cast?.drill?.root.visible ? cast.drill : null;
  return {
    arrival,
    pickerPosition: picker?.root.position,
    pickup: site.auto ? picker?.delivery : undefined,
    level: site.level,
    phase: cycle ? site.elapsed / (cycle * 1000) : 0,
    stock:
      id === 'vault' ? state.coins / capacity(state) : Math.min(1, site.till / (4 * output(id, site.level))),
  };
}

export function buildTown(palette, factories = village, renderer) {
  const scene = new T.Scene();
  const light = workshopLight(palette);
  renderer?.warmPaint(light.material);
  // Keep an invalid preview visually distinct even when its roof passes
  // through another building. Only its camera depth changes, never its plot.
  const invalid = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
      varying vec3 n;
      void main(){
        n=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z-=.065;
      }`,
    fragmentShader: `
      varying vec3 n;
      void main(){
        vec3 N=normalize(n);
        float key=.5+.5*dot(N,vec3(.45,.65,.607));
        vec3 ink=mix(vec3(.46,.042,.069),vec3(1.,.481,.274),key);
        ink+=.16*pow(1.-abs(N.z),2.);
        gl_FragColor=vec4(ink,.61);
      }`,
  });
  scene.add(light.lawn);
  const community = group(scene);
  community.name = 'Village lanes';
  community.visible = false;
  const markLanes = lanes(community, light);
  const walkers = residents(community, light);
  let lastLayout, plan;
  const models = {};
  const pickable = [];
  let dirty = true;
  const sphere = new T.Sphere(new T.Vector3(), 4.9);
  for (const [i, [id, build]] of Object.entries(factories).entries()) {
    const root = group(scene);
    root.name = catalog[id].title;
    root.scale.setScalar(catalog[id].size / 4);
    plot(root, 317 + i * 424, palette);
    const update = build(root);
    const dust = settle(root);
    batch(root, light.material);
    const parts = [];
    root.traverse((child) => {
      if (child.isMesh && !child.userData.decor && !child.parent.userData.decor) {
        child.userData.site = id;
        parts.push([child, child.material]);
        pickable.push(child);
      }
    });
    models[id] = { root, update, parts, dust, blocked: false, placedAt: -1 };
  }
  const buildings = Object.entries(models);
  const crew = Object.values(walkers.cast);
  for (const [, { root }] of buildings) light.remember(root);
  for (const { root } of crew) light.remember(root, true);
  const lot = group(scene);
  lot.position.set(catalog.works.plot[0], 0, catalog.works.plot[1]);
  lot.name = 'Workshop sign';
  lot.visible = false;
  // A restored workshop never needs its vacant-lot sign. A storage
  // refresh may make it vacant again, so build on first appearance.
  let sway, newLot;
  function openLot() {
    sway = signpost(lot);
    batch(lot, light.material);
    lot.traverse((mesh) => {
      if (!mesh.isMesh || mesh.userData.decor) return;
      mesh.userData.site = 'lot';
      pickable.push(mesh);
    });
    newLot = true;
  }
  const bounds = [lot, ...buildings.map(([, { root }]) => root)];
  // Pose the visible village once for both shadow maps and the camera.
  // A resident already has a linear bone walk, including the delivery prop.
  const loads = new Map(crew.map(({ root, delivery }) => [root, delivery]));
  // Collect a fresh list during the existing walk. The delivery prop
  // is the only mesh subtree attached beneath a resident's skeleton.
  let items;
  const drawn = [];
  function collect(node) {
    if (node.isMesh) drawn[items++] = node;
  }
  function updateVisible(node) {
    if (!node.visible) return;
    if (node.isSkinnedMesh) {
      node.updateMatrixWorld();
      const load = loads.get(node.parent);
      if (load) {
        collect(node);
        load.traverseVisible(collect);
      } else node.traverseVisible(collect);
    } else {
      collect(node);
      node.updateWorldMatrix(false, false);
      for (const child of node.children) updateVisible(child);
    }
  }
  // A resident could enter a seemingly empty view on the next bend.
  // Bound all stops and routes, including the lanes between buildings.
  const villageBounds = new T.Sphere(new T.Vector3(), 0);
  function measureVillage() {
    const [x, z] = plan.plots.vault.center;
    villageBounds.center.set(x, 1, z);
    let radius = 0;
    const include = ([a, b]) => {
      radius = Math.max(radius, Math.hypot(a - x, b - z));
    };
    for (const box of Object.values(plan.plots)) include(box.center);
    for (const { line } of plan.trails) line.points.forEach(include);
    for (const trip of plan.visits) for (const { line } of trip) line.points.forEach(include);
    villageBounds.radius = radius + 5;
  }
  const reach = new T.Sphere();
  // The broad view test includes all possible bends, loads and handoffs.
  // At a distant edge it can overlap only the transparent shadow receiver.
  // Reject that receiver only when no actual surface or projected caster can
  // touch it. The two kernels reach 0.416 cells, plus both linear filters.
  function inFrame(frustum) {
    const sun = palette.sun.value;
    const scale = Math.hypot(sun.x, sun.y, 1);
    for (const mesh of drawn) {
      if (mesh === light.lawn) continue;
      const g = mesh.isSkinnedMesh ? mesh : mesh.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      reach.copy(g.boundingSphere).applyMatrix4(mesh.matrixWorld);
      if (!mesh.frustumCulled || frustum.intersectsSphere(reach)) return true;
      if (!mesh.layers.isEnabled(1)) continue;
      const c = reach.center, y = c.y, r = reach.radius;
      c.y = .014;
      reach.radius = r + .67;
      if (frustum.intersectsSphere(reach)) return true;
      c.x -= sun.x * (y - c.y);
      c.z -= sun.y * (y - c.y);
      reach.radius = r * scale + .67;
      if (frustum.intersectsSphere(reach)) return true;
    }
    return false;
  }
  let pending, newLanes;
  function prepare(renderer, frustum, lens) {
    // A walker can cross an open meadow well away from the permanent
    // lanes. Always consider visible residents in the dynamic drawing pass.
    function inView(x, y, z) {
      sphere.center.set(x, y, z);
      return frustum.intersectsSphere(sphere);
    }
    const visible =
      bounds.some((root) => root.visible && inView(root.position.x, 1.95, root.position.z)) ||
      (community.visible &&
        (crew.some(({ root }) => root.visible && inView(root.position.x, 0.6, root.position.z)) ||
          plan.trails.some(({ line }) => line.points.some(([x, z]) => inView(x, 0.8, z)))));
    if (visible) {
      // Path stones arrive after the first seal and are rebuilt on every move.
      if (newLanes) renderer.seal?.(newLanes);
      if (newLot) renderer.seal?.(lot);
      newLanes = newLot = null;
      pending?.();
      pending = null;
      items = 0;
      updateVisible(scene);
      drawn.length = items;
      scene.drawn = drawn;
      scene.matrixWorldAutoUpdate = false;
      const hidden = lens && !scene.userData.moving && !inFrame(frustum);
      if (light.shadows(renderer, scene, dirty, lens, hidden)) return false;
      dirty = false;
    }
    return visible;
  }

  function update(t, state, preview, defer) {
    scene.drawn = null;
    scene.userData.moving = !!preview;
    scene.matrixWorldAutoUpdate = true;
    const showLot = !preview && !state.sites.works.owned && !obstruction(state, 'works', catalog.works.plot);
    if (showLot && !sway) openLot();
    const layout = layoutKey(state);
    if (layout !== lastLayout) {
      plan = streets(state);
      measureVillage();
      newLanes = markLanes(plan);
      lastLayout = layout;
      dirty = true;
    }
    if (community.visible === !!preview) dirty = true;
    community.visible = !preview;
    const pose = preview ? null : walkers.update(t, state, plan, true);
    if (lot.visible !== showLot) dirty = true;
    lot.visible = showLot;
    if (showLot) sway(t);
    for (const [id, model] of buildings) {
      const site = state.sites[id];
      const moving = preview?.id === id;
      const point = moving ? preview.plot : site.plot;
      const { root } = model;
      const blocked = moving && !!obstruction(state, id, point);
      if (blocked !== model.blocked) {
        model.blocked = blocked;
        for (const [mesh, material] of model.parts) mesh.material = blocked ? invalid : material;
      }
      if (root.visible !== !!point) dirty = true;
      root.visible = !!point;
      if (!point) continue;
      const [x, z] = point;
      if (root.position.x !== x || root.position.z !== z) dirty = true;
      const elapsed = t - model.placedAt;
      model.dust(elapsed);
      if (elapsed < 0.47) scene.userData.moving = true;
      const bounce =
        elapsed >= 0 && elapsed < 0.46
          ? Math.max(0, 1 - elapsed / 0.46) * Math.abs(Math.sin(elapsed * 13))
          : 0;
      root.position.set(x, moving ? 0.24 : 0.18 * bounce, z);
      // The town bell remembers when the balance rose, even offscreen.
      if (id === 'vault') model.update(t, workshopState(state, id, preview ? null : walkers.cast));
    }
    function animate() {
      pose?.();
      // The farm needs Viola's posed hand before placing the basket.
      for (const [id, model] of buildings)
        if (id !== 'vault' && model.root.visible)
          model.update(t, workshopState(state, id, preview ? null : walkers.cast));
    }
    pending = defer ? animate : null;
    if (!defer) animate();
  }

  function buildingHit(raycaster, forResident = false) {
    return raycaster.intersectObjects(pickable, false).find(({ object }) => {
      for (let n = object; n; n = n.parent)
        if (!n.visible || (forResident && n.userData.seeThrough)) return false;
      return true;
    });
  }
  function hit(raycaster) {
    return buildingHit(raycaster)?.object.userData.site;
  }
  // A tap should still land while the character takes a step. Test the
  // torso capsule at pointer-down, then reject hits behind a roof.
  const ankle = new T.Vector3(),
    head = new T.Vector3(),
    nearest = new T.Vector3();
  function personAt(raycaster) {
    if (!community.visible) return;
    const ray = raycaster.ray;
    let selected,
      distance = Infinity;
    for (const { root } of crew) {
      if (!root.visible) continue;
      const size = root.scale.x;
      ankle.copy(root.position);
      ankle.y += 0.18 * size;
      head.copy(root.position);
      head.y += 0.94 * size;
      if (ray.distanceSqToSegment(ankle, head, nearest) > (0.251 * size) ** 2) continue;
      const d = nearest.distanceTo(ray.origin);
      if (d < distance) {
        distance = d;
        selected = root.name.toLowerCase();
      }
    }
    if (selected && !(buildingHit(raycaster, true)?.distance < distance - 0.166)) return selected;
  }
  return {
    scene,
    models,
    residents: walkers.cast,
    sleep: walkers.sleep,
    prepare,
    villageBounds,
    drawFollowing: villageView(scene, models, lot, light),
    update,
    hit,
    personAt,
    lot,
    portraits(renderer) {
      scene.matrixWorldAutoUpdate = true;
      const showing = community.visible;
      community.visible = false;
      try {
        return portraits(renderer, scene, models, light, walkers.cast);
      } finally {
        community.visible = showing;
        dirty = true;
      }
    },
    land(id, t) {
      models[id].placedAt = t;
      dirty = true;
    },
  };
}
