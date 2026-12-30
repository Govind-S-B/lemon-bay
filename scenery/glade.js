// Use the same planting plan and shaders as the Glade study. The playable
// village supplies its own buildings, clock and camera, with no study UI.
import { buildMeadow } from '../atelier/meadow/scene.js';
import { downs, glaze } from '../atelier/meadow/downs.js';
import { firs } from '../atelier/meadow/firs.js';
import * as woods from '../atelier/meadow/woods.js';
import { butterflies } from '../atelier/meadow/butterflies.js';
import { meadow, surface } from '../atelier/meadow/studies/summer.js';

export function buildGlade(scene, renderer) {
  return buildMeadow(scene, renderer, { woods, downs, glaze, firs, butterflies, meadow, surface, sway: true });
}
