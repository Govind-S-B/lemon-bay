import { looks } from './actors/appearance.js';
import { ids } from './economy.js';

// Only navigation uses line drawings. The other images are made from the
// building and villager meshes by portraits.js.
export const faces = ['press', 'mine', 'drill', 'works'];
// Link the roster, the shop panel and the figure on the plot by the
// permanent establishment id. Moving a shop never reassigns its worker.
export const names = [
  'Pip',
  'Flint',
  'Viola',
  'Poppy',
  'Ash',
  'Rowan',
  'Clover',
  'Basil',
  'Rue',
  'Oak',
  'Ivy',
  'Theo',
  'Robin',
  'Alder',
  'Hazel',
  'Leo',
  'Nora',
  'Finn',
  'Ginger',
  'Felix',
  'Nico',
  'Lina',
  'Pearl',
  'Elio',
  'Milo',
  'Rose',
  'Sage',
  'Iris',
  'Jules',
  'Maple',
  'Coco',
  'Hugo',
  'Mina',
  'Alfie',
  'Cleo',
  'Nova',
  'Kai',
  'Tilly',
  'Ollie',
  'Mabel',
  'Amara',
  'Otto',
  'Mira',
  'Sunny',
  'Dax',
  'Hana',
  'Arlo',
  'Esme',
  'Taj',
  'Ada',
  'Remy',
  'Suki',
  'Ravi',
  'Daisy',
  'Zuri',
  'Oscar',
  'Luna',
  'Rafi',
  'Ines',
  'Louis',
  'Eden',
  'Asha',
  'Zane',
  'Bea',
  'Sam',
  'Tessa',
  'Atlas',
  'Noa',
  'Anya',
  'Luca',
  'Indie',
  'Koji',
  'Selma',
  'Ezra',
  'Alma',
  'Rio',
  'Yara',
  'Ari',
  'Dot',
  'Tala',
];
const family = ['Brook', 'Reed', 'Vale', 'Shore', 'Finch', 'Hill', 'Frost'];
export function employeeFor(id) {
  const n = Number(id.split('-')[1]) - 1;
  const first = n % names.length;
  const round = Math.floor(n / names.length);
  // Once the full cast has appeared, stagger surnames across neighbouring shops.
  const last = round > family.length ? round + 1 : family[(first + round) % family.length];
  const name = names[first] + (round ? ' ' + last : '');
  const variant = n % looks;
  return { name, face: faces[variant % faces.length], variant, portrait: id.split('-')[0] + '-' + variant };
}
const pictures = [ids, faces.map((id) => 'crew-' + id)];
const drawings = {
  sparkle: 'M9 3Q10 11 17 12Q10 13 9 21Q8 13 1 12Q8 11 9 3ZM19 1Q19.5 5 23 5.5Q19.5 6 19 10Q18.5 6 15 5.5Q18.5 5 19 1ZM18 15Q18.5 18 21 18.5Q18.5 19 18 22Q17.5 19 15 18.5Q17.5 18 18 15Z',
  x: 'M6 6l12 12M18 6 6 18',
  check: 'm4 12 5 5L20 6',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7 7-7-7 7-7',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  demolish: 'M3 6h18M9 6V3h6v3M5 6l1 14q0 1 2 1h8q2 0 2-1l1-14M10 10v7m4-7v7',
  hire: 'M15 8a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0M2 21c0-8 12-9 15-4M20 11v6m-3-3h6',
  focus:
    'M3 8V5q0-2 2-2h3M16 3h3q2 0 2 2v3M21 16v3q0 2-2 2h-3M8 21H5q-2 0-2-2v-3M16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  map: 'M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15m8-12v15',
  home: 'M2 11 12 3l10 8M5 9v10q0 2 2 2h3v-5q0-2 2-2t2 2v5h3q2 0 2-2V9',
  hand: 'M7 12V6a1.8 1.8 0 0 1 3.6 0v4-6a1.8 1.8 0 0 1 3.6 0v6-5a1.8 1.8 0 0 1 3.6 0v6-3a1.8 1.8 0 0 1 3.6 0v6q0 8-7 8H12c-4 0-6-2-10-9a1.9 1.9 0 0 1 3-2l2 2',
  clock: 'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 7v5l3 2',
  trend: 'm3 17 6-6 4 4 8-9m-6 0h6v6',
  up: 'm5 16 7-7 7 7',
};

export function icon(name) {
  // Static HUD coins and flying deposits share the same tilted model.
  if (name === 'coin') return '<span aria-hidden="true" class="coin"></span>';
  if (name === 'lemon') return '<span aria-hidden="true" class="crest"></span>';
  for (let i = 0; i < pictures.length; i++) {
    const x = pictures[i].indexOf(name);
    if (x < 0) continue;
    return `<span aria-hidden="true" class="sprite ${['model', 'person'][i]} ${name}" style="background-position:${(x * 100) / (ids.length - 1)}% ${i * 100}%"></span>`;
  }
  const path = drawings[name];
  if (!path) throw new Error('Unknown interface glyph ' + name);
  return `<svg aria-hidden="true" viewBox="0 0 24 24" class="icon ${name}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.15"><path d="${path}"/></svg>`;
}
