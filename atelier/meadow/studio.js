import * as T from 'three';
import { WebGLRenderer } from '../../engine.js';
import { sceneRenderer } from '../../scenery/render.js';
import { buildTown, designs } from '../../game/town.js';
import { showcase } from '../showcase.js';
import { bank } from './bank.js';
import { lake } from './lake.js';
import { buildMeadow } from './scene.js';
import { firs } from './firs.js';
import { butterflies } from './butterflies.js';

export const studies = {
  glade: ['Glade', 'Meadow enclosed by forest'],
  summer: ['Summer', 'Windblown grass and wild oats'],
  zephyr: ['Zephyr', 'Fine, silky blades'],
  oats: ['Wild oats', 'Rolled leaves and golden ears'],
  tussocks: ['Tussocks', 'Tall, billowing clumps'],
  orchard: ['Orchard', 'Low fans of green leaves'],
  gouache: ['Gouache', 'Broad painted strokes'],
  velvet: ['Velvet', 'Soft, tufted grass'],
  coast: ['Coast', 'Original waterfront'],
};

export function initialStyle(params, view) {
  const style = params.get('style');
  if (Object.hasOwn(studies, style) || style === 'base') return style;
  // Keep earlier water studies and bookmarks focused on their subject.
  const water = ['water', 'first', 'fish', 'headlands'].some((key) => params.has(key));
  return water || ['lake', 'cove', 'shore', 'bank'].includes(view) ? 'summer' : 'glade';
}

export function village() {
  // Work from a fixed display layout. The scenery viewer never opens a save.
  const { state } = showcase('crew');
  for (const site of Object.values(state.sites)) site.plot = site.plot.map((v) => v + 12);
  return state;
}

export async function builder(style, params) {
  if (style === 'coast') return (await import('../../scenery/index.js')).buildScenery;
  if (!Object.hasOwn(studies, style) && style !== 'base') style = 'summer';
  const dry = style === 'glade';
  const first = !dry && params.has('first');
  const water = params.get('water') || (first ? 'pond' : 'loch');
  const [grass, fish, rocks, hills, waterStyle, woods] = await Promise.all([
    style !== 'base' && import(`./studies/${dry ? 'summer' : style}.js`),
    !dry && params.get('fish') !== '0' && import('./minnows.js'),
    !dry && !first && params.get('headlands') !== '0' && import('./headlands.js'),
    !first && params.get('downs') !== '0' && import('./downs.js'),
    !dry && ['alpine', 'mirror', 'pond'].includes(water) ? import(`./waters/${water}.js`) : {},
    dry && import('./woods.js'),
  ]);
  const study = {
    bank,
    lake,
    ...grass,
    ...fish,
    ...rocks,
    ...hills,
    woods,
    firs: params.get('firs') === '0' ? null : firs,
    butterflies: params.get('wings') === '0' ? null : butterflies,
    sway: params.get('sway') !== '0',
    water: waterStyle,
    first,
  };
  return (scene, renderer) => buildMeadow(scene, renderer, study);
}

// Use independent sets of light maps and immutable geometry for the two
// comparison slots. Only the front canvas is animated.
export async function createStudy(style, params, state, camera, canvas) {
  const construct = await builder(style, params);
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    depth: false,
    alpha: true,
    powerPreference: 'high-performance',
  });
  const scene = new T.Scene();
  scene.background = new T.Color(0x21392d);
  const environment = construct(scene, renderer);
  renderer.warm(scene);
  const town = state && buildTown(environment.light, designs, renderer, null, environment.road);
  town?.update(0, state, null);
  renderer.seal(scene, environment.water, ...(town ? [town.scene] : []));
  const draw = sceneRenderer(renderer, scene, camera, environment, new T.Group(), town);
  canvas.setAttribute('aria-label', (studies[style]?.[0] || 'Turf') + ' · Lemon Bay');
  return {
    style,
    canvas,
    get lost() {
      return renderer.lost;
    },
    resize(width, height) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(width, height);
    },
    render(time, pointers) {
      environment.update(time, camera.top);
      town?.update(time, state, null, true);
      draw(null, pointers > 0, pointers > 1);
    },
    retire() {
      // All the sealed buffers belong to this context. Release them before
      // assembling another study, even on browsers with deferred collection.
      renderer.recover = () => {};
      canvas.remove();
      renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
