import { box, group, joint, relief, drum, rod, lathe, GOLD, STONE } from './kit.js';
import { boardWidth as pitch } from './cladding.js';
import { glow } from './effects.js';
import { crown } from './produce.js';
import {
  roofSeam,
  roofColors,
  iron,
  pine,
  spruce,
  bark,
  dusk,
  sun,
  WOODGRAIN,
  LIT,
  FOLDED,
} from './timberline.js';

// The hall is framed on a single board module. The front is fourteen
// boards wide and the ridge eighteen boards long. The joints on the roof
// fold straight down the flank, even where the entrance interrupts them.
const x = pitch * 7,
  z = pitch * 9,
  plinth = 0.149,
  eave = 2.262,
  rise = 0.839,
  ridge = eave + rise,
  jamb = 3 * pitch,
  lintel = eave - 0.221,
  sill = 0.768,
  head = 1.576,
  half = 5 * pitch,
  bellHead = 2.776,
  bellFoot = 1.838,
  throat = pitch * 2;

function lining(p) {
  for (const u of [-1, 1])
    for (const v of [-1, 0, 1]) {
      box(p, 0x97918d, (x - 0.136) * u, 0.064, (z - 0.137) * v, 0.192, 0.192, 0.19, 0.022, STONE);
    }
  box(p, iron, 0, 0.136, 0, 2 * x - 0.124, 0.124, 2 * z - 0.134, 0.011, FOLDED);
  box(p, dusk, 0, 1.094, 0, 2 * x - 1.96, 1.88, 2 * z - 0.87, 0.015, WOODGRAIN);
  // The dark lining is visible in the saw kerfs and through the two recesses.
  box(p, iron, 0, (eave + plinth) / 2, -z + 0.095, 2 * x - 0.087, eave - plinth, 0.083, 0, WOODGRAIN);
  box(p, iron, -x + 0.091, (eave + plinth) / 2, 0, 0.096, eave - plinth, 2 * jamb, 0, WOODGRAIN);
  // Stop the dark backing short of the two end walls. The last board
  // turns the corner over the lining, even at the far end of the loft.
  const end = z - 0.073;
  for (const s of [-1, 1]) {
    box(
      p,
      iron,
      s * (x - 0.091),
      (eave + plinth) / 2,
      -(end + jamb) / 2,
      0.096,
      eave - plinth,
      end - jamb,
      0.006,
      WOODGRAIN,
    );
    box(
      p,
      iron,
      s * (x - 0.091),
      (eave + plinth) / 2,
      (end + jamb) / 2,
      0.096,
      eave - plinth,
      end - jamb,
      0.006,
      WOODGRAIN,
    );
    box(p, iron, s * (x - 0.091), (eave + lintel) / 2, 0, 0.096, eave - lintel, 2 * jamb, 0.004, WOODGRAIN);
    box(
      p,
      iron,
      (s * (x + half)) / 2,
      (eave + plinth) / 2,
      z - 0.092,
      x - half,
      eave - plinth,
      0.093,
      0,
      WOODGRAIN,
    );
  }
  box(p, iron, 0, (sill + plinth) / 2, z - 0.092, 2 * half, sill - plinth, 0.092, 0, WOODGRAIN);
  box(p, iron, 0, (head + bellFoot) / 2, z - 0.092, 2 * half, bellFoot - head, 0.092, 0, WOODGRAIN);
  relief(
    p,
    iron,
    0,
    0,
    -0.228,
    [
      [-x + 0.041, eave - 0.03],
      [x - 0.041, eave - 0.03],
      [0, ridge - 0.028],
    ],
    2 * z - 0.581,
    0.002,
    WOODGRAIN,
  );
}

