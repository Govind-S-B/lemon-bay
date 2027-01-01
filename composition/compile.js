// Authoring code only. The game gets the resulting small tables, never this parser.
export const beat = 12,
  bar = 4 * beat,
  pair = 2 * bar,
  tick = 0.05,
  fill = 48;

function insist(ok, why) {
  if (!ok) throw new Error('Score · ' + why);
}

const pitchClass = 'C C# D D# E F F# G G# A Bb B'.split(' ');

// Normalize two written bars to a single line. Retain ties across the
// barline so the sound engine neither tongues nor bends the second half.
export function parseLine(text, id = 'phrase') {
  const bars = text.split('|'),
    events = [];
  insist(bars.length === 2, id + ' needs two bars');
  let at = 0;
  for (const [i, part] of bars.entries()) {
    for (const token of part.trim().split(/\s+/)) {
      const match = /^(~?)([a-gA-G][#b]?|=|-)(,?)(\d+)$/.exec(token);
      insist(match, id + ' invalid note ' + token);
      const [, optional, name, down, value] = match,
        ticks = +value;
      insist(ticks >= 2 && ticks < fill, id + ' invalid duration ' + token);
      if (name === '=') {
        const last = events.at(-1);
        insist(!optional && !down && last?.midi && last.ticks + ticks < fill, id + ' invalid tie');
        last.ticks += ticks;
      } else {
        const pc = pitchClass.indexOf(name[0].toUpperCase() + name.slice(1));
        const midi = name === '-' ? 0 : 60 + pc + (down ? -12 : name[0] === name[0].toLowerCase() ? 12 : 0);
        insist(
          midi ? pc >= 0 && midi >= 59 && midi <= 76 : !optional && !down,
          id + ' invalid pitch ' + token,
        );
        events.push({ at, midi, ticks, optional: !!optional });
      }
      at += ticks;
    }
    insist(at === (i + 1) * bar, id + ' incomplete or overfull bar ' + (i + 1));
  }
  insist(!events.at(-1).midi && events.at(-1).ticks >= 4, id + ' needs a breath at the join');
  return events;
}

function validateSignature(events, { attacks, intervals }, name) {
  const notes = events.filter((e) => e.midi);
  insist(attacks.length === intervals.length && attacks.length >= 4, 'incomplete identity');
  for (const [i, onset] of attacks.entries()) {
    const n = notes[i];
    insist(
      n && !n.optional && n.at === onset && n.midi - notes[0].midi === intervals[i],
      name + ' loses the signature at attack ' + (i + 1),
    );
  }
}

// Compile a finger pattern to absolute pulses. Keep all the fingers of
// a strum together. A small spread is added at performance time.
function hand(name, strokes) {
  let previous = -1;
  const row = [];
  for (const [at, fingers] of strokes) {
    insist(Number.isInteger(at) && at > previous && at < bar, name + ' attack outside the meter');
    previous = at;
    const digits = [...String(fingers)].map(Number);
    insist(
      digits.every((n) => n >= 0 && n <= 4) && new Set(digits).size === digits.length,
      name + ' unplayable chord',
    );
    for (const finger of digits) row.push(at, finger);
  }
  insist(row.length && !row[0] && !row[1], name + ' needs a bass note on one');
  return row;
}

export function compile({ sections, identity, grammar, grips, patterns }) {
  const labels = sections.map(([name]) => name),
    symbols = Object.keys(grips);
  insist(new Set(labels).size === labels.length, 'duplicate section');
  insist(symbols.length <= fill, 'chord indices collide with optional pitches');
  for (const [name, notes] of Object.entries(grips)) {
    insist(
      notes.length === 5 &&
        notes.every((n) => Number.isInteger(n) && n >= 33 && n <= 72) &&
        notes[0] < notes[1] &&
        notes[1] < notes[2] &&
        notes[2] < notes[3] &&
        notes[4] < notes[1],
      name + ' invalid voicing',
    );
  }
  const hands = Object.entries(patterns).map(([name, strokes]) => hand(name, strokes));
  const phrases = new Map(),
    lines = [];
  for (const [name, ...rows] of sections) {
    insist(rows.length === 4, name + ' needs four phrases');
    for (const [i, row] of rows.entries()) {
      const id = name + '.' + (i + 1);
      const source = typeof row === 'string' ? phrases.get(row)?.source : row;
      insist(source, id + ' missing quotation ' + row);
      const [changes, melody] = source,
        harmony = changes.split(' '),
        events = parseLine(melody, id);
      const ids = harmony.map((c) => symbols.indexOf(c));
      insist(ids.length === 4 && !ids.includes(-1), id + ' needs two valid pairs of chords');
      if (i === 3 && grammar.cadences.includes(name)) {
        const landing = events.filter((e) => e.midi).at(-1);
        insist(
          landing &&
            !landing.optional &&
            landing.midi === identity.home &&
            [1, 3].every((k) => grips[harmony[k]][0] % 12 === identity.home % 12),
          id + ' needs a tonic landing in both readings',
        );
      }
      phrases.set(id, { id, source, harmony, events, index: lines.length });
      lines.push([
        ...ids,
        ...events.flatMap((e) => [e.midi ? e.midi - 48 + (e.optional ? fill : 0) : 0, e.ticks]),
      ]);
    }
  }
  for (const name of [identity.hook, ...identity.returns]) {
    insist(phrases.has(name), 'unknown theme ' + name);
    validateSignature(phrases.get(name).events, identity, name);
  }
  const form = (text, first) => {
    const names = text.split(' ');
    insist(names.length >= 3 && names.length <= 5, 'form must be 24–40 bars');
    insist(
      names.every((name, i) => labels.includes(name) && name !== names[i - 1]),
      'unknown or repeated section in ' + text,
    );
    insist(
      first
        ? names[0] + '.1' === identity.hook && identity.returns.includes(names.at(-1) + '.1')
        : text === grammar.returning || grammar.departures.includes(names[0]),
      'invalid opening or return in ' + text,
    );
    insist(
      names.some((name) => grammar.departures.includes(name)) && grammar.cadences.includes(names.at(-1)),
      'missing departure or resolution in ' + text,
    );
    return names.map((name) => labels.indexOf(name));
  };
  const opening = form(grammar.opening, true);
  // Validate every opening the town can request. The return is invariant.
  const [head, answer, bridge, reprise] = grammar.opening.split(' ');
  insist(
    opening.length === 4 && grammar.dominants.every((name) => symbols.includes(name)),
    'invalid opening or dominant',
  );
  const idleAnswer = labels.indexOf(grammar.idleAnswer),
    busyBridge = labels.indexOf(grammar.busyBridge);
  for (const a of [answer, grammar.idleAnswer])
    for (const b of [bridge, grammar.busyBridge]) form([head, a, b, reprise].join(' '), true);
  // After the opening, five pairs of eight-bar sections can trade places.
  // The director uses the positions to avoid carrying names in the bank.
  insist(
    labels.length === 10 && grammar.episodes.length === 10 && opening[1] === 1 && opening[2] === 2,
    'ten sections, ten episodes and two opening response slots required',
  );
  for (const [i, name] of labels.entries()) {
    const partner = labels[(i + 5) % 10];
    const belongs = (list) => list.includes(name);
    insist(
      belongs(grammar.departures) !== belongs(grammar.cadences) &&
        belongs(grammar.cadences) === grammar.cadences.includes(partner),
      'incompatible exchange between ' + name + ' and ' + partner,
    );
  }
  const sets = grammar.episodes.map((text) => form(text, false));
  const quote = grammar.quote.map((name) => {
    insist(phrases.has(name), 'unknown quotation ' + name);
    return phrases.get(name).index;
  });
  insist(
    quote[0] % 4 === 2 && quote[1] === phrases.get(identity.hook).index,
    'a quoted call must leave room for an answer',
  );
  insist(sets.length > 1 && new Set(sets.map(String)).size === sets.length, 'duplicate or missing forms');
  insist(
    sets.every((a) => sets.every((b) => a.at(-1) !== b[0])),
    'two forms can repeat a section at the join',
  );
  // Shared quotations point to a single canonical line. This makes the
  // recent-phrase check operate on the notes, including borrowed replies.
  const slots = lines.map((row) => lines.findIndex((s) => String(s) === String(row)));
  const answers = [];
  for (const [i, name] of labels.entries()) {
    const replies = grammar.replies[name]?.split(' ');
    insist(replies?.length === 3, name + ' needs three replies');
    answers.push(slots[i * 4]);
    for (const [k, id] of replies.entries()) {
      const phrase = phrases.get(id);
      insist(phrase && phrase.index % 4 === k + 1, 'wrong reply position for ' + name);
      const target = slots[phrase.index];
      insist(target < 4 * Math.max(6, i + 1), 'premature quotation in ' + name);
      if (k === 2)
        insist(
          grammar.cadences.includes(name) === grammar.cadences.includes(id.split('.')[0]),
          'reply changes destination in ' + name,
        );
      answers.push(target);
    }
  }
  const returning = form(grammar.returning, false);
  for (const route of [...sets, returning]) {
    insist(
      route.every((n, k) => !k || n % 5 !== route[k - 1] % 5),
      'adjacent exchange partners',
    );
  }
  // Two reserved slots let the first answer and bridge follow the town
  // as it grows. They are resolved before any subsequent exchange.
  const forms = [...sets, [opening[0], 10, 11, opening[3]], returning];
  const entries = grammar.entries.map((name) => forms.findIndex((s) => s[0] === labels.indexOf(name)));
  const signatures = entries.map((i) => (i < 0 ? null : lines[4 * forms[i][0]].slice(4).join()));
  insist(
    entries.length === 7 &&
      entries.every((i) => i >= 0) &&
      new Set(signatures).size === 7 &&
      entries[0] === sets.length &&
      entries.every((n, i) => n >= sets.length || n < (i < 5 ? 6 : 8)),
    'invalid or repeated entrance',
  );
  // Keep the first reply different as well as the pickup. The first
  // response is played as written when the director enters a village.
  const responses = entries.map((i) => lines[4 * forms[i][0] + 1].slice(4).join());
  insist(new Set(responses).size === entries.length, 'repeated entrance reply');
  return {
    forms,
    entries,
    slots,
    answers,
    labels,
    phrases,
    lines,
    voices: Object.values(grips),
    hands,
    opening,
    sets,
    quote,
    idleAnswer,
    busyBridge,
  };
}
