// The shared town reading is refreshed by the UI on economy revisions.
export let sound = () => {},
  score = [],
  enableSound = async (ready, random, hash) => {
    try {
      if (AudioContext)
        sound = (
          await import(
            'data:text/javascript;base64,' +
              btoa(
                await new Response(
                  (await fetch('art/music?v=42')).body.pipeThrough(new DecompressionStream('deflate')),
                ).text(),
              )
          )
        ).attach(await ready, score, random(Date.now()), hash);
    } catch {
      // Keep the music switch disabled when audio is unsupported.
    }
  };
