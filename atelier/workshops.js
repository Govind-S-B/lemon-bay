import { buildTown as assemble } from '../game/town.js';
import { mill as mine } from '../game/objects/mill.js';
import { press } from '../game/objects/press.js';
import { farm as drill } from '../game/objects/farm.js';
import { hall as vault } from '../game/objects/hall.js';
import { bakery as works } from '../game/objects/bakery.js';
import { catalog } from './simulation.js';

export { workshopState } from '../game/town.js';
export const village = { mine, press, drill, vault, works };
export const buildTown = (palette, factories = village, renderer) =>
  assemble(palette, factories, renderer, catalog);
