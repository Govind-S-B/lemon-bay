import create from './engine.js';
export { create };

// A first gesture opens the device. Browsers may suspend it between gestures.
// A separate preference keeps the player's saves and replays untouched.
export function attach(button) {
  let ctx, engine, muted;
  try {
    muted = +localStorage.bayQuiet;
  } catch {}
  function visible() {
    if (ctx) {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    }
  }
  function unlock() {
    if (!ctx && !muted) {
      ctx = new AudioContext();
      // Do not drain the gameplay random stream to synthesize air or transients.
      let seed = Date.now() | 0;
      const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
      engine = create(ctx, rand);
      engine.play(-1, 8 + rand() * 10);
    }
    if (ctx?.state !== 'running') visible();
  }
  function reflect() {
    button.hidden = false;
    button.ariaPressed = !muted;
    button.textContent = muted ? '🔇' : '♫';
  }
  reflect();
  button.onclick = () => {
    muted = !muted;
    try {
      localStorage.bayQuiet = +muted;
    } catch {}
    reflect();
    if (muted) {
      engine?.stop();
      ctx?.close();
      ctx = null;
      engine = null;
    } else unlock();
  };
  addEventListener('pointerup', unlock, true);
  addEventListener('keydown', unlock);
  addEventListener('visibilitychange', visible);
  return (...args) => {
    // A result can land while the page is suspended. Retire the loop silently.
    if (!document.hidden) engine?.cue(...args);
    else if (args[0] === 8) engine?.cue(8);
  };
}
