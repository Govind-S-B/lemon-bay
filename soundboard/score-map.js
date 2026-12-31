// The board reads the same written decisions as the runtime.
// An unbranched chain is played as one passage, however long it is.
import { ticks } from '../audio/score.js';
import { lines, routes } from '../audio/music.js';

export const duration = (path) => path.reduce((sum, i) => sum + ticks[i], 0) / 20;
export const passages = [];
for (const i of routes.keys()) {
  if (!i || routes[i - 1].length > 1) passages.push([]);
  passages.at(-1).push(i);
}
export const passageOf = routes.map((_, i) => passages.find((path) => path.includes(i)));
export const seconds = (path) => Number(duration(path).toFixed(2)) + ' s';

export function contour(container, path) {
  // Position every mark in score time. The small variations in the player's
  // timing return to this grid at each dotted line.
  const whole = duration(path) * 20;
  const pct = (n) => (100 * n) / whole + '%';
  const marks = document.createElement('div');
  marks.className = 'notes';
  let cursor = 0;
  for (const i of path) {
    if (cursor) {
      const divider = document.createElement('b');
      divider.style.left = pct(cursor);
      marks.append(divider);
    }
    for (let j = 0; j < lines[i].length; j += 2) {
      const note = lines[i][j],
        length = lines[i][j + 1];
      if (note) {
        const mark = document.createElement('i');
        mark.style.left = pct(cursor);
        mark.style.width = pct(length);
        mark.style.bottom = 6 + (note - 2) * 5.8 + '%';
        marks.append(mark);
      }
      cursor += length;
    }
  }
  const played = marks.cloneNode(true);
  played.classList.add('played');
  container.replaceChildren(marks, played);
}
