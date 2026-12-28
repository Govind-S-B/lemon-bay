import { press as courtyardPress } from '../game/objects/press.js';
import { mill as courtyardMill } from './courtyard/mill.js';
import { farm as courtyardFarm } from './courtyard/farm.js';
import { bakery as courtyardBakery } from './courtyard/bakery.js';
import { hall as courtyardHall } from './courtyard/hall.js';
import { press as clayPress } from './clay/press.js';
import { mill as clayMill } from './clay/mill.js';
import { farm as clayFarm } from '../game/objects/farm.js';
import { bakery as clayBakery } from './clay/bakery.js';
import { hall as clayHall } from './clay/hall.js';
import { press as harborPress } from './harbor/press.js';
import { mill as harborMill } from './harbor/mill.js';
import { farm as harborFarm } from './harbor/farm.js';
import { bakery as harborBakery } from '../game/objects/bakery.js';
import { hall as harborHall } from '../game/objects/hall.js';
import { press as tailorPress } from './tailor/press.js';
import { mill as tailorMill } from './tailor/mill.js';
import { farm as tailorFarm } from './tailor/farm.js';
import { bakery as tailorBakery } from './tailor/bakery.js';
import { hall as tailorHall } from './tailor/hall.js';
import { press as terracesPress } from './terraces/press.js';
import { mill as terracesMill } from '../game/objects/mill.js';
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
];
export const trades = ['press', 'mine', 'drill', 'works', 'vault'];
export const headings = ['Lemonade stand', 'Flour mill', 'Berry farm', 'Bakery', 'Town Hall'];
export const letters = 'ABCDE';
export const selected = 'AEBCC';
