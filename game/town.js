import * as T from 'three';
import { smooth } from '../scenery/core.js';
import { catalog, siteProduction, obstruction } from './economy.js';
import { layoutKey, streets } from './routes.js';
import { residents } from './residents.js';
import { attendant, wardrobe } from './objects/person.js';
import { employeeFor } from './art.js';
import { villageView } from './sight.js';
import { lanes } from './lanes.js';
import { workshopLight } from './light.js';
import { portraits, crewCards } from './portraits.js';
import { batch, group } from './objects/kit.js';
import { plot } from './objects/details.js';
import { settle } from './objects/effects.js';
import { press } from './objects/press.js';
import { hall as vault } from './objects/hall.js';
import { signpost } from './objects/lot.js';
import { news, pizza, coffee, market, factory, tower } from './objects/businesses.js';
export const PREVIEW_LIFT = 0.24;
export const designs = { press, news, pizza, coffee, market, factory, tower, vault };

// The shop preview, active models and gallery all use the same normalized
// animation parameters. A full manual till freezes the operating cycle.
export function workshopState(state, id, cast) {
  const site = state.sites[id];
  if (!site) return { level: 1, phase: 0, stock: 0 };
  // A visitor approaching the entrance opens the sliding door. Use the
  // actual stop on this layout, including people who have paused to wave.
  let arrival = 0;
  if (id === 'vault' && cast && site.plot) {
    const [x, z] = site.plot;
    for (const { root } of Object.values(cast)) {
      if (!root.visible) continue;
      const d = Math.hypot(root.position.x - x - 2.26, root.position.z - z + 0.17);
      arrival = Math.max(arrival, 1 - smooth(0.68, 2.34, d));
      if (
        !state.exhibit &&
        Math.abs(root.position.z - z + 0.209) < 0.42 &&
        root.position.x > x &&
        root.position.x < x + 2.6
      )
        arrival = 1;
    }
  }
  if (!state.exhibit) {
    if (id === 'vault') {
      const amount = state.coins > 1e12 ? 1e12 : Number(state.coins);
      return { level: site.level, arrival, phase: 0, stock: amount / (amount + 120) };
    }
    const { period, capacity } = siteProduction(site);
    return {
      level: site.level,
      phase: site.elapsed / period,
      stock: site.till >= capacity ? 1 : Number((site.till * 100000n) / capacity) / 100000,
      staffed: site.auto,
    };
  }
  const { cycle, batch } = state.exhibit[id];
  // The farm measures the distance to the cart in its own model.
  const picker = id === 'drill' && site.plot && cast?.drill?.root.visible ? cast.drill : null;
  return {
    arrival,
    pickerPosition: picker?.root.position,
    pickup: site.auto ? picker?.delivery : undefined,
    level: site.level,
    phase: cycle ? site.elapsed / (cycle * 1000) : 0,
    stock:
      id === 'vault' ? state.coins / (4000 * 2 ** (site.level - 1)) : Math.min(1, site.till / (4 * batch)),
  };
}

// Instances share the uploaded mesh, collision data, grass and baked
// lighting. Copy just the moving joint transforms and effect opacity after
// posing the template at this establishment's own point in the cycle.
function instantiate(template, scene) {
  const motions = [],
    effects = [];
  function copy(node) {
    const target = node.clone(false);
    if (node.isMesh) {
      target.onBeforeRender = node.onBeforeRender;
      // seal() can switch to packed picking after an instance was created.
      target.raycast = function (caster, hits) {
        node.raycast.call(this, caster, hits);
      };
      if (node.material.uniforms?.opacity) {
        const { vertexShader, fragmentShader, uniforms, blending } = node.material;
        target.material = new T.ShaderMaterial({
          vertexShader,
          fragmentShader,
          blending,
          transparent: true,
          depthWrite: false,
          uniforms: { ...uniforms, opacity: { value: uniforms.opacity.value } },
        });
        effects.push([node.material.uniforms.opacity, target.material.uniforms.opacity]);
      }
    }
    if (node.userData.joint || node.material?.uniforms?.opacity) motions.push([node, target]);
    for (const child of node.children) target.add(copy(child));
    return target;
  }
  const root = copy(template.root);
  scene.add(root);
  const dust = settle(root);
  function update(t, props) {
    template.update(t, props);
    for (const [from, to] of motions) {
      to.visible = from.visible;
      to.position.copy(from.position);
      to.quaternion.copy(from.quaternion);
      to.scale.copy(from.scale);
    }
    for (const [from, to] of effects) to.value = from.value;
  }
  function release() {
    root.removeFromParent();
    root.traverse((o) => {
      if (o.material?.uniforms?.opacity) o.material.dispose();
    });
  }
  return { root, update, dust, release };
}

