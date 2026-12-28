import { ids, shops } from './economy.js';

// Only navigation uses line drawings. The other images are made from the
// building, delivery and villager meshes by portraits.js.
const pictures = [
  ids,
  [...shops.map((id) => 'crew-' + id), 'coin'],
  [...shops.map((id) => 'goods-' + id), 'lemon'],
];
const drawings = {
  x: 'M6 6l12 12M18 6 6 18',
  check: 'm4 12 5 5L20 6',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7 7-7-7 7-7',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  pack: 'M4 9v10q0 2 2 2h12q2 0 2-2V9M2 4q0-1 2-1h16q2 0 2 1v4H2zM10 13h4',
  edit: 'm4 15 11-11q2-2 4 0l1 1q2 2 0 4L9 20l-6 1zM13 6l5 5',
  focus:
    'M3 8V5q0-2 2-2h3M16 3h3q2 0 2 2v3M21 16v3q0 2-2 2h-3M8 21H5q-2 0-2-2v-3M16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  map: 'M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15m8-12v15',
  home: 'M2 11 12 3l10 8M5 9v10q0 2 2 2h3v-5q0-2 2-2t2 2v5h3q2 0 2-2V9',
  hand: 'M7 12V6a1.8 1.8 0 0 1 3.6 0v4-6a1.8 1.8 0 0 1 3.6 0v6-5a1.8 1.8 0 0 1 3.6 0v6-3a1.8 1.8 0 0 1 3.6 0v6q0 8-7 8H12c-4 0-6-2-10-9a1.9 1.9 0 0 1 3-2l2 2',
  clock: 'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 7v5l3 2',
  trend: 'm3 17 6-6 4 4 8-9m-6 0h6v6',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4v16l14-8z',
  up: 'm5 16 7-7 7 7',
};

export function icon(name) {
  // The small denomination needs a harder rim than a full-size world coin.
  if (name === 'coin') return '<span aria-hidden="true" class="coin"></span>';
  if (name === 'lemon') return '<span aria-hidden="true" class="crest"></span>';
  for (let i = 0; i < pictures.length; i++) {
    const x = pictures[i].indexOf(name);
    if (x < 0) continue;
    return `<span aria-hidden="true" class="sprite ${['model', 'person', 'goods'][i]} ${name}" style="background-position:${(x * 100) / (ids.length - 1)}% ${i * 50}%"></span>`;
  }
  const path = drawings[name];
  if (!path) throw new Error('Unknown interface glyph ' + name);
  return `<svg aria-hidden="true" viewBox="0 0 24 24" class="icon ${name}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.15"><path d="${path}"/></svg>`;
}
