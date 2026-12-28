import {mill as mine} from './orchard/mill.js';
import {hall as vault} from './orchard/hall.js';
import {bakery as works} from './orchard/bakery.js';
import {farm as drill} from '../game/objects/farm.js';
import {press} from '../game/objects/press.js';
const village={mine,vault,works,drill,press};
import {trades as coast} from './coast.js';
import {trades as alpine} from './alpine.js';
import {trades as meadow} from './meadow.js';
import {trades as river} from './river.js';
export const collections=[
  {name:'Orchard', note:'Clay & slate', buildings:village},
  {name:'Coast', note:'Limewash & blue', buildings:coast},
  {name:'Alpine', note:'Fir & cedar', buildings:alpine},
  {name:'Meadow', note:'Turf & stone', buildings:meadow},
  {name:'Riverside', note:'Tile & paper', buildings:river}
];
export const trades=['press','mine','drill','works','vault'];
export const headings=['Lemonade stand','Flour mill','Berry farm','Bakery','Town Hall'];
export const letters='ABCDE';
