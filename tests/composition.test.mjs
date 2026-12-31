import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, parseLine, pair, fill } from '../composition/compile.js';
import { score } from '../src/audio/score.js';
import { director } from '../src/audio/director.js';
import { scanTills } from '../src/interface/tills.js';
import { catalog } from '../src/mechanics/economy.js';
import { nextMilestone } from '../src/mechanics/progression.js';
import { attacks, decisions, recurrence, seconds } from '../composition/inspect.js';
import { renderPhrase, spectrum } from '../composition/render.js';
import { fixed, reader, simulate } from '../composition/sessions.js';
import { audit, longevity, repeated } from '../composition/checks.js';
import { align } from '../build/compress.mjs';

test('the first gesture returns verbatim before the last answer changes', () => {
  const work = compile(score);
  assert.deepEqual(work.labels, [
    'Stall',
    'Porch',
    'Ferry',
    'Shutters',
    'Quay',
    'Home',
    'Lanterns',
    'Canal',
    'Sail',
    'Dusk',
  ]);
  assert.deepEqual(work.opening, [0, 1, 2, 5]);
  assert.deepEqual(work.quote, [6, 0]);
  assert.deepEqual(work.lines[0], work.lines[20]);
  assert.deepEqual(work.lines[2], work.lines[22]);
  assert.notDeepEqual(work.lines[1], work.lines[21]);
  assert.notDeepEqual(work.lines[3], work.lines[23]);
  for (const { id, events, index } of work.phrases.values()) {
    const encoded = work.lines[index].slice(4);
    let t = 0;
    for (const [i, event] of events.entries()) {
      const code = encoded[2 * i];
      assert.equal(t, event.at, id);
      assert.equal(encoded[2 * i + 1], event.ticks, id);
      assert.equal(code > fill, event.optional);
      assert.equal(code && (code % fill) + 48, event.midi);
      t += event.ticks;
    }
    assert.equal(t, pair);
  }
  const quiet = work.phrases.get('Shutters.1').events;
  assert.deepEqual(
    quiet.filter((e) => e.midi),
    [{ at: 32, ticks: 36, midi: 62, optional: false }],
  );
});

test('the compiler catches a lost call, weak landing and bad musical joins before packing', () => {
  const invalid = (change, pattern) => {
    const copy = structuredClone(score);
    change(copy);
    assert.throws(() => compile(copy), pattern);
  };
  invalid((s) => {
    s.sections[0][1][1] = s.sections[0][1][1].replace('A12', 'B12');
  }, /signature/);
  invalid((s) => {
    s.sections[1][4][1] = s.sections[1][4][1].replace('D26', 'E26');
  }, /tonic/);
  invalid((s) => {
    s.sections[0][4][0] = 'Dmaj7 D6/9 Dmaj7 Em7';
  }, /tonic/);
  invalid((s) => {
    s.sections[1][2][0] = 'Gmaj7 V9 Dmaj7 A9';
  }, /chords/);
  invalid((s) => {
    s.grammar.episodes[1] = 'Quay Ferry Ferry Stall';
  }, /repeated/);
  invalid((s) => {
    s.grammar.episodes[1] = 'Quay Porch Ferry';
  }, /resolution/);
  invalid((s) => {
    s.sections[5][1] = 'missing';
  }, /quotation/);
  invalid((s) => {
    s.patterns.push[2][1] = 456;
  }, /unplayable/);
  invalid((s) => {
    s.grips.Bm9.pop();
  }, /voicing/);
  invalid((s) => {
    s.identity.attacks[2]++;
  }, /signature/);
  assert.throws(() => parseLine('-32 D8 | D24 -24'), /bar 1/);
  assert.throws(() => parseLine('F#24 -24 | -24 F#24'), /breath/);
  assert.throws(() => parseLine('-24 -24 | =8 G16 -24'), /tie/);
  assert.throws(() => parseLine('A,24 -24 | A24 -24'), /pitch/);
});

test('the game repeats the call inside a breath and returns with the same contour after the bridge', () => {
  for (const scene of ['empty', 'stand', 'row', 'crew', 'district', 'mature']) {
    const rows = decisions(fixed(scene, 120), 25);
    const calls = rows.filter((row) => row.theme === 'stall_call');
    const [head, returnToHead] = calls;
    assert.equal(head.reason, 'introduce_call');
    assert.equal(head.instrument, 'flute');
    assert.equal(head.gesture.repetitionSeconds, 1.2);
    assert.deepEqual(head.gesture.pickup, score.identity.intervals);
    assert.equal(returnToHead.time, 57.6);
    assert.equal(returnToHead.lastThemeAppearance, 0);
    assert.equal(rows[15].cadence, true);
    assert.deepEqual(rows[15].melody.at(-1).pitch, score.identity.home);
    const matrix = recurrence(rows);
    assert.equal(matrix[0][12], 100);
    assert.ok(matrix[0][1] < 70);
    for (const [i, row] of matrix.entries()) {
      assert.equal(row[i], 100);
      row.forEach((n, j) => assert.equal(n, matrix[j][i]));
    }
  }
});

