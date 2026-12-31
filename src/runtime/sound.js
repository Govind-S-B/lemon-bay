// Optional audio never blocks loading, saving or playing a village.
export let sound = () => {};

export async function enableSound(button) {
  if (!globalThis.AudioContext) return;
  try {
    const response = await fetch('./art/music?v=30');
    const data = await new Response(response.body.pipeThrough(new DecompressionStream('deflate'))).blob();
    const url = URL.createObjectURL(data.slice(0, data.size, 'text/javascript'));
    try {
      sound = (await import(url)).attach(button);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    // The sound switch stays hidden on unsupported devices.
  }
}