function shroud(p) {
  const gable = 0xead7b5,
    wall = 0xf5e3bd,
    roof = roofColors.slate;
  const offsets = [0, 0x030301, -0x020202, -0x040404, 0x040403, 0x010202, -0x030101];
  const top = (u) => ridge - (Math.abs(u) * rise) / x - 0.029;
  const cut = 0.0042;
  for (const s of [-1, 1]) {
    for (let i = -7; i < 7; i++) {
      const l = i * pitch + cut,
        r = (i + 1) * pitch - cut;
      const c = gable + offsets[((i + 8) * 5) % 7];
      const split = s > 0 && i >= -5 && i < 5;
      if (split)
        box(
          p,
          c,
          (l + r) / 2,
          (plinth + sill) / 2,
          s * (z - 0.034),
          pitch - 0.005,
          sill - plinth,
          0.068,
          0.006,
          WOODGRAIN,
        );
      const bell = s > 0 && i >= -2 && i < 2;
      if (bell)
        box(
          p,
          c,
          (l + r) / 2,
          (head + bellFoot) / 2,
          s * (z - 0.034),
          pitch - 0.005,
          bellFoot - head,
          0.068,
          0.006,
          WOODGRAIN,
        );
      const foot = bell ? bellHead : split ? head : plinth;
      const board = relief(
        p,
        c,
        0,
        0,
        s * (z - 0.035),
        [
          [l, foot + 0.004],
          [r, foot + 0.004],
          [r, top(r)],
          [l, top(l)],
        ],
        0.061,
        0.004,
        WOODGRAIN,
      );
      board.userData.axis = 1;
    }
    for (let i = -9; i < 9; i++) {
      const at = (i + 0.5) * pitch;
      const bottom = s === 1 && i >= -3 && i < 3 ? lintel : plinth;
      box(
        p,
        wall + offsets[((i + 10) * 3) % 7],
        s * (x - 0.032),
        (bottom + eave) / 2,
        at,
        0.065,
        eave - bottom,
        pitch - 0.004,
        0.007,
        WOODGRAIN,
      );
    }
    // Mitred roof boards wrap the arris without a raised cap.
    const mid = ridge - 0.038,
      angle = Math.atan2(rise, x),
      len = Math.hypot(x, rise);
    box(
      p,
      roof - 0x181815,
      0.499 * s * x,
      mid - rise / 2 - 0.052,
      0,
      len,
      0.109,
      2 * z - 0.056,
      0.004,
      WOODGRAIN,
    ).rotation.z = -s * angle;
    for (let j = -9; j < 9; j++) {
      const board = box(
        p,
        roof + offsets[((j + 10) * 3) % 7],
        s * (x / 2 - 0.004),
        mid - rise / 2 + 0.006,
        (j + 0.5) * pitch,
        len + 0.004,
        0.069,
        pitch,
        0.012,
        WOODGRAIN,
      );
      roofSeam(board, false);
      board.rotation.z = -s * angle;
    }
  }
}

// Flagstones wrap the public corner. Let the outside corner break back
// in two cuts like the weathered stones at the shoreline.
function landing(p) {
  function slab(c, h, points) {
    const depth = h - 0.018;
    const base = relief(
      p,
      c,
      0,
      (h - 0.024) / 2,
      0,
      points.map(([x, z]) => [x, -z]),
      depth,
      0.014,
      STONE,
    );
    base.rotation.x = -Math.PI / 2;
  }
  slab(0xb1a497, 0.169, [
    [1.196, -0.739],
    [1.828, -0.734],
    [1.86, -0.683],
    [1.851, 0.711],
    [1.22, 0.698],
  ]);
  slab(0x989090, 0.113, [
    [1.897, -0.607],
    [2.053, -0.592],
    [2.092, -0.515],
    [2.103, 0.631],
    [1.91, 0.682],
  ]);
  slab(0xc0ab94, 0.17, [
    [1.222, 0.746],
    [1.848, 0.762],
    [1.835, 1.811],
    [1.771, 1.945],
    [1.534, 2.072],
    [1.013, 2.079],
    [0.988, 1.574],
    [1.222, 1.574],
  ]);
  slab(0xb3a491, 0.167, [
    [-0.234, 1.563],
    [0.939, 1.555],
    [0.962, 2.082],
    [0.843, 2.109],
    [-0.231, 2.025],
    [-0.252, 1.978],
  ]);
  slab(0xaaa096, 0.184, [
    [-1.023, 1.563],
    [-0.288, 1.567],
    [-0.311, 1.988],
    [-0.882, 1.971],
    [-1.022, 1.901],
  ]);
}