export function buildTown(palette, factories = designs, renderer, exhibit, road) {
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
  const walkers = residents(community, light, road);
  const traffic = [];
  const atWindow = new Map();
  const uniformFor = wardrobe(scene, light.material);
  let lastLayout, plan;
  const models = {},
    templates = {};
  const pickable = [];
  let dirty = true;
  const sphere = new T.Sphere(new T.Vector3(), exhibit ? 4.9 : 7.1);
  function register(id, model, active) {
    const parts = [];
    model.root.traverse((child) => {
      if (child.isMesh && !child.userData.decor && !child.parent.userData.decor) {
        child.userData.site = id;
        parts.push([child, child.material]);
        if (active) pickable.push(child);
      }
    });
    return Object.assign(model, { parts, blocked: false, placedAt: -1 });
  }
  for (const [i, [id, build]] of Object.entries(factories).entries()) {
    const root = group(scene);
    const spec = (exhibit || catalog)[id];
    root.name = spec.title;
    if (id === 'vault') root.userData.vault = true;
    root.scale.setScalar(spec.size / 4);
    plot(root, 317 + i * 424, palette);
    const update = build(root);
    const active = !!exhibit || id === 'vault';
    const dust = active ? settle(root) : null;
    batch(root, light.material);
    const model = register(id, { root, update, dust }, active);
    templates[id] = model;
    if (active) models[id] = model;
    else root.visible = false;
    light.remember(root);
  }
  const treasury = models.vault.root.getObjectByName('Treasury');
  let buildings = Object.entries(models);
  const crew = walkers.crew;
  for (const { root } of crew) light.remember(root, true);
  const lot = group(scene);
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
  let bounds = [lot, ...buildings.map(([, { root }]) => root)];
  let lastPreview, landing;
  function reconcile(state, preview) {
    const wanted = new Map();
    for (const id in state.sites) wanted.set(id, state.sites[id].kind);
    if (preview) wanted.set(preview.id, preview.kind);
    let changed = false;
    for (const [id, model] of buildings) {
      if (wanted.has(id)) continue;
      model.employee?.release();
      model.release();
      delete models[id];
      changed = true;
    }
    for (const [id, kind] of wanted) {
      if (models[id]) continue;
      models[id] = register(id, instantiate(templates[kind], scene), false);
      changed = true;
    }
    if (!changed) return;
    buildings = Object.entries(models);
    bounds = [lot, ...buildings.map(([, { root }]) => root)];
    pickable.length = 0;
    for (const [, model] of buildings) for (const [mesh] of model.parts) pickable.push(mesh);
    lot.traverse((mesh) => {
      if (mesh.userData.site === 'lot') pickable.push(mesh);
    });
    dirty = true;
  }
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
    villageBounds.radius = radius + (exhibit ? 5 : 8);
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
  let pending, newLanes;
  function prepare(renderer, frustum, lens) {
    // A walker can cross an open meadow well away from the permanent
    // lanes. Always consider visible residents in the dynamic drawing pass.
    function inView(x, y, z) {
      sphere.center.set(x, y, z);
      return frustum.intersectsSphere(sphere);
    }
    const coach = walkers.coach?.back.position;
    const visible =
      bounds.some((root) => root.visible && inView(root.position.x, 1.95, root.position.z)) ||
      (community.visible &&
        ((walkers.coach?.root.visible && inView(coach.x, coach.y + 1, coach.z)) ||
          crew.some(({ root }) => root.visible && inView(root.position.x, 0.6, root.position.z)) ||
          buildings.some(([, model]) => {
            if (!model.employee?.away) return false;
            const p = model.employee.focus().position;
            return inView(p.x, p.y + 0.6, p.z);
          }) ||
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
    const layout = layoutKey(state);
    if (!exhibit && (layout !== lastLayout || lastPreview !== preview?.id)) {
      reconcile(state, preview);
      lastPreview = preview?.id;
    }
    if (landing) {
      if (models[landing.id]) models[landing.id].placedAt = landing.t;
      landing = null;
    }
    if (layout !== lastLayout) {
      plan = streets(state, atWindow);
      measureVillage();
      newLanes = markLanes(plan);
      lastLayout = layout;
      dirty = true;
    }
    const showLot = !preview && !!plan.plots.lot;
    if (showLot) {
      if (!sway) openLot();
      const [x, z] = plan.plots.lot.center;
      lot.position.set(x, 0, z);
    }
    if (community.visible === !!preview) dirty = true;
    community.visible = !preview;
    traffic.length = 0;
    if (lot.visible !== showLot) dirty = true;
    lot.visible = showLot;
    if (showLot) sway(t);
    for (const [id, model] of buildings) {
      const site = state.sites[id];
      const moving = preview?.id === id;
      const point = moving ? preview.plot : site.plot;
      const { root } = model;
      if (!exhibit) {
        if (site?.manager && !model.employee) {
          const profile = employeeFor(id);
          model.employee = attendant(
            root,
            uniformFor(site.kind, profile),
            site.kind,
            Number(id.split('-')[1]),
          );
          model.employee.root.name = profile.name;
          model.employee.portrait = profile.portrait;
          dirty = true;
        } else if (!site?.manager && model.employee) {
          model.employee.release();
          model.employee = null;
          dirty = true;
        }
        if (model.employee) {
          model.employee.root.visible = !preview;
          model.service = model.employee.move(t, site.auto, plan);
          if (!preview && model.employee.away) {
            const {
              position: { x, z },
            } = model.employee.focus();
            // Look a fraction of a stride ahead, using the same heading
            // as the worker's feet. Pedestrians can step aside before
            // someone rounds a corner carrying a bag.
            const yaw = model.employee.root.rotation.y;
            const lead = model.employee.striding * 0.12;
            traffic.push({
              x: x + lead * Math.sin(yaw),
              z: z + lead * Math.cos(yaw),
              radius: 0.438,
            });
          }
        }
      }
      const blocked =
        moving &&
        (exhibit
          ? Object.entries(plan.plots).some(
              ([key, box]) =>
                key !== id &&
                key !== 'lot' &&
                point.every((v, i) => Math.abs(v - box.center[i]) < exhibit[id].size / 2 + box.half),
            )
          : !!obstruction(state, id, point));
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
      root.position.set(x, moving ? PREVIEW_LIFT : 0.18 * bounce, z);
    }
    // Pedestrians yield to the employees' positions in this frame.
    const pose = preview ? null : walkers.update(t, state, plan, true, traffic);
    // The town bell remembers when the balance rose, even offscreen.
    models.vault.update(t, workshopState(state, 'vault', preview ? null : walkers.cast));
    function animate() {
      pose?.();
      // The farm needs Viola's posed hand before placing the basket.
      for (const [id, model] of buildings) {
        if (id === 'vault' || !model.root.visible) continue;
        const props = workshopState(state, id, preview ? null : walkers.cast);
        if (model.employee) props.service = model.service;
        model.update(t, props);
        if (model.employee?.root.visible) model.employee.update(t, treasury);
      }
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
    for (const { root } of crew) if (root.visible) consider(root, root.name.toLowerCase());
    // Workers use shop-local coordinates, including the raised mill floor.
    for (const [id, { employee }] of buildings) {
      if (employee) consider(employee.focus(), 'crew/' + id);
    }
    if (selected && !(buildingHit(raycaster, true)?.distance < distance - 0.166)) return selected;
  }
  return {
    scene,
    models,
    templates,
    residents: walkers.cast,
    get coach() { return walkers.coach; },
    fillPortraits: crewCards(renderer, light, models, uniformFor),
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
        return portraits(renderer, scene, templates, light, walkers.cast);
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
