import { TAU } from '../../scenery/core.js';
import { group, joint, box, drum, rod, STONE, GOLD } from './kit.js';
import { boardWidth as board, workshop, slot, reveal } from './cladding.js';
import { slab, ease } from './plaster.js';
import { roofColors, ash, dusk, iron, WOODGRAIN, FOLDED, LIT } from './timberline.js';
import { lobby } from './hall.js';

// Lemon Bay's factory runs on the village millrace. Retain the loft,
// timber wheel, handrail and the runner driven by the submerged shaft.
export { mill as factory } from './mill.js';

function clock(p, front, y) {
  const face = group(p, 0, y, front);
  reveal(face, 0x72422c, 0, 0, 0, 0.994, 0.994, 0.494, 0.112);
  const disc = (c, z, r, depth, finish) => {
    drum(face, c, 0, 0, z, r, depth, r, finish, 14, 0.009).rotation.x = Math.PI / 2;
  };
  disc(dusk, -0.104, 0.498, 0.071, WOODGRAIN);
  disc(0xe7a34a, -0.064, 0.444, 0.044, GOLD);
  disc(0xffebbc, -0.038, 0.397, 0.028, LIT);
  for (let i = 0; i < 12; i++) {
    const tick = group(face);
    tick.rotation.z = (i * TAU) / 12;
    box(tick, ash, 0, 0.335, -0.02, 0.028, i % 3 ? 0.04 : 0.079, 0.014, 0.005, FOLDED);
  }
  const hour = joint(face),
    minute = joint(face);
  hour.name = 'Office hours';
  minute.name = 'Office minutes';
  box(hour, iron, 0, 0.102, -0.003, 0.048, 0.267, 0.019, 0.009, FOLDED);
  box(minute, iron, 0, 0.125, 0.016, 0.039, 0.339, 0.017, 0.007, FOLDED);
  disc(0xf2b652, 0.036, 0.049, 0.027, GOLD);
  return (phase) => {
    hour.rotation.z = 1.064 - phase * TAU;
    minute.rotation.z = -0.659 - phase * TAU * 12;
  };
}

