import * as T from '../../vendor/three.module.js';
import { smooth, worldSphere } from './meshes.js';
import { catalog, cyclePeriod, tillFill, obstruction, cachedLayout } from '../mechanics/economy.js';
import { layoutKey, streets } from '../characters/routes.js';
import { residents } from '../characters/residents.js';
import { attendant, wardrobe } from '../characters/person.js';
import { employeeFor } from '../interface/art.js';
import { villageView } from './sight.js';
import { lanes } from './lanes.js';
import { workshopLight } from './light.js';
import { portraits, crewCards } from './portraits.js';
import { batch, group } from './geometry.js';
import { plot } from '../buildings/details.js';
import { settle } from '../buildings/effects.js';
import { press } from '../buildings/press.js';
import { sameCounter } from '../buildings/juice-bar.js';
import { hall as vault } from '../buildings/hall.js';
import { signpost } from '../buildings/lot.js';
import { news } from '../buildings/news.js';
import { pizza, coffee } from '../buildings/cafes.js';
import { market } from '../buildings/market.js';
import { factory, tower } from '../buildings/industry.js';

const plotReach = 7.1;
export const PREVIEW_LIFT = 0.24;
export const designs = { press, news, pizza, coffee, market, factory, tower, vault };

// A visitor approaching the entrance opens the sliding door. Use the
// actual stop on this layout, including people who have paused to wave.
function atDoor([x, z], cast) {
  let open = 0;
  for (const key in cast) {
    const { visible, position: p } = cast[key].root;
    if (!visible) continue;
    const dx = p.x - x - 2.26, dz = p.z - z + 0.17;
    if (dx * dx + dz * dz >= 2.34 * 2.34) continue;
    if (Math.abs(p.z - z + 0.209) < 0.42 && p.x > x && p.x < x + 2.6) return 1;
    open = Math.max(open, 1 - smooth(0.68, 2.34, Math.hypot(dx, dz)));
    if (open === 1) break;
  }
  return open;
}

// The shop preview and active models share the same normalized
// animation parameters. A full manual till freezes the operating cycle.
export function workshopState(state, id, cast) {
  const site = state.sites[id];
  if (!site) return { level: 1, phase: 0, stock: 0 };
  const { level, plot } = site;
  if (id === 'vault') {
    const amount = state.coins > 1e12 ? 1e12 : Number(state.coins);
    const arrival = cast && plot ? atDoor(plot, cast) : 0;
    return { level, arrival, phase: 0, stock: amount / (amount + 120) };
  }
  return { level, phase: site.elapsed / cyclePeriod(site), stock: tillFill(site), staffed: site.auto };
}

// Without independent effects a full till holds the same pose. A portrait
// or staffed shift interrupts the cycle even when its phase stays fixed.
function byCycle(update, repeat) {
  let phase = NaN, stock, pose = 0, manual = 0;
  return (t, props, last, previous) => {
    const cycle = !props.service && !props.portrait;
    if (cycle && phase === props.phase && stock === props.stock) return pose;
    phase = cycle ? props.phase : NaN;
    stock = props.stock;
    update(t, props);
    if (props.service) {
      if (!repeat) return;
      // An intervening manual pose also changed the hidden parts.
      if (last > manual && repeat(previous, props.service)) return last;
    } else manual = pose + 1;
    return ++pose;
  };
}

function still() {}

function copyVector(dest, source, shared) {
  return dest === shared ? source.clone() : dest.copy(source);
}

function samePose(a, b) {
  return Object.is(a.x, b.x) && Object.is(a.y, b.y) && Object.is(a.z, b.z);
}

// Share one accessor across copies so the model itself stays compact.
const shift = { service: { get() { return this.employee?.service; }, enumerable: true } };

