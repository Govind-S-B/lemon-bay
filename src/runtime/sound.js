// Optional audio never blocks loading, saving or playing a village.
export let sound = () => {};

export async function enableSound(music) {
  if (!globalThis.AudioContext) return;
  try {
    const response = await fetch('./art/music?v=36');
    const data = await new Response(response.body.pipeThrough(new DecompressionStream('deflate'))).blob();
    const url = URL.createObjectURL(data.slice(0, data.size, 'text/javascript'));
    try {
      sound = (await import(url)).attach(music);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    // The music switch stays disabled on unsupported devices.
  }
}
