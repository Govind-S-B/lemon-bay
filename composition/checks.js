import { walk, work, written, seconds, phrases } from './inspect.js';
import { lines, hands, sets, voices } from '../src/audio/music.js';
import { simulate, fixed } from './sessions.js';
import { fill } from './compile.js';

const round = (n) => +n.toFixed(3);
const catalog = (rows) => new Set(rows).size;
// Canonicalize attacks, not symbols. Two adjacent rests and a single
// longer rest produce exactly the same next onset in the score.
const variant = lines.map((line) =>
  [false, true].map((plain) => {
    const events = [];
    let at = 0;
    for (let i = 4; i < line.length; i += 2) {
      const code = line[i],
        ticks = line[i + 1];
      if (code && !(plain && code >= fill)) events.push(at, code % fill, ticks);
      at += ticks;
    }
    return events.join('.');
  }),
);
const readings = [...new Set(variant.flat())];
// Compare register changes in the written melody. An octave transfer to
// the other player is deliberate, and is measured separately below.
const contours = readings.map((key) => {
  const pitches = key
    .split('.')
    .map(Number)
    .filter((_, i) => i % 3 === 1)
    .map((p) => p + 48);
  const intervals = pitches.slice(1).map((p, i) => p - pitches[i]);
  return {
    start: pitches[0],
    end: pitches.at(-1),
    peak: Math.max(...pitches),
    up: Math.max(0, ...intervals),
    down: Math.max(0, ...intervals.map((v) => -v)),
  };
});
const backing = new Map();
// Two grips can differ only on a string the guitarist doesn't pluck.
// Ignore that difference, variations in air noise and humanized timing.
const strokes = voices.map((grip) =>
  hands.map((pattern) => {
    const key = pattern.map((n, i) => (i % 2 ? grip[n] : n)).join('.');
    if (!backing.has(key)) backing.set(key, backing.size);
    return backing.get(key);
  }),
);

export function repeated(tokens, limit, duration = seconds) {
  // Best non-overlapping repeated window over the entire run. Compare actual
  // decisions rather than noise, vibrato or absolute time, all of which drift.
  const rows = new Map(),
    values = tokens
      .map((key) => {
        if (!rows.has(key)) rows.set(key, String.fromCharCode(0x100 + rows.size));
        return rows.get(key);
      })
      .join('');
  function find(n) {
    const first = new Map();
    for (let i = 0; i + n <= values.length; i++) {
      const key = values.slice(i, i + n),
        from = first.get(key);
      if (from === undefined) first.set(key, i);
      else if (from + n <= i) return [from, i];
    }
  }
  let low = 0,
    high = Math.min(limit, Math.floor(tokens.length / 2)) + 1;
  while (low + 1 < high) {
    const n = (low + high) >> 1;
    if (find(n)) low = n;
    else high = n;
  }
  return {
    pairs: low,
    seconds: round(low * duration),
    atLeast: low === limit,
    at: low ? find(low).map((i) => round(i * duration)) : [],
  };
}