// Instances share the uploaded mesh, collision data, grass and baked
// lighting. Copy just the moving joint transforms and effect opacity after
// posing the template at this establishment's own point in the cycle.
function instantiate(template, scene) {
  // All copies share one parent-first order. The low bit tracks the
  // whole plot. Higher bits track hinges that moved or reappeared.
  // Reusing a bit for a longer rig only refreshes extra parts.
  const cuts = template.cuts ??= [], motions = template.motions ??= [];
  const parts = new Array(cuts.length), site = {};
  let changed = 1, motion = 0, count = 0;
  function copy(node, parent = null, mask = 1) {
    const index = count++, target = node.clone(false);
    parts[index] = target;
    target.parent = parent;
    const opacity = node.material?.uniforms?.opacity;
    if (node.isMesh) target.onBeforeRender = node.onBeforeRender;
    if (opacity) {
      const { vertexShader, fragmentShader, uniforms, blending } = node.material;
      target.material = new T.ShaderMaterial({
        vertexShader, fragmentShader, blending, transparent: true, depthWrite: false,
        uniforms: { ...uniforms, opacity: { value: opacity.value } },
      });
    }
    // The root fades independently. Finished parts keep the design's
    // layers and flags. Bare pick meshes share a tag within this shop.
    if (parent) {
      target.layers = node.layers;
      if (!node.userData.site) target.userData = node.userData;
      else if (Object.keys(node.userData).length === 1) target.userData = site;
    }
    if (node.userData.joint || opacity) {
      // Most hinges change just one channel. Share the others until
      // this shop first needs its own value. Keep each Euler pair linked.
      const { position, quaternion, rotation, scale } = target;
      const initial = node.initial ??= { position, quaternion, rotation, scale };
      if (samePose(initial.position, position)) target.position = initial.position;
      if (samePose(initial.scale, scale)) target.scale = initial.scale;
      if (rotation.order === initial.rotation.order && Object.is(quaternion.w, initial.quaternion.w) &&
          samePose(quaternion, initial.quaternion)) {
        target.quaternion = initial.quaternion;
        target.rotation = initial.rotation;
      }
      motions[motion++] ??= { node, index };
      mask |= 1 << motion;
    } else if (node !== template.root) {
      // Rigid pieces have the same local pose in every shop. Leave the
      // parent, children, world matrix and all picking data independent.
      target.position = node.position;
      target.rotation = node.rotation;
      target.quaternion = node.quaternion;
      target.scale = node.scale;
      target.matrix = node.matrix;
      node.updateMatrix();
      target.updateMatrix = still;
    }
    target.children = node.children.length ? node.children.map(child => copy(child, target, mask)) : node.children;
    cuts[index] ??= { mask, end: count };
    return target;
  }
  const root = copy(template.root);
  scene.add(root);
  // Employees and landing particles arrive after the model's own parts.
  const last = root.position.clone();
  let first, after;
  root.workshop = { draw, extras: root.children.length };
  function draw(drawn, n) {
    if (!samePose(last, root.position)) {
      last.copy(root.position);
      changed = 1;
    }
    // Each mesh occurs once. An unchanged shop starting in the same
    // slot still has its complete list in the previous frame's buffer.
    if (!changed && first && drawn[n] === first) return after;
    const start = n;
    for (let i = 1; i < parts.length;) {
      const { mask, end } = cuts[i], part = parts[i++];
      if (!part.visible) {
        i = end;
        continue;
      }
      if (changed & mask) part.updateWorldMatrix(false, false);
      if (part.isMesh) drawn[n++] = part;
    }
    first = n > start && drawn[start];
    after = n;
    changed = 0;
    return n;
  }
  let lastPose = 0, service;
  function update(t, props) {
    const pose = template.update(t, props, lastPose, service);
    if (pose) {
      if (pose === lastPose) return;
      lastPose = pose;
      service = props.service;
    }
    for (let i = 0; i < motions.length; i++) {
      const { node: from, index } = motions[i], to = parts[index];
      const opacity = from.material?.uniforms?.opacity;
      if (opacity) to.material.uniforms.opacity.value = opacity.value;
      const a = from.quaternion, b = to.quaternion;
      const turn = a.x !== b.x || a.y !== b.y || a.z !== b.z || a.w !== b.w;
      const shift = !samePose(to.position, from.position), resize = !samePose(to.scale, from.scale);
      if (!shift && !resize && !turn && from.visible === to.visible) continue;
      changed |= 1 << (i + 1);
      to.visible = from.visible;
      const { initial } = from;
      if (shift) to.position = copyVector(to.position, from.position, initial.position);
      if (resize) to.scale = copyVector(to.scale, from.scale, initial.scale);
      if (turn) {
        if (b === initial.quaternion) {
          const t = new T.Object3D();
          t.rotation.order = to.rotation.order;
          to.quaternion = t.quaternion;
          to.rotation = t.rotation;
        }
        to.quaternion.copy(a);
      }
    }
  }
  function release() {
    root.removeFromParent();
    for (const node of parts) if (node.material?.uniforms?.opacity) node.material.dispose();
  }
  return Object.defineProperties({ root, update, release }, shift);
}

