import { canopyTransfer } from './scenery/canopy.js';
import { planting } from './scenery/meadow/planting.js';
import { paintGrass, paintAwns } from './scenery/meadow/brushes.js';
import { landscape } from './scenery/meadow/land.js';
import { fieldData, finishField } from './scenery/meadow/field.js';

// Start the terrain while the rest of the game loads. If the worker fails
// or stalls, Glade can reconstruct the same terrain from its local masks.
export let ground, arrivalPaint;
function prepareGround() {
  if (typeof Worker === 'undefined' || navigator.hardwareConcurrency < 3) return;
  let worker, timer;
  try {
    worker = new Worker(import.meta.url, { type: 'module' });
  } catch { return; }
  let deliver, heights;
  const grid = new Promise(resolve => { heights = resolve; });
  const crowns = new Promise((resolve) => {
    deliver = resolve;
  });
  const task = {};
  task.ready = new Promise((resolve) => {
    timer = setTimeout(resolve, 30_000);
    worker.onerror = worker.onmessageerror = (event) => {
      event.preventDefault();
      resolve();
    };
    worker.onmessage = ({ data }) => {
      if (data?.heights) heights(data);
      else if (data?.trees) {
        heights(); // Missing first message. Fall back to local elevation.
        deliver(data);
      } else resolve(data);
    };
    // Start a short fallback timeout only once the main thread has
    // requested a stage. Slow downloads may delay the scene itself.
    function watch() {
      clearTimeout(timer);
      timer = setTimeout(resolve, 700);
    }
    const stage = promise => () => {
      if (!ground) return;
      watch();
      return promise;
    };
    task.grid = stage(grid);
    task.canopy = stage(crowns);
    task.shade = ({ shadow, blocked }) => {
      if (!ground) return;
      try {
        worker.postMessage([shadow, blocked]);
      } catch {
        resolve();
        return;
      }
      watch();
    };
  }).finally(() => {
    heights();
    deliver();
    clearTimeout(timer);
    worker.terminate();
    ground = undefined;
  });
  return task;
}

if (globalThis.document) {
  // Let the loading screen paint while the main module is arriving.
  arrivalPaint = new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  ground = prepareGround();
} else setTimeout(() => {
  // Let the browser signal that the worker is running before the long
  // terrain pass. The first incoming message always follows the trees.
  const land = landscape(undefined, true);
  // Share the elevation and sunlight grids as soon as they are baked.
  self.postMessage(land.grid);
  // The main thread needs tree shapes before terrain. Transfer them
  // while it lays out roads and firs, then continue with the ground.
  self.postMessage(...canopyTransfer());
  const tiles = fieldData(land);
  // Bake both grass sheets while the main thread plants the trees.
  // Send them with the shaded terrain in a single transfer.
  tiles.grass = paintGrass();
  tiles.awns = paintAwns();
  self.onmessage = ({ data: [shadow, blocked] }) => {
    land.shadow = shadow;
    land.blocked = blocked;
    finishField(tiles, land);
    const buffers = [
      tiles.palette.buffer, tiles.grass.buffer, tiles.awns.buffer,
      tiles.slopes.buffer, tiles.lookup.buffer, tiles.contacts.buffer,
      tiles.elevations.buffer, tiles.paths.buffer, tiles.limits.buffer,
    ];
    tiles.plants = planting(land, buffers);
    self.postMessage(tiles, buffers);
  };
});