test('a real new town earns a backing part first, then hands the answer to the guitar', () => {
  const moves = simulate(600, 7);
  const rows = decisions(moves);
  assert.deepEqual(moves, simulate(600, 7));
  assert.ok(!rows[0].accompaniment.length);
  assert.equal(rows[1].town.shops, 1);
  assert.ok(rows[1].accompaniment.length > 0);
  assert.equal(
    rows.findIndex((r) => r.instrument === 'guitar'),
    14,
  );
  assert.equal(rows[14].reason, 'linked_shops_trade');
  assert.equal(rows[14].town.links, 3);
  assert.equal(rows[15].instrument, 'flute');
  for (const row of rows) {
    if (row.instrument === 'guitar') {
      assert.ok(row.cause.connected);
      assert.ok(row.melody.every((n) => n.midi === n.pitch - 12));
    }
    assert.ok(row.tension >= 0 && row.tension <= 1);
    assert.ok(row.events.every((e) => e.time <= Math.max(0, row.time - 0.48) + 1e-6));
  }
});

test('a change in town life can change a decision without moving the pulse', () => {
  const next = (town, live = false, fast = false) => director()([...town, 6, 0], live, true, fast);
  const manual = [1, 0, 0, 0, false];
  const auto = [1, 4, 0, 0, false];
  assert.deepEqual(next([0, 0, 0, 0, false])[2], [-1, -1]);
  assert.notDeepEqual(next(manual)[2], next([3, 0, 0, 0, false])[2]);
  assert.notDeepEqual(next(manual)[2], next(auto)[2]);
  assert.notEqual(next(auto)[1], next(auto, true)[1]);
  assert.notDeepEqual(next(auto, true)[2], next(auto, true, true)[2]);
  const quiet = decisions(fixed('mature', 120), 25);
  const fast = decisions(fixed('mature', 120, 'burst'), 25);
  assert.equal(quiet[4].phrase, 'Shutters.1');
  assert.equal(fast[4].phrase, 'Porch.1');
  assert.deepEqual(
    fast.map((r) => r.time),
    quiet.map((r) => r.time),
  );
  assert.equal(quiet[4].melody.length, 1);
  assert.deepEqual(
    quiet[4].melody[0].spans.map((s) => s.ticks),
    [16, 20],
  );
  assert.deepEqual(
    quiet[4].melody[0].spans.map((s) => s.chord),
    quiet[4].harmony,
  );
  assert.ok(quiet.slice(12, 16).every((r) => r.instrument === 'guitar'));
  assert.ok(quiet.slice(16, 20).every((r) => r.instrument === 'flute'));
  assert.equal(seconds.toFixed(1), '4.8');
});

test('the town reading tracks real production milestones and ignores inactive connections', () => {
  const group = (active, partners) => ({ groups: [{ active, partners }] });
  const shops = new Map([
    ['a', group(true, [])],
    ['b', group(false, ['a'])],
    ['c', group(true, ['a'])],
  ]);
  const sites = { vault: { level: 9 } };
  for (const id of shops.keys()) sites[id] = { auto: id === 'a', kind: 'press', level: 1, till: 0n };
  const read = () => scanTills(shops, sites, new Map());
  assert.deepEqual(read(), [3, 4 / 3, 1, 8, true]);
  shops.get('b').groups[0].active = true;
  assert.equal(read()[2], 2);
  for (const kind of ['press', 'coffee', 'tower']) {
    sites.a.kind = kind;
    let next = 5,
      count = 8;
    for (let level = 1; level <= 80; level++) {
      sites.a.level = level;
      if (level === next) {
        count++;
        next = nextMilestone(catalog[kind], level);
      }
      assert.equal(read()[3], count, kind + ' level ' + level);
    }
  }
});

test('history releases one additional form every two hours and live input expires', () => {
  const town = fixed('stand', 10, 'burst');
  for (const count of [0, 1499, 1500, 2999, 3000, 4500, 6000, 75000]) {
    const at = reader(town, count);
    assert.equal(at(0, 0).state[5], Math.min(10, 6 + Math.floor(count / 1500)));
    assert.equal(at(4.8, 1).live, true);
    assert.equal(at(24, 5).live, false);
    assert.equal(at(28.8, 6).fast, false);
  }
});

