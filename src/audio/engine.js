import { scoreGain, effectsGain } from './levels.js';
import { director } from './director.js';
import { lines, quiet } from './music.js';
import { flute } from './flute.js';
import { dash } from './dash.js';
import { effect } from './effects.js';

// A single mono phrase is rendered ahead of use. Web Audio owns the clock.
export default function create(ctx, random, music) {
  const time = () => ctx.currentTime;
  function gain(parent, level = 1) {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(parent);
    return g;
  }
  const score = gain(ctx.destination, scoreGain),
    fx = gain(ctx.destination, effectsGain),
    bed = gain(score);
  function source(data, output, start, loop = false) {
    const s = ctx.createBufferSource();
    s.buffer = data;
    s.connect(output);
    s.loop = loop;
    s.start(start);
    return s;
  }
  const decide = director(random);
  let group,
    clock,
    voice,
    library,
    tail,
    rush,
    last = -2,
    lock = -2,
    busy = -2;
  function stop(returning = false) {
    clearTimeout(clock);
    const t = time();
    // A quick rematch or mute must also retire the outgoing arcade mix.
    tail?.setTargetAtTime(0, t, 0.035);
    tail = null;
    if (group) {
      if (returning) tail = group.gain;
      group.gain.cancelScheduledValues(t).setTargetAtTime(0, t, returning ? 0.31 : 0.12);
      voice?.stop(t + (returning ? 1.8 : 0.65));
      group = voice = null;
    }
  }
  function play(index = -1) {
    // Let the arcade tail fall under the returning flute without a silent gap.
    stop(index === -2);
    rush = index === -3;
    if (music && !music.checked) return;
    group = gain(bed, rush ? 0 : 1);
    if (rush) {
      lock = -2;
      library ??= dash(ctx);
      const t = time() + 0.16;
      group.gain.setTargetAtTime(0.73, t, 0.1);
      voice = source(library, group, t, true);
      return;
    }
    // Fade once at startup. Subsequent passages share the same bus and clock.
    const walk = gain(group);
    let player;
    function schedule(previous, t) {
      const now = time();
      if (now + 3.72 < t) {
        clock = setTimeout(() => schedule(previous, t), 1000 * (t - now - 3.65));
        return;
      }
      let i = previous == null ? index : decide(previous, busy > now);
      if (i < 0) {
        player = [];
        i = decide(i, busy > now);
      } else player ??= [];
      const data = flute(ctx, lines[i], quiet.includes(i) ? 0.78 : 1, random, player);
      const start = Math.max(time() + 0.015, t);
      if (previous == null)
        walk.gain.setValueCurveAtTime([0, 0.04, 0.15, 0.34, 0.57, 0.76, 0.9, 0.98, 1], start, index === -2 ? 2.1 : 2.4);
      voice = source(data, walk, start);
      schedule(i, start + data.duration - 0.4);
    }
    schedule(undefined, time());
  }

  // 7 = start arcade, 8 = end (positive flag for a real payout).
  function cue(id, won = false) {
    const t = time();
    if (id === 7) return play(-3);
    if (id === 8) {
      if (!rush) return;
      if (won) {
        lock = -2;
        last = t;
        source(effect(ctx, 0, random), fx, t);
      }
      return play(-2);
    }
    if (t < lock || (rush && id < 5)) return;
    // One ordinary cascade covers a burst of till taps.
    if (id === 0) {
      const overlap = t - last < 0.26;
      last = t;
      if (overlap) return;
    }
    if (id === 3) lock = t + 0.8;
    if (id === 3 || id === 4) {
      busy = t + 6;
      bed.gain
        .cancelScheduledValues(t)
        .setTargetAtTime(0.56, t, 0.038)
        .setTargetAtTime(1, t + 0.52, 0.16);
    }
    source(effect(ctx, id, random), fx, t);
  }
  return { play, cue, stop };
}
