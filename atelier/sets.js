import { village } from '../game/town.js';
import { act, capacity, catalog, newCompany, shops } from '../game/economy.js';
import { press as courtyardPress } from './courtyard/press.js';
import { mill as courtyardMill } from './courtyard/mill.js';
import { farm as courtyardFarm } from './courtyard/farm.js';
import { bakery as courtyardBakery } from './courtyard/bakery.js';
import { hall as courtyardHall } from './courtyard/hall.js';
import { press as clayPress } from './clay/press.js';
import { mill as clayMill } from './clay/mill.js';
import { farm as clayFarm } from './clay/farm.js';
import { bakery as clayBakery } from './clay/bakery.js';
import { hall as clayHall } from './clay/hall.js';
import { press as harborPress } from './harbor/press.js';
import { mill as harborMill } from './harbor/mill.js';
import { farm as harborFarm } from './harbor/farm.js';
import { bakery as harborBakery } from './harbor/bakery.js';
import { hall as harborHall } from './harbor/hall.js';
import { press as tailorPress } from './tailor/press.js';
import { mill as tailorMill } from './tailor/mill.js';
import { farm as tailorFarm } from './tailor/farm.js';
import { bakery as tailorBakery } from './tailor/bakery.js';
import { hall as tailorHall } from './tailor/hall.js';
import { press as terracesPress } from './terraces/press.js';
import { mill as terracesMill } from './terraces/mill.js';
import { farm as terracesFarm } from './terraces/farm.js';
import { bakery as terracesBakery } from './terraces/bakery.js';
import { hall as terracesHall } from './terraces/hall.js';

export const collections = [
  {
    name: 'Courtyard',
    note: 'Light & gardens',
    buildings: {
      press: courtyardPress,
      mine: courtyardMill,
      drill: courtyardFarm,
      works: courtyardBakery,
      vault: courtyardHall,
    },
  },
  {
    name: 'Clay',
    note: 'Carved silhouettes',
    buildings: { press: clayPress, mine: clayMill, drill: clayFarm, works: clayBakery, vault: clayHall },
  },
  {
    name: 'Harbor',
    note: 'Open workshops',
    buildings: {
      press: harborPress,
      mine: harborMill,
      drill: harborFarm,
      works: harborBakery,
      vault: harborHall,
    },
  },
  {
    name: 'Tailor',
    note: 'Crew colors',
    buildings: {
      press: tailorPress,
      mine: tailorMill,
      drill: tailorFarm,
      works: tailorBakery,
      vault: tailorHall,
    },
  },
  {
    name: 'Terraces',
    note: 'Orchard & tile',
    buildings: {
      press: terracesPress,
      mine: terracesMill,
      drill: terracesFarm,
      works: terracesBakery,
      vault: terracesHall,
    },
  },
  { name: 'Sketchbook', note: 'Slate & clay', buildings: village },
];
export const trades = ['press', 'mine', 'drill', 'works', 'vault'];
export const headings = ['Lemonade stand', 'Flour mill', 'Berry farm', 'Bakery', 'Town Hall'];
export const letters = 'ABCDEF';
export const selected = 'FFFFF';
export const checkpoint = 'AEBCC';

// Stage every style at the same forest edge. The plots, paths, and
// workers belong to a temporary company independent of the saved town.
export function galleryCompany() {
  const demo = newCompany(0);
  act(demo, 'place', 'works', catalog.works.plot);
  // Move the entire starter diamond two rows closer to the trees.
  for (const site of Object.values(demo.sites)) {
    site.plot[0] -= 1;
    site.plot[1] -= 2;
  }
  for (const id of shops) {
    demo.coins = capacity(demo);
    if (!demo.sites[id].manager) act(demo, 'hire', id);
  }
  // Start full so the viewer sees the shops build up stock.
  demo.coins = capacity(demo);
  return demo;
}

// Addresses use the gallery's reading order. Bake and light the models in
// town order so mixing styles never changes the ground or the shadow atlas.
export function buildingsFor(code) {
  if (code?.length !== trades.length || [...code].some((c) => !letters.includes(c))) return village;
  return Object.fromEntries(
    Object.keys(village).map((id) => {
      const row = letters.indexOf(code[trades.indexOf(id)]);
      return [id, collections[row].buildings[id]];
    }),
  );
}
