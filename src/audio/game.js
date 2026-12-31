import create from './engine.js';

// A first gesture opens the device. Browsers may suspend it between gestures.
// A separate preference keeps the player's saves and replays untouched.
export function attach(music) {
  let ctx, engine;
  music.checked = true;
  try {
    music.checked = !+localStorage.bayQuiet;
  } catch {}
  function visible() {
    if (ctx) {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    }
  }
  function unlock() {
    if (!ctx) {
      ctx = new AudioContext();
      // Do not drain the gameplay random stream to synthesize air or transients.
      let seed = Date.now() | 0;
      const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
      engine = create(ctx, rand, music);
      engine.play();
    }
    if (ctx?.state !== 'running') visible();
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
