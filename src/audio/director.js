import { lines, sets, opening, quote, idleAnswer, busyBridge } from './music.js';

// Read the town every two bars. Keep the harmonic route and the invitation
// to take the lead for all eight bars, even as the accompaniment changes.
export function director(observer) {
  let i = 0,
    section,
    alt,
    lead,
    last = -1,
    song = opening.slice();
  return ([size, auto, linked, year, mature, depth, memory], live, start, fast) => {
    const color = memory + year;
    // On a restart such as a Rush Hour exit, leave the cut section behind.
    if (start) i = (i + 3) & -4;
    const p = i % 4,
      verse = i >> 2;
    if (!p) {
      if (!song.length) {
        // Step at least one place around the available forms, never a full lap.
        last = (last + 1 + ((color + size) % (depth - 1))) % depth;
        song = sets[last].slice();
      }
      section = song.shift();
      if (verse == 1 && mature && !fast) section = idleAnswer;
      if (verse == 2 && (auto || fast)) section = busyBridge;
      alt = color % 5 > (mature ? 0 : 2) ? 2 : 0;
      // 1–3 invite a picked answer, 4 can give the whole section to guitar.
      // 5 leaves the melody to flute, 6 also lets the accompanist sit out.
      // After any of those longer turns give the flute the next eight bars.
      lead = verse && lead < 4 && color % 7;
    }
    const play = linked && ((lead == 4 && linked > 1) || lead == p + 1),
      beat = (p + color) % 3,
      id = section * 4 + p;
    const patterns =
      !size || (lead == 6 && !live)
        ? [-1, -1]
        : play
          ? [6, 6]
          : auto > p && (live || !mature || p % 2)
            ? [1 + beat, fast ? 2 + beat : 4]
            : [0, size > 1 || beat ? 5 : 0];
    audit: observer?.decision?.({
      i,
      p,
      verse,
      section,
      alt,
      lead,
      last,
      id,
      size,
      auto,
      linked,
      year,
      mature,
      depth,
      memory,
      live,
      fast,
      play,
      patterns,
    });
    i++;
    // The busiest rhythm leaves room for the thumb. A burst of construction
    // admits fills on two of three rhythms, otherwise just the first.
    return [
      lines[play && lead == 4 && id == quote[0] ? quote[1] : id],
      live ? 1 : 0.86,
      patterns,
      alt,
      play,
      beat > fast,
    ];
  };
}