// The sliding leaf can disappear between the pale siding and the lobby.
function lobby(p, leaf, trim) {
  const q = group(p, x, 0, 0, Math.PI / 2);
  const h = lintel - plinth,
    cy = plinth + 0.5 * h;
  const depth = 0.871;
  for (const s of [-1, 1]) {
    box(q, trim, s * (jamb - 0.015), cy, -0.089, 0.029, h, 0.204, 0.003, FOLDED);
    box(q, dusk, s * jamb, cy, -depth * 0.5, 0.066, h, depth, 0.007, WOODGRAIN);
    const count = 6;
    for (let j = 0; j < count; j++) {
      const light = [0x68422f, 0x9c5324, 0xdf8741, 0xf9b951, 0xffce7b, 0xffc47a][j];
      box(
        q,
        light,
        s * (jamb - 0.056),
        cy,
        -0.142 - ((j + 0.5) * 0.726) / count,
        0.063,
        h - 0.055,
        0.726 / count - 0.008,
        0.004,
        s > 0 ? LIT : WOODGRAIN,
      );
    }
  }
  box(q, trim, 0, lintel - 0.015, -0.151, jamb * 2, 0.032, 0.316, 0.006, FOLDED);
  box(q, bark, 0, plinth + 0.002, -depth * 0.415, jamb * 2, 0.069, depth + 0.079, 0.006, WOODGRAIN);
  for (let i = 0; i < 7; i++) {
    box(
      q,
      i % 2 ? pine : spruce,
      0,
      plinth + 0.047,
      0.024 - i * 0.135,
      2 * jamb - 0.087,
      0.026,
      0.131,
      0.004,
      WOODGRAIN,
    );
  }
  box(q, trim, 0, plinth + 0.047, 0.103, 2 * jamb - 0.024, 0.027, 0.057, 0.004, FOLDED);
  box(q, dusk, 0, cy, -depth - 0.045, jamb * 2, h, 0.086, 0.002, WOODGRAIN);
  const row = (h - 0.09) / 9;
  for (let i = 0; i < 9; i++) {
    const v = plinth + 0.049 + (i + 0.5) * row;
    const c = i < 2 ? 0xb46a36 : [sun, 0xfec16e, 0xf7b064, 0xfab15a][i % 4];
    box(q, c, 0, v, -depth, jamb * 2 - 0.038, row - 0.006, 0.031, 0.002, LIT);
  }
  // At this angle only the back of the built-in oak bench is visible.
  box(q, 0xc87538, 0, plinth + 0.302, -depth + 0.077, jamb * 2 - 0.154, 0.093, 0.208, 0.009, WOODGRAIN);
  box(q, spruce, 0, plinth + 0.353, -depth + 0.077, jamb * 2 - 0.144, 0.022, 0.222, 0.003, LIT);
  const door = joint(q, 0, cy, -0.051);
  door.name = 'Sliding oak door';
  for (let i = 0; i < 5; i++) {
    box(
      door,
      i % 2 ? leaf - 0x050502 : leaf,
      -(i + 0.5) * pitch,
      0,
      0,
      pitch - 0.004,
      h - 0.088,
      0.055,
      0.005,
      WOODGRAIN,
    );
  }
  box(door, iron, -0.016, 0, 0, 0.032, h - 0.071, 0.069, 0.004, FOLDED);
  const handle = -0.273;
  for (const offset of [-0.188, 0.188])
    rod(door, bark, [-0.079, handle + offset, 0.018], [-0.079, handle + offset, 0.068], 0.018, GOLD, 0.016, 8);
  rod(door, 0xcf8b3f, [-0.079, handle - 0.2, 0.076], [-0.079, handle + 0.2, 0.076], 0.021, GOLD, 0.021, 8);
  landing(p);
  const pool = glow(q, 0.163, 0.433, 0.162, 1.527);
  return (open) => {
    door.position.x = -0.112 - 0.315 * open;
    pool(0.226 + 0.118 * open);
  };
}

function cashier(p, trim) {
  const q = group(p, 0, sill, z);
  const h = head - sill;
  box(q, dusk, 0, h * 0.5, -0.373, half * 2, h, 0.053, 0.007, WOODGRAIN);
  for (let i = 0; i < 4; i++) {
    box(
      q,
      [0xc37635, 0xf3ae56, 0xffdc98, 0xffcf94][i],
      0,
      h * (0.125 + 0.25 * i),
      -0.284,
      half * 2,
      0.25 * h - 0.006,
      0.026,
      0.003,
      LIT,
    );
  }
  for (const s of [-1, 1]) {
    box(q, trim, s * (half - 0.015), h / 2, -0.138, 0.038, h, 0.306, 0.004, FOLDED);
    box(q, pine, s * (half - 0.041), h / 2, -0.184, 0.018, h - 0.027, 0.237, 0.004, WOODGRAIN);
  }
  box(q, trim, 0, h - 0.013, -0.136, half * 2, 0.029, 0.303, 0.004, FOLDED);
  box(q, trim, 0, 0.012, -0.133, half * 2 + 0.012, 0.084, 0.38, 0.009, FOLDED);
  box(q, 0x864738, 0, 0.059, -0.138, half * 2 - 0.051, 0.029, 0.348, 0.004, WOODGRAIN);
  box(q, trim, 0, 0.082, 0.031, half * 2 - 0.038, 0.077, 0.039, 0.004, FOLDED);

  // Seen through the horizontal opening, the piles share a single
  // stock transform with the balance displayed in the player's treasury.
  const cash = joint(q, 0, 0.071, 0);
  cash.name = 'Treasury';
  for (const [u, v, count] of [
    [-0.371, -0.164, 4],
    [-0.154, -0.149, 7],
    [0.099, -0.131, 10],
    [0.327, -0.151, 3],
    [0.536, -0.143, 6],
  ]) {
    // Only the upper face of each pile is ever exposed. Keep the
    // chamfered edges underneath and use the village mint's lemon stamp.
    for (let i = 0; i < count - 1; i++) {
      lathe(
        cash,
        [0xffbf28, 0xc88114, 0xe9a016][i % 3],
        u,
        0.043 * i,
        v,
        [
          [0.084, 0],
          [0.092, 0.008],
          [0.092, 0.035],
          [0.084, 0.043],
        ],
        GOLD,
        14,
      );
    }
    const top = crown(cash, u, 0.043 * (count - 1) + 0.024, v, 0.187);
    top.rotation.set(-Math.PI * 0.5, 0.0, 0.81 + 0.22 * Math.sin(count * 2.4));
  }
  const glint = glow(q, 0.073, 0.301, 0.062, 1.626);
  return (stock) => {
    cash.visible = stock > 0;
    cash.scale.y = 0.138 + 0.862 * Math.sqrt(stock);
    glint(0.111 + 0.132 * stock);
  };
}