export function audit(events, count, { extended = false, age = 0 } = {}) {
  const seen = new Set(),
    slots = new Set(),
    arrangements = new Map(),
    heard = [],
    sections = [],
    tunes = [],
    visits = new Map(),
    theme = [],
    out = [],
    leads = new Set(),
    between = [],
    articulations = new Set();
  let initial,
    first,
    early,
    prior,
    previousSection,
    amount = 0,
    used = 0,
    allFlute = 0,
    solo = 0,
    discarded = 0,
    repeatedRun = 0;
  let priorPitch, priorPlayer;
  const range = { highest: 0, up: 0, down: 0, transfer: 0 };
  walk(
    events,
    count,
    ({ time, args, plan, index }) => {
      const { i, p, alt, section, play, last, id } = plan;
      const melody = written[index],
        pitches = readings.indexOf(variant[index][+!!args[5]]);
      if (pitches < 0) throw Error('Unclassified melody');
      const part = contours[pitches],
        step = priorPitch === undefined ? 0 : part.start - priorPitch;
      range.highest = Math.max(range.highest, part.peak);
      range.up = Math.max(range.up, part.up, step);
      range.down = Math.max(range.down, part.down, -step);
      if (priorPitch !== undefined && priorPlayer !== !!play)
        range.transfer = Math.max(range.transfer, Math.abs(step + (play ? -12 : 12)));
      // A fifth is the outer limit for an ascent in this tune. Sail.4
      // deliberately drops a major sixth after a breath, then climbs back.
      if (Math.max(step, part.up) > 7 || Math.max(-step, part.down) > 9)
        out.push([time, 'large melodic leap', phrases[index].id]);
      priorPitch = part.end;
      priorPlayer = !!play;
      if (!p && last >= 0 && last >= plan.depth) out.push([time, 'locked form']);
      if (play && !plan.linked) out.push([time, 'unearned solo']);
      if (time >= 120 && early == null) early = seen.size;
      if (seen.has(melody)) first ??= time;
      seen.add(melody);
      slots.add(id);
      if (i === 0) initial = melody;
      if (melody === initial) {
        if (theme.length) between.push(round(time - theme.at(-1)));
        theme.push(time);
      }
      if (!p) {
        if (section === previousSection) out.push([time, 'adjacent identical sections']);
        if (
          previousSection != null &&
          work.labels[previousSection] === 'Home' &&
          work.labels[section] === 'Stall'
        )
          out.push([time, 'back-to-back refrains']);
        previousSection = section;
        sections.push(section);
        visits.set(last, (visits.get(last) || 0) + 1);
      } else if (section !== previousSection) out.push([time, 'interrupted thought']);
      if (index !== id && (p !== 2 || !play)) out.push([time, 'unprepared quotation']);
      if (args[2][0] < 0) solo++;
      if (play) used++;
      // Count actual accompaniment. If the player rests, a silent change
      // in the chord chart cannot turn a repeated line into a new one.
      const key = [
        pitches,
        +!!play,
        ...args[2].map((n, j) => (n < 0 ? -1 : strokes[args[0][alt + j]][n])),
      ].join('/');
      if (prior === key) repeatedRun++;
      prior = key;
      if (!arrangements.has(key)) arrangements.set(key, time);
      if (time < 120) {
        if (!play) allFlute++;
        amount++;
      }
      if (extended) {
        heard.push(key);
        tunes.push(pitches);
        leads.add(pitches);
        articulations.add(args[2].join('/'));
      }
      if (args[2].some((x) => !Number.isInteger(x) || x < -1 || x >= hands.length)) discarded++;
    },
    age,
  );
  const brief = {
    length: round(count * seconds),
    range,
    first,
    opening: theme[1],
    early: early ?? seen.size,
    written: seen.size,
    scoreSlots: slots.size,
    arrangements: arrangements.size,
    maxGap: Math.max(0, ...between),
    consecutive: repeatedRun,
    fluteOnly: solo,
    guitar: used,
    fluteFirst120: allFlute,
    phrasesFirst120: amount,
    invalid: discarded + out.length,
  };
  if (!extended) return brief;
  return {
    ...brief,
    issues: out.slice(0, 20),
    unvisited: phrases.filter((q) => !slots.has(q.index)).map((q) => q.id),
    unexploredForms: sets.flatMap((_, i) => (visits.has(i) ? [] : [i])),
    usedSections: Object.fromEntries(visits),
    lastNewArrangement: [...arrangements.values()].at(-1),
    distinctReadings: leads.size,
    picking: articulations.size,
    longestRepeat: repeated(heard, 500),
    longestMelody: repeated(tunes, 500),
    longestSectionRun: repeated(sections, 200, 4 * seconds),
    recall: theme.slice(0, 12),
    firstMinute: heard.slice(0, 13),
  };
}

function quantiles(rows, field) {
  const sorted = rows
    .map((s) => s[field])
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const q = (f) => sorted[Math.floor(f * (sorted.length - 1))];
  return { observed: sorted.length, p10: q(0.1), median: q(0.5), p90: q(0.9) };
}
export function batch(n = 1000) {
  const runs = Array.from({ length: n }, (_, i) => audit(simulate(600, 32753 * i + 1820003), 125));
  const metrics = Object.fromEntries(
    ['first', 'opening', 'early', 'maxGap', 'arrangements', 'guitar', 'fluteOnly', 'invalid'].map((k) => [
      k,
      quantiles(runs, k),
    ]),
  );
  return { runs: n, slots: lines.length, melodies: catalog(written), readings: readings.length, metrics };
}
export function longevity(seed = 7) {
  const n = 75000;
  const town = simulate(360000, seed);
  const one = (events) => audit(events, n, { extended: true });
  return {
    end: town.at(-1),
    developing: one(town),
    mature: one(fixed('mature', 360000)),
    stand: one(fixed('stand', 360000)),
  };
}
