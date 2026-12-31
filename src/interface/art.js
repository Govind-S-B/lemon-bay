import { looks } from '../characters/appearance.js';
import { ids } from '../mechanics/economy.js';

// Only navigation uses line drawings. The other images are made from the
// building and villager meshes by portraits.js.
export const faces = ['press', 'mine', 'drill', 'works'];
// Link the roster, the shop panel and the figure on the plot by the
// permanent establishment id. Moving a shop never reassigns its worker.
export const names = `Pip Flint Viola Poppy Ash Rowan Clover Basil Rue Oak Ivy Theo Robin Alder Hazel Leo
Nora Finn Ginger Felix Nico Lina Pearl Elio Milo Rose Sage Iris Jules Maple Coco Hugo
Mina Alfie Cleo Nova Kai Tilly Ollie Mabel Amara Otto Mira Sunny Dax Hana Arlo Esme
Taj Ada Remy Suki Ravi Daisy Zuri Oscar Luna Rafi Ines Louis Eden Asha Zane Bea
Sam Tessa Atlas Noa Anya Luca Indie Koji Selma Ezra Alma Rio Yara Ari Dot Tala`.split(/\s+/);
const family = 'Brook Reed Vale Shore Finch Hill Frost'.split(' ');
export function employeeFor(id) {
  const start = id.indexOf('-') + 1;
  const n = id.slice(start) - 1;
  const first = n % names.length;
  const round = Math.floor(n / names.length);
  // Once the full cast has appeared, stagger surnames across neighbouring shops.
  let name = names[first];
  if (round) name += ' ' + (round > family.length ? round + 1 : family[(first + round) % family.length]);
  const variant = n % looks;
  return { name, face: faces[variant % faces.length], variant, portrait: id.slice(0, start) + variant };
}
const pictures = [...ids, 'crew-mine', 'crew-drill'];
export const columns = Math.ceil(pictures.length / 2);
const sprite = css => `<span aria-hidden="true" class="${css}"></span>`;
const icons = {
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
  gear: 'M10 2h4l.6 2.4 2 .9 2.2-1.2 2 2.1-1.1 2.2.8 2 2.5.6v3l-2.5.6-.8 2 1.1 2.2-2.1 2.1-2.2-1.2-2 .8L14 23h-4l-.6-2.5-2-.8-2.2 1.2-2.1-2.1 1.2-2.2-.8-2L1 14v-3l2.5-.6.8-2-1.2-2.2 2.1-2.1 2.2 1.2 2-.9ZM15.5 12.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  music: 'M10 17V5l11-2v12M10 17a4 3 0 1 1-8 0 4 3 0 1 1 8 0M21 15a4 3 0 1 1-8 0 4 3 0 1 1 8 0',
  code: 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  book: 'M12 6Q8 2 2 4v14q6-2 10 2 4-4 10-2V4q-6-2-10 2v14',
  clock: 'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 7v5l3 2',
  trend: 'm3 17 6-6 4 4 8-9m-6 0h6v6',
  up: 'm5 16 7-7 7 7',
};

// Cache the static markup shared by every panel, holding and perk badge.
for (const name of Object.keys(icons))
  icons[name] = `<svg aria-hidden="true" viewBox="0 0 24 24" class="icon ${name}"><path d="${icons[name]}"/></svg>`;
icons.coin = sprite('coin');
icons.lemon = sprite('crest');
let positions = '';
pictures.forEach((name, i) => {
  const x = (i % columns) * 100 / (columns - 1);
  const kind = i < ids.length ? 'model' : 'person';
  icons[name] = sprite(`sprite ${kind} ${name}`);
  positions += `.sprite.${name}{background-position:${x}% ${i < columns ? 0 : 100}%}`;
});

export function spriteSheet(url) {
  return `.sprite{background-image:url(${url});background-size:${100 * columns}% 200%}` + positions;
}

export function icon(name) {
  if (!Object.hasOwn(icons, name)) throw new Error('Unknown interface glyph ' + name);
  return icons[name];
}
