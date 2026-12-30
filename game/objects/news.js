import { group, joint, box, rod, CANVAS, GOLD } from './kit.js';
import { slab, ease, milk } from './plaster.js';
import { workshop, boardWidth as board, panel, slot, flagstone } from './cladding.js';
import { bark, spruce, pine, dusk, roofColors, WOODGRAIN, WHITEWASH } from './timberline.js';
import { counter } from './storefront.js';

const pocketDepth = 0.112;

// A folded double sheet. The heavy masthead stays visible even at town
// scale, with a two-column proof and one little woodcut underneath.
export function paper(p, x, y, z, tilt, tint, turn) {
  const q = group(p, x, y, z, turn);
  q.rotation.x = tilt;
  panel(q, 0xc8b18b, 0.013, -0.015, -0.029, 0.553, 0.475, 0.041, 0.035, CANVAS);
  panel(q, milk, 0, 0, 0, 0.561, 0.47, 0.032, 0.028, CANVAS);
  print(q, tint);
}

function print(q, tint) {
  panel(q, dusk, 0, 0.137, 0.023, 0.47, 0.063, 0.011, 0.009, CANVAS);
  panel(q, tint, -0.116, -0.061, 0.023, 0.235, 0.205, 0.011, 0.021, CANVAS);
  for (let j = 0; j < 4; j++) {
    const w = j === 3 ? 0.12 : 0.185;
    box(q, 0x665452, 0.045 + w / 2, 0.026 - j * 0.059, 0.024, w, 0.025, 0.01, 0.004, CANVAS);
  }
}

function newsRack(p) {
  const rack = group(p, 1.47, 0.081, -0.254, Math.PI / 2);
  let copies;
  for (const s of [-1, 1]) {
    box(rack, bark, s * 0.68, 0.568, 0, 0.071, 1.173, 0.09, 0.016, WOODGRAIN).rotation.x = -0.272;
    box(rack, bark, s * 0.68, 0.384, -0.215, 0.061, 0.77, 0.067, 0.012, WOODGRAIN).rotation.x = 0.349;
  }
  for (const j of [0, 1]) {
    const height = 0.194 + j * 0.493,
      offset = 0.168 - 0.143 * j;
    const depth = 0.229 + 0.05 * j;
    slab(rack, pine, 0, height - 0.067, offset + 0.025 * j, 1.37, 0.071, depth, 0.034, WOODGRAIN);
    for (const s of [-1, 1]) {
      const pocket = group(rack, 0.313 * s, height + 0.258, offset + 0.02);
      const front = j === 1 && s === -1;
      if (front) {
        pocket.name = 'Display pocket';
        copies = joint(pocket);
        // Leave the folded edge of the bundle visible behind the top
        // copy, even when the vendor has let go of the fresh edition.
        const bundle = group(pocket, 0, 0, -pocketDepth);
        bundle.rotation.x = -0.32;
        panel(bundle, milk, 0, 0, -0.021, 0.561, 0.47, 0.071, 0.028, CANVAS);
      }
      paper(front ? copies : pocket, 0, 0, 0, -0.32, s === j * 2 - 1 ? 0x668399 : 0xb65536, 0);
    }
    box(rack, spruce, 0, height + 0.053, offset + 0.122 + 0.05 * j, 1.41, 0.107, 0.068, 0.016, WOODGRAIN);
  }
  return copies;
}

// Only a staffed hatch feeds loose copies. The back of the sheet stays
// behind the roller until the inked edge slides out over the sill.
function feeder(sill) {
  const well = joint(sill, 0.311, 0, -0.19);
  well.name = 'Print rollers';
  well.visible = false;
  slab(well, bark, 0, 0.103, 0, 0.657, 0.094, 0.405, 0.05, WOODGRAIN);
  box(well, dusk, 0, 0.05, -0.018, 0.639, 0.101, 0.337, 0.014, WOODGRAIN);
  for (const s of [-1, 1]) {
    box(well, spruce, s * 0.309, 0.051, 0.121, 0.047, 0.118, 0.167, 0.008, WOODGRAIN);
    rod(well, 0xd9a653, [s * 0.33, 0.14, 0.208], [s * 0.276, 0.14, 0.208], 0.047, GOLD);
  }
  rod(well, pine, [-0.279, 0.146, 0.208], [0.279, 0.146, 0.208], 0.04, WOODGRAIN);
  return well;
}