export function hall(root) {
  const p = group(root, -0.19, 0, -0.209);
  lining(p);
  shroud(p);
  const invite = lobby(p, 0xb2452d, roofColors.oxide),
    count = cashier(p, roofColors.oxide),
    chime = bell(p, roofColors.oxide);
  return (t, { stock, portrait, arrival = 0 }) => {
    invite(portrait ? 0.62 : arrival);
    count(stock);
    chime(t, stock, portrait);
  };
}

// A small bronze town bell sits within the depth of the end wall.
function bell(p, trim) {
  const bay = group(p, 0, bellFoot, z);
  const height = bellHead - bellFoot;
  box(bay, dusk, 0, height / 2, -0.415, throat * 2, height, 0.09, 0.003, WOODGRAIN);
  for (const s of [-1, 1]) {
    box(bay, trim, s * (throat - 0.016), height / 2, -0.213, 0.021, height, 0.398, 0.003, WOODGRAIN);
    box(bay, trim, s * (throat - 0.011), height / 2, -0.028, 0.022, height, 0.086, 0.003, FOLDED);
  }
  box(bay, trim, 0, 0.026, -0.18, throat * 2, 0.06, 0.432, 0.006, FOLDED);
  box(bay, trim, 0, 0.057, -0.166, throat * 2 - 0.079, 0.014, 0.364, 0.003, WOODGRAIN);
  box(bay, trim, 0, height - 0.165, -0.059, 0.716, 0.076, 0.087, 0.008, WOODGRAIN);
  const cradle = joint(bay, -0.038, height - 0.168, -0.056);
  cradle.scale.set(0.834, 0.81, 0.834);
  cradle.name = 'Town bell';
  const bronze = 0xecac48;
  rod(cradle, iron, [0, 0, 0], [0, -0.179, 0], 0.038, FOLDED, 0.038, 10);
  lathe(
    cradle,
    bronze,
    0,
    0,
    0,
    [
      [0.008, -0.17],
      [0.08, -0.17],
      [0.137, -0.215],
      [0.152, -0.306],
      [0.178, -0.463],
      [0.225, -0.528],
      [0.241, -0.541],
      [0.24, -0.565],
      [0.202, -0.565],
      [0.163, -0.504],
      [0.129, -0.327],
      [0, -0.327],
    ].reverse(),
    GOLD,
    14,
  );
  drum(cradle, 0xe8bb61, 0, -0.519, 0, 0.221, 0.018, 0.207, GOLD, 14, 0.003);
  rod(cradle, bronze, [0, -0.447, 0], [0, -0.631, 0], 0.016, GOLD, 0.024, 10);
  drum(cradle, bronze, 0, -0.641, 0, 0.052, 0.069, 0.053, GOLD, 12, 0.019);
  // One damped swing when the balance rises, even for a whole batch.
  let previous,
    paid = -Infinity;
  return (t, stock, portrait) => {
    if (!portrait && stock > previous) paid = t;
    if (!portrait) previous = stock;
    const age = t - paid;
    const swing = age >= 0 && age < 3.8 ? 0.233 * Math.exp(-age * 1.22) * Math.sin(age * 8) : 0;
    cradle.rotation.z = 0.024 * Math.sin(t * 2.62) + swing;
    cradle.rotation.x = -0.058 + 0.29 * swing;
  };
}
