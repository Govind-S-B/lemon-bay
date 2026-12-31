import create from './engine.js';

// A first gesture opens the device. Browsers may suspend it between gestures.
// A separate preference keeps the player's saves and replays untouched.
export function attach(music, stage, random) {
  let ctx, engine;
  try {
    music.checked = !+localStorage.bayQuiet;
  } catch {
    music.checked = true;
  }
  function visible() {
    if (ctx) {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    }
  }
  function unlock(event) {
    if (!ctx) {
      ctx = new AudioContext();
      engine = create(ctx, random, music, stage);
      engine.play();
    }
    if (event) engine.cue(-1);
    if (ctx.state !== 'running') visible();
  }
  music.disabled = false;
  music.onchange = () => {
    try {
      localStorage.bayQuiet = +!music.checked;
    } catch {}
    if (music.checked) engine?.play();
    else engine?.stop();
  };
  addEventListener('pointerup', unlock, true);
  addEventListener('keydown', unlock);
  addEventListener('visibilitychange', visible);
  // Start during loading when permitted. A suspended context waits for a gesture.
  if (!document.hidden && music.checked) unlock();
  return (...args) => {
    // A result can land while the page is suspended. Retire the loop silently.
    if (!document.hidden) engine?.cue(...args);
    else if (args[0] === 8) engine?.cue(8);
  };
}