export function news(root) {
  // A short version of the farm shed, with the sliding doors replaced
  // by a serving hatch. Four bays of zinc wrap the narrow gable.
  const p = group(root, -0.329, 0, -0.36);
  const half = 6 * board,
    front = 6 * board,
    floor = 0.102;
  const hatch = [-4 * board, 4 * board, 0.681, 1.633];
  const glass = 3.4 * board;
  slab(p, 0xb3a48f, 0, -0.017, 0, 2 * half - 0.043, 0.158, 2 * front - 0.054, 0.212, WHITEWASH);
  workshop(p, {
    left: -half,
    right: half,
    back: -front,
    front,
    floor,
    radius: 0.223,
    wood: 0xdbac77,
    roof: roofColors.zinc,
    ridge: [0, 2.705],
    eaves: [1.86, 1.86],
    bays: 4,
    entry: [hatch],
    east: [[-glass, glass, 1.297, 1.653]],
  });
  slot(p, half, 1.475, 0, glass * 2, 0.356, Math.PI / 2);
  flagstone(p, 0xbeb3a0, floor, [
    [-1.07, 1.044],
    [-0.159, 1.05],
    [0.02, 2.172],
    [-0.823, 2.137],
    [-1.026, 1.89],
  ]);
  flagstone(p, 0xafa398, 0.091, [
    [-0.125, 1.053],
    [0.997, 1.036],
    [1.113, 1.892],
    [0.981, 2.188],
    [0.063, 2.172],
  ]);
  flagstone(p, 0xcbb29a, 0.081, [
    [1.028, -1.142],
    [1.941, -1.103],
    [2.179, -0.887],
    [2.212, 0.602],
    [1.007, 0.626],
  ]);
  flagstone(p, 0xbfb2a4, 0.085, [
    [1.36, 0.664],
    [2.192, 0.642],
    [2.203, 1.027],
    [1.36, 1.066],
  ]);
  flagstone(p, 0xb3aa9b, 0.089, [
    [1.118, 1.105],
    [2.185, 1.067],
    [2.137, 1.751],
    [1.787, 1.981],
    [1.19, 2.109],
  ]);
  const sill = counter(p, front, hatch, 0x72412d);
  const copies = newsRack(p);
  const well = feeder(sill);
  // The unsold editions accumulate on the counter, clear of the feed.
  const stack = joint(sill, -0.343, 0, 0.117);
  stack.name = 'Newspapers for sale';
  for (let i = 0; i < 5; i++)
    paper(stack, 0, 0.063 + i * 0.089, 0, -Math.PI / 2, 0x55738b, 0.106 * Math.cos(i * 3.6));
  const fresh = joint(root, -0.018, 0.876, 0.702);
  fresh.name = 'Evening edition';
  // A folded paper has a readable face on each side. The masthead
  // stays upright both when it faces the street and in the wall rack.
  paper(fresh, 0, 0, 0, 0, 0xb65536, 0);
  const back = group(fresh, 0.013, -0.015, -0.046, Math.PI);
  panel(back, milk, 0, 0, 0, 0.546, 0.468, 0.018, 0.031, CANVAS);
  print(back, 0xb65536);
  fresh.rotation.set(-Math.PI / 2, -0.065, 0);
  return (t, { phase, stock, service }) => {
    stack.scale.y = 0.196 + 0.804 * stock;
    well.visible = !!service;
    if (service) {
      const { x, y, z, tilt, yaw, bank, slide, seated, hold } = service;
      // The last display copy yields under the new one. Once they're
      // flush, the rack keeps the same front page through the next run.
      fresh.visible = seated < 1 || hold > 0;
      copies.position.z = fresh.visible ? -pocketDepth * slide : 0;
      fresh.position.set(x, y, z);
      fresh.rotation.set(tilt, yaw, bank, 'YXZ');
      return;
    }
    copies.position.z = 0;
    const push = ease(0.12, 0.73, phase);
    fresh.rotation.set(-Math.PI / 2, -0.065, 0, 'XYZ');
    fresh.position.set(-0.018, 0.957 + 0.072 * Math.sin(push * Math.PI) - 0.1 * push, 0.492 + 0.442 * push);
    fresh.visible = stock < 1 && phase < 0.972;
  };
}
