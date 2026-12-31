import { scoreGain, effectsGain } from './levels.js';
import { director } from './director.js';
import { lines, quiet } from './music.js';
import { flute } from './flute.js';
import { dash } from './dash.js';
import { effect } from './effects.js';

// A single mono phrase is rendered ahead of use. Web Audio owns the clock.
// Each caller supplies an independent random stream. The last three arguments
// let the soundboard observe, audition or extend a walk.
export default function create(ctx, random = Math.random, observe, override, continuous) {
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
  const decide = director(random, continuous);
  let group,
    clock,
    voice,
    library,
    rush,
    last = -2,
    lock = -2,
    busy = -2;
  function stop() {
    clearTimeout(clock);
    if (group) {
      const t = time();
      group.gain.cancelScheduledValues(t).setTargetAtTime(0, t, 0.12);
      voice?.stop(t + 0.65);
      group = voice = null;
    }
  }
  function play(index = -1, delay = 0, ramp = 3.5) {
    stop();
    rush = index === -3;
    group = gain(bed, rush ? 0 : 1);
    if (rush) {
      lock = -2;
      library ??= dash(ctx);
      const t = time() + 0.16;
      group.gain.setTargetAtTime(0.73, t, 0.1);
      voice = source(library, group, t, true);
      return;
    }
    // Independent entrance and exit gains can overlap even for a short
    // solo audition. A sustained cue change never restarts either curve.
    const fade = [0, 0.02, 0.1, 0.25, 0.5, 0.75, 0.9, 0.98, 1];
    let player, departure, entrance;
    function schedule(previous, t) {
      const now = time();
      const ahead = previous >= 0 ? 3.65 : 0.38;
      if (now + ahead + 0.07 < t) {
        clock = setTimeout(() => schedule(previous, t), 1000 * (t - now - ahead));
        return;
      }
      let i = previous == null ? index : (override?.(previous) ?? decide(previous, busy > now));
      if (i < 0 && previous >= 0) departure.gain.setValueCurveAtTime(fade.slice().reverse(), t - ramp, ramp);
      if (i === -3) return;
      if (i === -1 && previous >= 0) {
        const end = t + 45 + random() * 80;
        observe?.(-1, t, end);
        schedule(-1, end);
        return;
      }
      if (i < 0) i = decide(i);
      if (!(previous >= 0)) {
        departure = gain(group);
        entrance = gain(departure);
        player = [];
      }
      const data = flute(ctx, lines[i], quiet.includes(i) ? 0.78 : 1, random, player);
      const start = Math.max(time() + 0.015, t);
      if (!(previous >= 0)) {
        entrance.gain.setValueCurveAtTime(fade, start, ramp);
      }
      voice = source(data, entrance, start);
      const end = start + data.duration - 0.4;
      observe?.(i, start, end, data);
      schedule(i, end);
    }
    schedule(undefined, time() + delay);
  }

  // 7 = start arcade, 8 = end (positive flag for a real payout).
  function cue(id, won = false) {
    const t = time();
    if (id === 7) return play(-3);
    if (id === 8) {
      if (!rush) return;
      play(-2, 1.2);
      if (!won) return;
      id = 0;
      lock = last = -2;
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
    const data = effect(ctx, id, random);
    source(data, fx, t);
    return data;
  }
  return { play, cue, stop, score, fx };
}