// A pillar box on the corner flagstone. The centre seam opens inwards,
// so a packet can fall between the leaves without passing through a lid.
function dispatch(root) {
  const post = joint(root, 1.323, 0.506, 1.495);
  post.name = 'Dispatch box';
  post.visible = false;
  const oxide = 0xb44130,
    trim = 0x76302a,
    brass = 0xe7a64b;
  slab(post, ash, 0, -0.336, 0, 0.492, 0.045, 0.348, 0.061, FOLDED);
  slab(post, trim, 0, -0.295, 0, 0.448, 0.039, 0.304, 0.044, FOLDED);
  const lids = [];
  for (const s of [-1, 1]) {
    box(post, oxide, 0.205 * s, -0.148, 0, 0.04, 0.258, 0.278, 0.016, FOLDED);
    box(post, oxide, 0, -0.148, 0.12 * s, 0.421, 0.258, 0.039, 0.014, FOLDED);
    box(post, trim, 0.209 * s, -0.016, 0, 0.049, 0.043, 0.304, 0.013, FOLDED);
    box(post, trim, 0, -0.016, 0.136 * s, 0.445, 0.043, 0.032, 0.013, FOLDED);
    const leaf = joint(post, 0.184 * s, -0.012, 0);
    box(leaf, brass, -0.092 * s, 0, 0, 0.18, 0.014, 0.228, 0.006, GOLD);
    lids.push(leaf);
  }
  // Raised envelope on the street face and a pivoting pickup flag.
  box(post, 0xffecbd, 0, -0.147, 0.142, 0.249, 0.141, 0.023, 0.011, FOLDED);
  for (const side of [-1, 1])
    rod(post, trim, [-0.116 * side, -0.089, 0.152], [0, -0.166, 0.152], 0.008, FOLDED, 0.008, 6);
  const signal = joint(post, 0.251, -0.06, -0.124);
  signal.name = 'Outgoing mail';
  rod(signal, brass, [0, 0, 0], [0, 0.287, 0], 0.016, GOLD, 0.016, 8);
  rod(signal, brass, [-0.041, 0, 0], [0.025, 0, 0], 0.042, GOLD, 0.042, 10);
  // A short bell crank lets the clerk raise the street flag from behind.
  rod(signal, brass, [0, 0, 0], [0, 0.019, -0.11], 0.018, GOLD, 0.018, 8);
  rod(signal, trim, [0, 0.019, -0.11], [0.069, 0.019, -0.11], 0.023, FOLDED, 0.026, 9);
  box(signal, 0xd33c24, 0, 0.25, 0.056, 0.029, 0.093, 0.135, 0.012, FOLDED);
  const packet = joint(post);
  packet.name = 'Sealed packet';
  box(packet, 0xb87a42, 0, -0.016, 0, 0.267, 0.039, 0.169, 0.01, WOODGRAIN);
  box(packet, 0xffe6b8, 0, 0.013, 0, 0.268, 0.033, 0.168, 0.009, FOLDED);
  box(packet, oxide, 0, 0, 0, 0.036, 0.071, 0.173, 0.005, FOLDED);
  box(packet, oxide, 0, 0, 0, 0.272, 0.072, 0.023, 0.005, FOLDED);
  drum(packet, brass, 0, 0.041, 0, 0.032, 0.012, 0.03, GOLD, 10, 0.004);
  return (job) => {
    post.visible = !!job;
    if (!job) return;
    const { lid, flag, letter } = job;
    lids[0].rotation.z = -1.54 * lid;
    lids[1].rotation.z = 1.54 * lid;
    signal.rotation.x = 1.545 * (1 - flag);
    packet.position.set(letter.x - post.position.x, letter.y - post.position.y, letter.z - post.position.z);
    packet.rotation.set(letter.tilt, letter.yaw, 0, 'YXZ');
  };
}

export function tower(root) {
  // Extend Town Hall's actual floor plan vertically. Daylight enters
  // through three floors of cut-in office windows under the slate fold.
  const p = group(root, -0.19, 0, -0.209);
  const x = 7 * board,
    z = 9 * board,
    floor = 0.149;
  const front = 4.5 * board,
    side = 5.5 * board,
    height = 0.381;
  const windows = [1.188, 2.35, 3.156];
  const clockY = 4.114;
  const light = (half, mid) => [-half, half, mid - height / 2, mid + height / 2];
  slab(p, 0x91847a, 0, -0.017, 0, 2 * x - 0.105, floor + 0.051, 2 * z - 0.11, 0.207, STONE);
  workshop(p, {
    left: -x,
    right: x,
    back: -z,
    front: z,
    floor,
    radius: 0.277,
    wood: 0xe3bc8b,
    roof: roofColors.slate,
    ridge: [0, 5.201],
    eaves: [3.918, 3.918],
    bays: 6,
    entry: [...windows.map((y) => light(front, y)), [-0.497, 0.497, clockY - 0.497, clockY + 0.497]],
    east: [[-3 * board, 3 * board, floor, 2.041], ...windows.slice(1).map((y) => light(side, y))],
  });
  for (const [i, y] of windows.entries()) {
    slot(p, 0, y, z, 2 * front, height, 0);
    if (i) slot(p, x, y, 0, 2 * side, height, Math.PI / 2);
  }
  const door = lobby(p, 0x8a482f, 0x733f32);
  const hands = clock(p, z, clockY);
  const mail = dispatch(root);
  return (t, { phase, portrait, service }) => {
    hands(portrait ? 0 : phase);
    const open = portrait ? 0.66 : ease(0.657, 0.798, phase) * (1 - ease(0.883, 0.999, phase));
    // Town Hall's slider starts ajar. The clerk uses its whole rail.
    door(service ? -1.712 + 2.84 * service.door : open);
    mail(service);
  };
}
