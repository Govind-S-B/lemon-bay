// Optional audio never blocks loading, saving or playing a village.
export let sound = () => {};

let town;

export function scoreVillage(reading) {
  town = reading;
}

export function reading(town, heard, hash) {
  // One two-bar phrase lasts 4.8 seconds. Each 1,500 phrases add a new
  // form until all ten are available. Vary the picking within each section.
  const section = heard >>> 2;
  return [...town, Math.min(10, 6 + ((heard / 1500) | 0)), (hash(section, section + (heard % 4)) * 1e9) | 0];
}

export async function enableSound(ready, random, hash) {
  if (!globalThis.AudioContext) return;
  let heard = 0;
  // One coarse counter for this browser, independent of any one save.
  // Count the music we schedule, never wall time or closed-game earnings.
  try {
    heard = localStorage.bayPairs >>> 0;
  } catch {}
  function history() {
    if (heard && !(heard % 4)) {
      try {
        localStorage.bayPairs = heard;
      } catch {}
    }
    return reading(town, heard++, hash);
  }
  try {
    const response = await fetch('./art/music?v=41');
    const data = await new Response(response.body.pipeThrough(new DecompressionStream('deflate'))).text();
    const player = await import('data:text/javascript,' + encodeURIComponent(data));
    // A separate random stream keeps performance variations out of gameplay.
    sound = player.attach(await ready, history, random(Date.now()));
  } catch {
    // The music switch stays disabled on unsupported devices.
  }
}