test('the performance inspector follows rendered attacks, held notes, breath and spectral pitch', () => {
  const rows = decisions(fixed('mature', 120), 25);
  for (const i of [0, 4, 12]) {
    const row = rows[i];
    const { notes, curves, mix, lead } = renderPhrase(row.args, 32805 + i, true);
    const solo = notes.filter((n) => n.player !== 'backing');
    assert.deepEqual(
      solo.map((n) => n.midi),
      row.melody.map((n) => n.midi),
    );
    assert.deepEqual(
      notes.filter((n) => n.player === 'backing').map((n) => n.midi),
      row.accompaniment.map((n) => n.midi),
    );
    for (const [j, n] of solo.entries()) {
      assert.ok(Math.abs(n.at - n.offset / 1000 - 0.05 * row.melody[j].at) < 0.00001);
    }
    assert.equal(!!curves.length, row.instrument === 'flute');
    assert.ok(mix.every(Number.isFinite));
    if (i === 4) {
      assert.equal(solo.length, 1);
      const bins = spectrum(lead, 2.45);
      const peak = 12.5 * bins.indexOf(Math.max(...bins));
      assert.ok(Math.abs(peak - 293.66) < 12.5, 'held D4');
    }
  }
});

test('the picked answer frees the middle string as B-flat resolves to A', () => {
  const rows = decisions(simulate(120, 7), 25);
  assert.equal(rows[0].melody[1].against, 'chord');
  assert.ok(rows[0].melody.every((n) => !n.friction.length));
  const reply = rows[14];
  assert.equal(reply.phrase, 'Home.3');
  assert.deepEqual(reply.pattern, ['open', 'open']);
  const control = reply.args.slice();
  control[2] = [0, 0];
  const overlapping = (notes) =>
    notes.flatMap((n) => n.friction).filter((f) => f.semitones === 1 && f.ticks >= 6);
  assert.deepEqual(overlapping(attacks(control).melody), [{ at: 72, ticks: 12, with: 'B♭3', semitones: 1 }]);
  assert.deepEqual(overlapping(reply.melody), []);
});

test('a sustained building burst leaves room for rests and does not force the same fills every time', () => {
  const moves = fixed('mature', 1200, 'burst');
  const busy = decisions(moves, 250).filter((r) => r.cause.fast && r.args[0].slice(4).some((n) => n >= fill));
  assert.ok(busy.some((r) => r.melody.some((n) => n.fill)));
  assert.ok(busy.some((r) => !r.melody.some((n) => n.fill)));
  const result = audit(moves, 250, { extended: true });
  assert.ok(result.longestMelody.seconds <= 90);
  assert.ok(result.longestRepeat.seconds <= result.longestMelody.seconds);
  assert.ok(result.longestSectionRun.seconds > result.longestMelody.seconds);
});

test('a repeated run must be contiguous and must not overlap itself', () => {
  assert.equal(repeated(['A', 'A', 'A'], 8).pairs, 1);
  assert.deepEqual(repeated([1, 2, 3, 1, 2, 3], 10, 1), { pairs: 3, seconds: 3, atLeast: false, at: [0, 3] });
  assert.equal(repeated([1, 2, 3, 1, 2, 3], 2).atLeast, true);
  assert.equal(repeated(['A', 'B'], 9).pairs, 0);
});

test('three 100-hour decision paths can reach the whole score with bounded returns and no broken joins', () => {
  const { developing, stand, mature } = longevity();
  for (const path of [developing, stand, mature]) {
    assert.equal(path.length, 360000);
    assert.equal(path.invalid, 0);
    assert.equal(path.range.highest, 76);
    assert.equal(path.range.up, 7);
    assert.equal(path.range.down, 9);
    assert.deepEqual(path.unvisited, []);
    assert.deepEqual(path.unexploredForms, []);
    assert.equal(path.consecutive, 0);
    assert.ok(path.lastNewArrangement >= 8 * 3600);
    assert.ok(path.maxGap <= 192);
    assert.equal(path.longestRepeat.atLeast, false);
    assert.ok(path.longestRepeat.seconds <= 96);
  }
  assert.equal(stand.guitar, 0);
  assert.equal(stand.range.transfer, 0);
  assert.ok(developing.guitar > 0 && mature.guitar > 0);
});

test('packed verification allows local renames but detects changed notes and captured variables', async () => {
  const source = 'function p(a,b){return a*b+62}';
  const renamed = 'function p(x,y){return x*y+62}';
  assert.equal(await align(source, undefined, renamed), renamed);
  for (const code of ['function p(x,y){return x*y+64}', 'function p(x,y){return x*x+62}']) {
    await assert.rejects(align(source, undefined, code), /Changed bindings/);
  }
});