export function buildTown(palette, renderer, road) {
  const scene = new T.Scene();
  const light = workshopLight(palette, renderer);
  if (renderer?.seal) light.material.compactGrid = true;
  // Keep an invalid preview visually distinct even when its roof passes
  // through another building. Only its camera depth changes, never its plot.
  const invalid = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
      out vec3 n;
      void main(){
        n=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z-=.065;
      }`,
    fragmentShader: `
      in vec3 n;
      void main(){
        vec3 N=normalize(n);
        float key=.5+.5*dot(N,vec3(.45,.65,.607));
        vec3 ink=mix(vec3(.46,.042,.069),vec3(1.,.481,.274),key);
        ink+=.16*pow(1.-abs(N.z),2.);
        frag=vec4(ink,.61);
      }`,
  });
  scene.add(light.lawn);
  const community = group(scene);
  community.name = 'Village lanes';
  community.visible = false;
  const markLanes = lanes(community, light);
  const walkers = residents(community, light, road);
  const traffic = [];
  const atWindow = new Map();
  const uniformFor = wardrobe(scene, light.material);
  const dust = [];
  let bursts = 0, lastLayout, plan;
  const models = {},
    templates = {};
  let dirty = true;
  function register(id, model, active) {
    const parts = [];
    const plan = !active && !model.release && { inside: 1.98 };
    let rank = 0;
    model.root.traverse((child) => {
      if (child.material !== light.material) return;
      // Preserve a design's original part order across its copies. A
      // verge can reach outside a lot, so reserve its overhang on both
      // sides before grouping the structures and moving parts inside.
      if (model.release) child.lot = model.root;
      if (plan) {
        const g = child.geometry;
        g.design = plan;
        g.rank = rank++;
        if (g.userData.vergeRange) {
          // The verge stores model-space positions in fixed-point y,z,x.
          const c = g.boundingSphere.center, h = g.half;
          const edge = Math.max(Math.abs(c.y) + h.y, Math.abs(c.z) + h.z) / 4096;
          plan.inside = Math.min(plan.inside, 3.98 - edge);
          g.half = null;
        }
      }
      if (!child.userData.decor && !child.parent.userData.decor) {
        child.userData.site = id;
        parts.push(child);
      }
    });
    return Object.assign(model, { parts: parts.slice(), blocked: false, placedAt: -1 });
  }
  for (const [i, [id, build]] of Object.entries(designs).entries()) {
    const root = group(scene);
    const spec = catalog[id];
    root.name = spec.title;
    const active = id === 'vault';
    if (active) root.userData.vault = true;
    root.scale.setScalar(spec.size / 4);
    // The shop atlas omits grass. Grow it on the first placement preview.
    const grow = plot(root, 317 + i * 424, palette, !active);
    const animate = build(root);
    const update = [press, news, market, tower].includes(build)
      ? byCycle(animate, build === press && sameCounter)
      : animate;
    batch(root, light.material);
    const model = register(id, { root, update, grow }, active);
    templates[id] = model;
    if (active) models[id] = model;
    else root.visible = false;
    light.remember(root);
  }
  const treasury = models.vault.root.getObjectByName('Treasury');
  let buildings = Object.keys(models);
  const crew = walkers.crew;
  for (const { root } of crew) light.remember(root, true);
  const lot = group(scene);
  lot.name = 'Workshop sign';
  lot.visible = false;
  let sway, lotParts, newLot, lastPreview, landing;
  function reconcile(state, preview) {
    const wanted = preview ? { ...state.sites, [preview.id]: preview } : state.sites;
    let changed = false;
    for (const id of buildings) {
      if (wanted[id]) continue;
      models[id].employee?.release();
      models[id].release();
      delete models[id];
      changed = true;
    }
    for (const id in wanted) {
      if (models[id]) continue;
      const { kind } = wanted[id], template = templates[kind];
      if (template.grow) {
        const verge = template.grow(light.material);
        renderer?.seal?.(verge);
        template.grow = null;
        register(kind, template, false);
      }
      models[id] = register(id, instantiate(template, scene), false);
      changed = true;
    }
    if (!changed) return;
    buildings = Object.keys(models);
    dirty = true;
  }
  // Pose the visible village once for both shadow maps and the camera.
  const omitted = [];
  let items;
  const drawn = [];
  function collect(node) {
    if (node.isMesh) drawn[items++] = node;
  }
  function updateVisible(node) {
    if (!node.visible) return;
    if (node.isSkinnedMesh) {
      if (node.unposed) node.updateWorldMatrix(false, false);
      else node.updateMatrixWorld();
      collect(node);
      // Only the Spine carries extra meshes, the bag and deposit coins.
      for (const child of node.skeleton.bones[1].children)
        if (!child.isBone) child.traverseVisible(collect);
    } else {
      collect(node);
      node.updateWorldMatrix(false, false);
      const { workshop, children } = node;
      if (workshop) items = workshop.draw(drawn, items);
      for (let i = workshop?.extras ?? 0; i < children.length; i++) updateVisible(children[i]);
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
    villageBounds.radius = radius + 8;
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
      worldSphere(mesh, reach);
      if (!mesh.frustumCulled || frustum.intersectsSphere(reach)) return true;
      if (!mesh.layers.isEnabled(1)) continue;
      const c = reach.center,
        y = c.y,
        r = reach.radius;
      c.y = 0.014;
      reach.radius = r + 0.67;
      if (frustum.intersectsSphere(reach)) return true;
      c.x -= sun.x * (y - c.y);
      c.z -= sun.y * (y - c.y);
      reach.radius = r * scale + 0.67;
      if (frustum.intersectsSphere(reach)) return true;
    }
    return false;
  }
  const { drawFollowing: follow, clearFades, fadeRoofs } = villageView(scene, models, lot, light);
  // A faded roof switches from the posed list to the scene tree. Keep
  // remote, unposed roots out of that pass too, then restore picking.
  function drawFollowing(renderer, camera, focus, roofs = fadeRoofs(camera, focus)) {
    for (const root of omitted) root.visible = false;
    try {
      follow(renderer, camera, roofs);
    } finally {
      for (const root of omitted) root.visible = true;
    }
  }
  let pending, newLanes, warmed, pickShop;
  function prepare(renderer, frustum, lens, focus) {
    clearFades();
    omitted.length = 0;
    // A walker can cross an open meadow well away from the permanent
    // lanes. Always consider visible residents in the dynamic drawing pass.
    function inView(x, y, z, radius = plotReach) {
      reach.center.set(x, y, z);
      reach.radius = radius;
      return frustum.intersectsSphere(reach);
    }
    function inShot(root, person, shop) {
      const { x, y, z } = root.position;
      // Include both the skin and the contact shadow at the feet.
      const h = root.scale.x;
      if (shop) {
        // Wide views use the collected list size to choose instancing.
        if (lens.top >= 9) return true;
        const p = shop.position, s = shop.scale.x;
        return inView(p.x + s * x, p.y + s * (y + 0.6 * h), p.z + s * z, 1.51 * h * s);
      }
      if (person ? inView(x, y + 0.6 * h, z, 1.51 * h) : inView(x, 1.95, z)) return true;
      // Include every roof that can fade, even during the flight to a resident.
      return focus?.visible && Math.abs(focus.position.x - x) <= 6 && Math.abs(focus.position.z - z) <= 6;
    }
    function onScreen(root, person, shop) {
      if (inShot(root, person, shop)) return true;
      omitted.push(root);
      return (root.visible = false);
    }
    const coach = walkers.coach?.back.position;
    const inTown = ({ visible, position }) => visible && inView(position.x, 1.95, position.z);
    const visible =
      inTown(lot) || buildings.some(id => inTown(models[id].root)) ||
      (community.visible &&
        ((walkers.coach?.root.visible && inView(coach.x, coach.y + 1, coach.z)) ||
          crew.some(({ root }) => root.visible && inView(root.position.x, 0.6, root.position.z)) ||
          traffic.some(({ id }) => {
            const p = models[id].employee.focus().position;
            return inView(p.x, p.y + 0.6, p.z);
          }) ||
          plan.trails.some(({ line }) => line.points.some(([x, z]) => inView(x, 0.8, z)))));
    if (visible) {
      // Queue lanes, footprints and effects together on the first town view.
      if (!warmed) {
        renderer.warm?.(scene);
        warmed = true;
      }
      // Path stones arrive after the first seal and are rebuilt on every move.
      if (newLanes) renderer.seal?.(newLanes);
      if (newLot) renderer.seal?.(lot);
      newLanes = newLot = null;
      // Between shadow ticks only the camera needs the current pose.
      const partial = lens && light.needsShadowCasters?.(dirty) === false;
      const tick = !partial && light.due(dirty);
      pending?.(partial ? onScreen : null, tick, tick && !scene.userData.moving && lens?.top < 20 && inShot, focus);
      items = 0;
      updateVisible(scene);
      if (!omitted.length) pending = null;
      for (const root of omitted) root.visible = true;
      drawn.length = items;
      scene.drawn = drawn;
      scene.matrixWorldAutoUpdate = false;
      const hidden = lens && !partial && !scene.userData.moving && !inFrame(frustum);
      if (light.shadows(renderer, scene, dirty, lens, hidden)) return false;
      dirty = false;
    }
    return visible;
  }

  function show(root, visible) {
    if (root.visible !== visible) dirty = true;
    root.visible = visible;
  }
  function update(t, state, preview, defer) {
    pickShop = null;
    omitted.length = 0;
    scene.drawn = null;
    scene.userData.moving = !!preview;
    scene.matrixWorldAutoUpdate = true;
    const layout = cachedLayout(state, layoutKey);
    if (layout !== lastLayout || lastPreview !== preview?.id) {
      reconcile(state, preview);
      lastPreview = preview?.id;
    }
    if (landing) {
      if (models[landing.id]) models[landing.id].placedAt = landing.t;
      landing = null;
    }
    if (layout !== lastLayout) {
      lastLayout = layout;
      plan = streets(state, atWindow);
      measureVillage();
      newLanes = markLanes(plan);
      dirty = true;
    }
    show(community, !preview);
    show(lot, !preview && !!plan.plots.lot);
    if (lot.visible) {
      // A restored workshop never needs its vacant-lot sign. A storage
      // refresh may make it vacant again, so build on first appearance.
      if (!sway) {
        sway = signpost(lot);
        batch(lot, light.material);
        lotParts = register('lot', { root: lot }, true).parts;
        newLot = true;
      }
      const [x, z] = plan.plots.lot.center;
      lot.position.set(x, 0, z);
      sway(t);
    }
    let used = 0, away = 0, uniforms;
    for (const id of buildings) {
      const model = models[id], site = state.sites[id];
      const moving = preview?.id === id;
      const point = moving ? preview.plot : site.plot;
      const { root } = model;
      let { employee } = model;
      if (site?.manager && !employee) {
        const profile = employeeFor(id);
        employee = model.employee = attendant(
          root,
          uniformFor(site.kind, profile, uniforms ??= {}),
          site.kind,
          Number(id.split('-')[1]),
        );
        employee.root.name = profile.name;
        employee.portrait = profile.portrait;
        dirty = true;
      } else if (!site?.manager && employee) {
        employee.release();
        employee = model.employee = null;
        dirty = true;
      }
      if (employee) {
        employee.move(t, site.auto, plan, defer, !preview);
        if (!preview && employee.away) {
          const { x, z } = employee.focus().position;
          // Look a fraction of a stride ahead, using the same heading
          // as the worker's feet. Pedestrians can step aside before
          // someone rounds a corner carrying a bag.
          const yaw = employee.root.rotation.y;
          const lead = employee.striding * 0.12;
          const p = traffic[away++] ??= { radius: 0.438 };
          p.id = id;
          p.x = x + lead * Math.sin(yaw);
          p.z = z + lead * Math.cos(yaw);
        }
      }
      const blocked = moving && (preview.blocked ?? !!obstruction(state, id, point));
      if (blocked !== model.blocked) {
        model.blocked = blocked;
        for (const mesh of model.parts) mesh.material = blocked ? invalid : light.material;
      }
      show(root, !!point);
      if (!point) continue;
      const [x, z] = point;
      if (root.position.x !== x || root.position.z !== z) dirty = true;
      const elapsed = t - model.placedAt;
      // Only simultaneous landings need independent dust particles.
      let bounce = 0;
      if (elapsed >= 0 && elapsed < 0.69) {
        const cloud = (dust[used++] ??= settle(root));
        if (cloud.parent !== root) root.add(cloud);
        cloud.play(elapsed);
        if (elapsed < 0.46) bounce = (1 - elapsed / 0.46) * Math.abs(Math.sin(elapsed * 13));
      }
      if (elapsed < 0.47) scene.userData.moving = true;
      root.position.set(x, moving ? PREVIEW_LIFT : 0.18 * bounce, z);
    }
    // Panel recipes still refer to earlier hires until the entire batch is cut.
    if (uniforms && renderer?.seal) for (const id of buildings) {
      const mesh = models[id].employee?.mesh;
      if (mesh?.geometry.attributes.skinIndex) renderer.seal(mesh);
    }
    while (bursts > used) dust[--bursts].removeFromParent();
    bursts = used;
    // Pedestrians yield to the employees' positions in this frame.
    traffic.length = away;
    const pose = preview ? null : walkers.update(t, state, plan, true, traffic);
    // The town bell remembers when the balance rose, even offscreen.
    models.vault.update(t, workshopState(state, 'vault', preview ? null : walkers.cast));
    function prepareShop(id, model, tick) {
      const { employee } = model;
      const props = workshopState(state, id);
      if (employee) {
        // Resolve a previous tick before moving any props that its
        // hands were gripping. A new tick supersedes that pose.
        if (!tick && employee.mesh.unposed) light.hold(employee.mesh);
        props.service = model.service;
      }
      model.update(t, props);
    }
    function animate(onScreen, tick, inShot, focus) {
      pickShop = onScreen && focus && prepareShop;
      pose?.(onScreen);
      for (const id of buildings) {
        const model = models[id], { root, employee } = model;
        if (id === 'vault' || !root.visible) continue;
        if (onScreen && !employee?.away && !onScreen(root)) continue;
        prepareShop(id, model, tick);
        if (employee?.root.visible) {
          if (onScreen && !employee.away && !onScreen(employee.root, true, root)) continue;
          employee.update(t, treasury, inShot && !employee.away && !inShot(root));
        }
      }
    }
    pending = defer ? animate : null;
    if (!defer) animate();
  }

  function buildingHit(raycaster, forResident = false) {
    const pickable = [];
    for (const id of buildings) {
      const { root, parts } = models[id];
      if (!root.visible) continue;
      // A ray can move beyond the previous follow view before the next
      // frame. Refresh only omitted counters close enough to block it.
      if (pickShop && omitted.length &&
          raycaster.ray.distanceSqToPoint(reach.center.set(root.position.x, 1.95, root.position.z)) <= 7.1 ** 2 &&
          omitted.includes(root)) {
        pickShop(id, models[id]);
        root.updateMatrixWorld();
      }
      for (const mesh of parts) if (mesh.visible && mesh.parent.visible) pickable.push(mesh);
    }
    if (lot.visible) pickable.push(...lotParts);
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
    function consider({ position, scale, visible }, name) {
      if (!visible) return;
      const size = scale.x;
      ankle.copy(position).y += 0.18 * size;
      head.copy(position).y += 0.94 * size;
      if (ray.distanceSqToSegment(ankle, head, nearest) > (0.251 * size) ** 2) return;
      const d = nearest.distanceTo(ray.origin);
      if (d < distance) {
        distance = d;
        selected = name;
      }
    }
    for (const { root, key } of crew) consider(root, key);
    // Workers use shop-local coordinates, including the raised mill floor.
    for (const id of buildings) {
      const { employee, root } = models[id];
      // Reject distant posts before requesting a deferred worker pose.
      if (!employee || (!employee.away && ray.distanceSqToPoint(root.position) > plotReach ** 2)) continue;
      // Workshops only translate and scale uniformly. A sphere about
      // the worker's feet encloses the torso and its tap tolerance.
      const { position, scale } = employee.root;
      ankle.copy(position).multiplyScalar(root.scale.x).add(root.position);
      const radius = 1.2 * scale.x * root.scale.x;
      if (ray.distanceSqToPoint(ankle) <= radius * radius) consider(employee.focus(), 'crew/' + id);
    }
    if (selected && !(buildingHit(raycaster, true)?.distance < distance - 0.166)) return selected;
  }
  return {
    scene,
    models,
    templates,
    residents: walkers.cast,
    get coach() { return walkers.coach; },
    fillPortraits: crewCards(renderer, light, models),
    sleep: walkers.sleep,
    prepare,
    villageBounds,
    drawFollowing,
    fadeRoofs,
    update,
    hit,
    personAt,
    lot,
    portraits(renderer) {
      scene.matrixWorldAutoUpdate = true;
      const showing = community.visible;
      community.visible = false;
      try {
        return portraits(renderer, scene, templates, light);
      } finally {
        community.visible = showing;
        dirty = true;
      }
    },
    land(id, t) {
      if (models[id]) models[id].placedAt = t;
      else landing = { id, t };
      dirty = true;
    },
  };
}
