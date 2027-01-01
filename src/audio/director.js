import { lines, slots, sets, entries, quoteFrom, quoteTo, idleAnswer, busyBridge, answers } from './music.js';

// A memory belongs to a particular village. It travels outside game
// snapshots so replaying an action cannot rewind the listening history.
export function director(hash, observer) {
  // heard counts scheduled two-bar passages. door is the last entrance.
  // stamp stores 31 persistent choices. Keys, exchanges and replies read
  // overlapping bits so a new reading leaves most of the town familiar.
  let cache;
  let original;
  let key, heard, door, stamp, recent, i, section, alt, lead, last, song, shadow, shift;
  return ([[size, auto, linked, year, mature], village], live, start, fast) => {
    const store = 'bay.' + village;
    if (store !== key) {
      key = store;
      i = heard = door = lead = 0;
      stamp = parseInt(village, 16) >>> 1;
      recent = [];
      song = null;
      try {
        audit: if (observer) cache = observer.storage;
        cache ||= localStorage;
        const saved = cache[key];
        if (saved) [heard, door, stamp] = (saved + ',0,0').split(',').map((n) => n >>> 0);
        else if (size) heard = cache.bayPairs >>> 0;
      } catch {}
    }
    // A Rush exit starts a new section. Keep the rest of the form intact.
    if (start) i = 0;
    const p = i % 4,
      verse = i >> 2,
      n = heard >> 2;
    const memory = (1e9 * hash(n, n + (heard % 4) + stamp)) | 0;
    const color = memory + year;
    const depth = Math.min(10, 6 + ((heard / 1500) | 0));
    if (!p) {
      if (!song || !song.length) {
        if (!song) {
          // Only two places can skip ahead without repeating a reply.
          if (heard) door = (door + 1 + (door % 4 ? 0 : color % 2)) % (depth >= 8 ? 7 : 5);
          last = entries[door];
        } else {
          last = (last + 1 + ((color + size) % (depth - 1))) % depth;
          // Change one stored choice after the cadence. Earlier turns
          // survive even when two towns eventually reach the same size.
          stamp ^= 1 << (color + auto + linked) % 31;
        }
        song = sets[last].slice();
        shift = depth < 10 ? 0 : -((stamp >> 29) % 3);
      }
      section = song.shift();
      if (section == 10) section = mature && !fast ? idleAnswer : 1;
      if (section == 11) section = auto || fast ? busyBridge : 2;
      audit: original = section;
      // Swap entire eight-bar sections only with a partner that leads
      // to the same destination. Open one pair at 8, 32, 128, 512, 2048 h.
      const role = section % 5;
      if (i && heard >= 6000 << (2 * role) && (stamp >> role) & 1) section = (section + 5) % 10;
      alt = color % 5 > (mature ? 0 : 2) ? 2 : 0;
      lead = heard && lead < 4 && color % 7;
      // The caller stays familiar for a while. The replies can change sooner.
      shadow = ((stamp >> (section * 3)) ^ (1 << color % 4)) << 1;
      try {
        cache[key] = [heard + 1, door, stamp].join();
      } catch {}
    }
    const play = linked && ((lead == 4 && linked > 1) || lead == p + 1),
      beat = (p + color) % 3,
      id = section * 4 + p;
    const patterns =
      !size || (lead == 6 && !live && (mature || p < 2))
        ? [-1, -1]
        : play
          ? [6, 6]
          : auto > p && (live || !mature || p % 2)
            ? [1 + beat, fast ? 2 + beat : 4]
            : [0, beat ? 5 : size > 1 ? -1 : 0];
    // Give the arrival its own written answer. In later sections avoid
    // the most recent reply even when a different form borrows it.
    const a = slots[id],
      b = answers[id];
    const previous = recent[p];
    const index = (recent[p] =
      play && lead == 4 && id == quoteFrom
        ? quoteTo
        : heard >= 16 && i != 1 && (previous == a || (previous != b && (shadow >> p) & 1))
          ? b
          : a);
    // Drop the entire lead line for two bars and keep the thumb moving.
    const rest = p == 1 && size && lead == 5;
    audit: observer?.decision?.({
      i,
      p,
      verse,
      section,
      original,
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
      heard,
      door,
      stamp,
      shadow,
      shift,
      index,
      rest,
      previous,
      avoided:
        index !== quoteTo && heard >= 16 && i !== 1 && a !== b && previous === ((shadow >> p) & 1 ? b : a),
    });
    i++;
    heard++;
    return [
      rest ? lines[index].slice(0, 4) : lines[index],
      live ? 1 : 0.86,
      patterns,
      alt,
      play,
      beat > fast,
      shift,
    ];
  };
}
