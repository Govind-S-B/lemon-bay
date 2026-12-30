import { pulse } from '../characters/steps.js';
import {
  TAU, both, group, joint, part, hidden, carry,
  box, rod, disc, spokes, tier, boardWidth as board, plank, plate, reveal, slot,
  slab, ash, iron, dusk, GOLD, WOODGRAIN, FOLDED, LIT,
} from './cladding.js';
import { civicHall, lobby } from './hall.js';

export { mill as factory } from './mill.js';

function clock(p, front, y) {
  const face = group(p, 0, y, front);
  reveal(face, 0x72422c, 0, 0, 0, 0.994, 0.994, 0.494, 0.112);
  const dial = (c, z, r, depth, finish) => disc(face, c, z, r, depth, finish, 14, 0.009);
  dial(dusk, -0.104, 0.498, 0.071, WOODGRAIN);
  dial(0xe7a34a, -0.064, 0.444, 0.044, GOLD);
  dial(0xffebbc, -0.038, 0.397, 0.028, LIT);
  spokes(face, 12, (tick, i) => {
    plate(tick, ash, 0, 0.335, -0.02, 0.028, i % 3 ? 0.04 : 0.079, 0.014);
  });
  const hour = part(face, 'Office hours'),
    minute = part(face, 'Office minutes');
  plate(hour, iron, 0, 0.102, -0.003, 0.048, 0.267, 0.019, 0.009);
  plate(minute, iron, 0, 0.125, 0.016, 0.039, 0.339, 0.017, 0.007);
  dial(0xf2b652, 0.036, 0.049, 0.027, GOLD);
  return (phase) => {
    hour.rotation.z = 1.064 - phase * TAU;
    minute.rotation.z = -0.659 - phase * TAU * 12;
  };
}

// A pillar box on the corner flagstone. The centre seam opens inwards,
// so a packet can fall between the leaves without passing through a lid.
function dispatch(root) {
  const post = hidden(root, 'Dispatch box', 1.323, 0.506, 1.495);
  const oxide = 0xb44130,
    trim = 0x76302a,
    brass = 0xe7a64b;
  slab(post, ash, 0, -0.336, 0, 0.492, 0.045, 0.348, 0.061, FOLDED);
  slab(post, trim, 0, -0.295, 0, 0.448, 0.039, 0.304, 0.044, FOLDED);
  const lids = [];
  for (const s of both) {
    plate(post, oxide, 0.205 * s, -0.148, 0, 0.04, 0.258, 0.278, 0.016);
    plate(post, oxide, 0, -0.148, 0.12 * s, 0.421, 0.258, 0.039, 0.014);
    plate(post, trim, 0.209 * s, -0.016, 0, 0.049, 0.043, 0.304, 0.013);
    plate(post, trim, 0, -0.016, 0.136 * s, 0.445, 0.043, 0.032, 0.013);
    const leaf = joint(post, 0.184 * s, -0.012);
    box(leaf, brass, -0.092 * s, 0, 0, 0.18, 0.014, 0.228, 0.006, GOLD);
    lids.push(leaf);
  }
  // Raised envelope on the street face and a pivoting pickup flag.
  plate(post, 0xffecbd, 0, -0.147, 0.142, 0.249, 0.141, 0.023, 0.011);
  for (const side of both)
    rod(post, trim, [-0.116 * side, -0.089, 0.152], [0, -0.166, 0.152], 0.008, FOLDED, 6);
  const signal = part(post, 'Outgoing mail', 0.251, -0.06, -0.124);
  rod(signal, brass, [0, 0, 0], [0, 0.287, 0], 0.016, GOLD, 8);
  rod(signal, brass, [-0.041, 0, 0], [0.025, 0, 0], 0.042, GOLD, 10);
  // A short bell crank lets the clerk raise the street flag from behind.
  rod(signal, brass, [0, 0, 0], [0, 0.019, -0.11], 0.018, GOLD, 8);
  rod(signal, trim, [0, 0.019, -0.11], [0.069, 0.019, -0.11], 0.023, FOLDED, 9, 0.026);
  plate(signal, 0xd33c24, 0, 0.25, 0.056, 0.029, 0.093, 0.135, 0.012);
  const packet = part(post, 'Sealed packet');
  plank(packet, 0xb87a42, 0, -0.016, 0, 0.267, 0.039, 0.169, 0.01);
  plate(packet, 0xffe6b8, 0, 0.013, 0, 0.268, 0.033, 0.168, 0.009);
  plate(packet, oxide, 0, 0, 0, 0.036, 0.071, 0.173);
  plate(packet, oxide, 0, 0, 0, 0.272, 0.072, 0.023);
  tier(packet, brass, 0.041, 0.032, 0.012, 0.03, GOLD, 10, 0.004);
  return (job) => {
    post.visible = !!job;
    if (!job) return;
    const { lid, flag, letter } = job;
    lids[0].rotation.z = -1.54 * lid;
    lids[1].rotation.z = 1.54 * lid;
    signal.rotation.x = 1.545 * (1 - flag);
    carry(packet, letter);
    packet.position.sub(post.position);
  };
}

export function tower(root) {
  // Extend Town Hall's actual floor plan vertically. Daylight enters
  // through three floors of cut-in office windows under the slate fold.
  const front = 4.5 * board,
    side = 5.5 * board,
    height = 0.381;
  const windows = [1.188, 2.35, 3.156];
  const clockY = 4.114;
  const light = (half, mid) => [-half, half, mid - height / 2, mid + height / 2];
  const { p, x, z } = civicHall(
    root,
    0xe3bc8b,
    5.201,
    3.918,
    [...windows.map((y) => light(front, y)), [-0.497, 0.497, clockY - 0.497, clockY + 0.497]],
    windows.slice(1).map((y) => light(side, y)),
  );
  for (const [i, y] of windows.entries()) {
    slot(p, 0, y, z, 2 * front, height, 0);
    if (i) slot(p, x, y, 0, 2 * side, height, TAU / 4);
  }
  const door = lobby(p, 0x8a482f, 0x733f32);
  const hands = clock(p, z, clockY);
  const mail = dispatch(root);
  return (t, { phase, portrait, service }) => {
    hands(portrait ? 0 : phase);
    const open = portrait ? 0.66 : pulse(phase, 0.657, 0.798, 0.883, 0.999);
    // Town Hall's slider starts ajar. The clerk uses its whole rail.
    door(service ? -1.712 + 2.84 * service.door : open);
    mail(service);
  };
}
