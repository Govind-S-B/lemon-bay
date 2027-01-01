import { scoreGain, effectsGain } from './levels.js';
import { director } from './director.js';
import { flute } from './flute.js';
import { dash } from './dash.js';
import { effect } from './effects.js';

// A single mono phrase is rendered ahead of use. Web Audio owns the clock.
export function controls(ctx, random, music, stage, hash) {
  const time = () => ctx.currentTime;
  function gain(parent, level) {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(parent);
    return g;
  }
  const bed = gain(ctx.destination, scoreGain),
    fx = gain(ctx.destination, effectsGain);
  function source(data, output, start, loop = false) {
    const s = ctx.createBufferSource();
    s.buffer = data;
    s.connect(output);
    s.loop = loop;
    s.start(start);
    return s;
  }
  const next = director(hash);
  let group,
    voice,
    clock,
    library,
    tail,
    rush,
    last = [],
    lock,
    fast,
    build,
    live;
  function stop(returning) {
    clearTimeout(clock);
    const t = time();
    // A quick rematch or mute must also retire the outgoing arcade mix.
    tail?.setTargetAtTime(0, t, 0.035);
    tail = null;
    if (group) {
      if (returning) tail = group.gain;
      group.gain.cancelScheduledValues(t).setTargetAtTime(0, t, returning ? 0.31 : 0.12);
      voice.stop(t + (returning ? 1.8 : 0.65));
      group = 0;
    }
  }
  function play(index) {
    // Let the arcade tail fall under the returning flute without a silent gap.
    stop(index == 8);
    rush = index == 7;
    if (!music.checked) return;
    group = gain(bed, 0);
    if (rush) {
      lock = 0;
      library ??= dash(ctx);
      const t = time() + 0.16;
      group.gain.setTargetAtTime(1, t, 0.1);
      voice = source(library, group, t, true);
      return;
    }
    // Fade once at startup. Subsequent passages share the same bus and clock.

    function schedule(t, first) {
      const now = time();
      if (t - now > 1) {
        clock = setTimeout(schedule, 1000 * (t - now - 0.75), t, first);
        return;
      }
      const data = flute(ctx, random, ...next(stage, live > now, first, fast > now));
      const start = Math.max(time() + 0.015, t);
      if (first) group.gain.setTargetAtTime(1, start, index == 8 ? 0.68 : 0.35);
      voice = source(data, group, start);
      schedule(start + 4.8);
    }
    schedule(time() + 0.27, true);
  }

  // 7 = start arcade, 8 = end (positive flag for a real payout).
  function cue(id, won) {
    const t = time();
    // Input wakes the performance for 18 seconds. A pair of builds or
    // upgrades within 24 seconds also wakes the faster picking patterns.
    if (id < 0) return (live = t + 18);
    if (id > 0 && id < 4) {
      if (t < build + 24) fast = t + 24;
      build = t;
    }
    if (id == 7) return play(id);
    if (id == 8) {
      if (!rush) return;
      if (won) {
        last[0] = t;
        source(effect(ctx, 0, random), fx, t);
      }
      return play(id);
    }
    if (t < lock || (rush && id < 5)) return;
    // Let each gesture finish its attacks before repeating the same effect.
    const gap = t - last[id];
    if (id < 3 && gap < 0.8) return;
    last[id] = t;
    if (id == 3 || id == 4) {
      if (id == 3) lock = t + 0.8;
      bed.gain
        .cancelScheduledValues(t)
        .setTargetAtTime(0.08, t, 0.04)
        .setTargetAtTime(scoreGain, t + 0.5, 0.16);
    }
    // Keep every successful tap, but tuck a fast run under the whistle.
    source(effect(ctx, id, random), id == 5 && gap < 0.4 ? gain(fx, 0.16) : fx, t);
  }
  return [play, cue, stop];
}

// Preserve named operations for the offline tools.
export default function create(...args) {
  const [play, cue, stop] = controls(...args);
  return { play, cue, stop };
}
