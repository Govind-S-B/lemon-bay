import { controls } from './engine.js';

// A first gesture opens the device. Browsers may suspend it between gestures.
// A separate preference keeps the player's saves and replays untouched.
export function attach(music, stage, random, hash) {
  let ctx, play, cue, stop;
  try {
    music.checked = !+localStorage.bayQuiet;
  } catch {
    music.checked = true;
  }
  function visible() {
    ctx?.[document.hidden ? 'suspend' : 'resume']();
  }
  function unlock(event) {
    if (!ctx) {
      ctx = new AudioContext();
      [play, cue, stop] = controls(ctx, random, music, stage, hash);
      play();
    }
    if (event) cue(-1);
    if (ctx.state !== 'running') visible();
  }
  music.disabled = false;
  music.onchange = () => {
    try {
      localStorage.bayQuiet = +!music.checked;
    } catch {}
    (music.checked ? play : stop)?.();
  };
  addEventListener('pointerup', unlock, true);
  addEventListener('keydown', unlock);
  addEventListener('visibilitychange', visible);
  // Start during loading when permitted. A suspended context waits for a gesture.
  if (!document.hidden && music.checked) unlock();
  return (id, won) => {
    // A result can land while the page is suspended. Retire the loop silently.
    if (!document.hidden || id == 8) cue?.(id, !document.hidden && won);
  };
}
