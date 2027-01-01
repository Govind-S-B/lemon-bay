// Run the real director. The production build drops all audit: statements.
// A slot is a place in the score. The same written melody can occupy several slots.
import { compile, fill, pair, tick } from './compile.js';
import { director } from '../src/audio/director.js';
import { score } from '../src/audio/score.js';
import { lines, hands } from '../src/audio/music.js';
import { reader } from './sessions.js';
import { hash } from '../src/scenery/noise.js';

export const work = compile(score),
  voices = work.voices,
  phrases = [...work.phrases.values()];
export const seconds = pair * tick;
export const noteName = (n) => 'C C♯ D E♭ E F F♯ G G♯ A B♭ B'.split(' ')[n % 12] + (Math.floor(n / 12) - 1);
const signature = (row) => row.slice(4).join('.');
export const written = lines.map((row) => lines.findIndex((a) => signature(a) === signature(row)));
const names = Object.keys(score.grips),
  handNames = Object.keys(score.patterns);
const elapsed = (n) => +(n * seconds).toFixed(3);

// Age is the offset into one performance. Run the same economic events
// and every preceding bar, with an isolated notebook instead of browser storage.
// A caller can reuse the notebook in another walk to study return visits.
export function walk(events, count, visit, age = 0, { storage = {}, village } = {}) {
  let plan;
  const get = reader(events, village);
  const next = director(hash, {
    storage,
    decision(d) {
      plan = d;
    },
  });
  for (let i = 0; i < count + age; i++) {
    const absolute = elapsed(i),
      inputs = get(absolute);
    const args = next(inputs.state, inputs.live, !i, inputs.fast);
    if (i < age) continue;
    if (age && inputs.events.length)
      inputs.events = inputs.events.map((e) => ({ ...e, time: e.time - elapsed(age) }));
    visit({ time: elapsed(i - age), absolute, inputs, plan, args, index: plan.index });
  }
}

const spelling = 'C Db D Eb E F Gb G Ab A Bb B'.split(' ');
const roots = 'C C# D D# E F F# G G# A Bb B'.split(' ');
const chordName = (id, offset) =>
  offset
    ? names[id].replace(
        /(^|\/)([A-G][#b]?)/g,
        (_, bass, pitch) => bass + spelling[(roots.indexOf(pitch) + offset + 12) % 12],
      )
    : names[id];

// Describe the chart separately from the sounding voicing. A semitone
// against an unplayed string is useful to see, but need not be audible.
function intervalClass(pitch, grip) {
  // Include the alternate bass. It often supplies the omitted fifth of
  // a ninth chord, as in the A over the opening D6/9.
  const classes = grip.map((n) => (pitch - n + 120) % 12);
  if (classes.includes(0)) return 'chord';
  return classes.some((n) => n === 1 || n === 11) ? 'semitone' : 'colour';
}

export function attacks([line, level, patterns, alt, guitar, plain, shift = 0]) {
  let at = 0,
    previous;
  const melody = [],
    accompaniment = [];
  for (let j = 4; j < line.length; j += 2) {
    const code = line[j],
      pitch = code >= fill ? (plain ? 0 : code - fill) : code;
    if (pitch) {
      const midi = pitch + 48,
        length = line[j + 1];
      const note = midi + shift - (guitar ? 12 : 0),
        spans = [];
      for (let t = at; t < at + length; ) {
        const bar = Math.floor(t / 48),
          chord = line[alt + bar];
        const ticks = Math.min(at + length, (bar + 1) * 48) - t;
        spans.push({
          at: t,
          ticks,
          chord: chordName(chord, shift),
          against: intervalClass(midi, voices[chord]),
        });
        t += ticks;
      }
      melody.push({
        at,
        ticks: length,
        midi: note,
        pitch: midi + shift,
        note: noteName(note),
        leap: previous ? midi - previous : 0,
        spans,
        against: spans[0].against,
        fill: code >= fill,
      });
      previous = midi;
    }
    at += line[j + 1];
  }
  for (const [bar, id] of patterns.entries()) {
    const pattern = hands[id] || [],
      grip = voices[line[alt + bar]];
    for (let j = 0; j < pattern.length; j += 2) {
      const finger = pattern[j + 1],
        midi = grip[finger] + shift;
      accompaniment.push({
        midi,
        at: 48 * bar + pattern[j],
        ticks: finger % 4 ? 16 : 24,
        note: noteName(midi),
      });
    }
  }
  // Mark stepwise resolutions. Leave an open question at a breath rather
  // than claiming that a later chord resolved this note by intention.
  for (const [index, note] of melody.entries()) {
    // Overlap on the grid, before the performance spread and room tail.
    // Report both voices even when both pitches belong to the chord.
    note.friction = accompaniment.flatMap((other) => {
      const gap = Math.abs(note.midi - other.midi);
      if (![1, 11].includes(gap % 12)) return [];
      const at = Math.max(note.at, other.at);
      const ticks = Math.min(note.at + note.ticks, other.at + other.ticks) - at;
      return ticks > 0 ? [{ at, ticks, with: other.note, semitones: gap }] : [];
    });
    const next = melody[index + 1];
    if (
      note.spans.at(-1).against !== 'chord' &&
      next &&
      note.at + note.ticks === next.at &&
      next.against === 'chord' &&
      next.leap &&
      Math.abs(next.leap) <= 2
    )
      note.resolves = next.note;
  }
  return { melody, accompaniment };
}

export function decisions(events, count = 125, age = 0, options) {
  let lastThemeAppearance = null,
    prior,
    priorLead,
    priorNote;
  const notes = [];
  walk(
    events,
    count,
    ({ time, absolute, inputs, plan, args, index }) => {
      const { melody, accompaniment } = attacks(args);
      const { id, p, alt, year, section, play, last, live, fast, mature, shift, rest } = plan;
      const exchanged = work.slots[id] !== index;
      const phrase = phrases[exchanged ? index : id].id,
        pattern = args[2].map((x) => handNames[x] || 'rest');
      const chords = args[0].slice(alt, alt + 2).map((n) => chordName(n, shift));
      const call = !rest && written[index] === written[0],
        cadence = score.grammar.cadences.includes(work.labels[section]) && p === 3;
      // Descriptive harmonic proxy only. No assertion about a listener's emotions.
      const spans = melody.flatMap((n) => n.spans);
      const rub =
        spans.reduce(
          (a, m) => a + m.ticks * (m.against === 'semitone' ? 1 : m.against === 'colour' ? 0.45 : 0),
          0,
        ) / pair;
      const dominant =
        args[0].slice(alt, alt + 2).filter((n) => score.grammar.dominants.includes(names[n])).length / 2;
      const pickup = melody.slice(0, 6).map((n) => n.pitch - melody[0].pitch);
      const first = melody[0],
        repeat = melody[2];
      const response =
        first &&
        repeat &&
        melody[3] &&
        first.pitch === repeat.pitch &&
        melody[1].pitch === melody[3].pitch &&
        melody[1].pitch > first.pitch;
      const recall = response ? +(tick * (repeat.at - first.at)).toFixed(3) : null;
      const join = priorNote && first ? first.midi - priorNote.midi : null;
      priorNote = melody.at(-1);
      const leaps = melody.map((m) => Math.abs(m.leap));
      const tension = +(0.55 * rub + 0.3 * dominant + 0.15 * Math.min(1, Math.max(0, ...leaps) / 9)).toFixed(
        3,
      );
      let reason = 'complete_section';
      if (!plan.heard) reason = 'introduce_call';
      else if (!absolute) reason = 'return_visit';
      else if (rest) reason = 'leave_room_for_thumb';
      else if (exchanged && call) reason = 'quote_call_in_solo';
      else if (plan.avoided) reason = 'rest_recent_answer';
      else if (exchanged) reason = 'alternate_reply';
      else if (call && play) reason = 'guitar_recalls_call';
      else if (call) reason = priorLead ? 'return_after_guitar' : 'restate_call';
      else if (play && !priorLead) reason = 'linked_shops_trade';
      else if (cadence) reason = 'resolve_to_tonic';
      else if (!p)
        reason = score.grammar.departures.includes(work.labels[section]) ? 'depart_from_tonic' : 'new_answer';
      notes.push({
        time,
        absolute,
        section: work.labels[section],
        phrase,
        slot: phrases[id].id,
        theme: call ? 'stall_call' : work.labels[section],
        transformation: [
          rest ? 'guitar_interlude' : play ? 'octave_down' : 'flute',
          ...(shift ? ['transpose_' + shift] : []),
          alt ? 'reharmonized' : 'first_changes',
          args[5] ? 'omit_fills' : 'written_fills',
        ],
        harmony: chords,
        tension,
        instrument: rest || play ? 'guitar' : 'flute',
        reason,
        lastThemeAppearance,
        prior,
        pattern,
        gain: args[1],
        cadence,
        melody,
        accompaniment,
        gesture: { pickup, repetitionSeconds: recall, entryInterval: join },
        arrangement: rest
          ? 'guitar_interlude'
          : !args[2].some((n) => n >= 0)
            ? 'unaccompanied_flute'
            : play
              ? 'picked_answer'
              : fast
                ? 'expanding'
                : live
                  ? 'attentive'
                  : mature
                    ? 'idle_mature'
                    : 'steady',
        selection: {
          form: [...score.grammar.episodes, score.grammar.opening, score.grammar.returning][last],
          entrance: score.grammar.entries[plan.door],
          heard: plan.heard,
          stamp: plan.stamp,
          key: chordName(0, shift).replace('6/9', ''),
          previousChoice: plan.previous,
          alternate: phrases[work.answers[id]].id,
          rest: !!rest,
          sectionIndex: section,
          exchange: section === plan.original ? null : work.labels[plan.original],
          history: plan.memory,
        },
        voiceLeading: voices[args[0][alt + 1]].slice(0, 4).map((n, i) => n - voices[args[0][alt]][i]),
        cause: {
          episode: last,
          sequence: plan.verse,
          position: p,
          leadOpportunity: plan.lead,
          year,
          mature,
          live,
          fast,
          library: plan.depth,
          automaticPhrases: plan.auto,
          connected: plan.linked,
        },
        town: inputs.town,
        events: inputs.events,
        index,
        args,
      });
      prior = phrase;
      priorLead = play;
      if (call) lastThemeAppearance = time;
    },
    age,
    options,
  );
  return notes;
}

// Sample each notated line at 200 ms. Empty frames carry no matching credit.
// Use the sounding contour to recognize the call when an octave lower.
export function fingerprint({ melody, accompaniment }) {
  const pitch = new Int16Array(24),
    onsets = new Set();
  // A two-bar rest for the flutist can still contain a sounding thumb line.
  const notes = melody.length ? melody : accompaniment.map((m) => ({ ...m, pitch: m.midi }));
  for (const m of notes) {
    onsets.add(Math.round(m.at / 4));
    for (let i = 0; i < 24; i++) if (i * 4 + 2 >= m.at && i * 4 + 2 < m.at + m.ticks) pitch[i] = m.pitch;
  }
  return { pitch, onsets };
}
export function similarity(a, b) {
  let total = 0,
    pitch = 0,
    contour = 0,
    hits = 0;
  const pa = a.pitch.find(Boolean),
    pb = b.pitch.find(Boolean);
  for (let i = 0; i < a.pitch.length; i++) {
    const x = a.pitch[i],
      y = b.pitch[i];
    if (!x && !y) continue;
    total++;
    if (!x || !y) continue;
    pitch += x === y ? 1 : 0;
    contour += Math.max(0, 1 - Math.abs(x - pa - y + pb) / 5);
  }
  for (const i of a.onsets) if (b.onsets.has(i)) hits++;
  return (
    (0.4 * pitch) / (total || 1) +
    (0.4 * contour) / (total || 1) +
    (0.4 * hits) / (a.onsets.size + b.onsets.size || 1)
  );
}

export function recurrence(notes) {
  const lines = notes.map(fingerprint);
  return lines.map((a) => lines.map((b) => Math.round(100 * similarity(a, b))));
}
