import { group, joint, rod, drum, band, timber, WOOD, STONE } from '../../game/objects/kit.js';
import { surface, tone, bead } from '../../game/objects/sculpt.js';
import { cottage, slab, panel, slit, pot, wood, honey, night, spruce } from './terrace.js';
import { TAU, smooth } from '../../scenery/core.js';
import { sack } from '../../game/objects/produce.js';

// A covered mill race runs along the gable end. Water arrives from
// the high channel and drives the mill before returning under the floor.
function granary(root) {
  const p = group(root, -0.224, 0, -0.569);
  cottage(p, {
    width: 2.819,
    depth: 2.061,
    eave: 2.276,
    rise: 1.05,
    ridge: 0.241,
    tiles: 0xb76b2b,
    pitch: 0.457,
    curve: 0.226,
  });
  slit(p, 0.229, 2.687, 1.021, 0.198, 0.379);
  slit(p, 0.989, 1.586, 1.011, 0.179, 0.493);
  slab(p, honey, 0.986, 1.268, 1.021, 0.488, 0.078, 0.227, 0.043, 0.019, WOOD);
  const side = group(p, 1.413, 0, -0.206, Math.PI / 2);
  panel(side, wood, 0, 1.486, 0, 1.066, 1.013, 0.11, 0.215, WOOD);
  panel(side, night, 0, 1.457, 0.037, 0.93, 0.892, 0.074, 0.164);
  panel(side, 0xfcb657, -0.183, 1.544, 0.083, 0.415, 0.635, 0.033, 0.084);
  panel(side, spruce, 0.331, 1.483, 0.107, 0.547, 0.908, 0.072, 0.111);
  slab(side, honey, 0.034, 1.029, 0.101, 1.211, 0.108, 0.282, 0.049, 0.014, WOOD);
  pot(root, 1.44, 0.019, -1.152, 0.871, 0x267890, 0xffc241);
  pot(root, 1.557, 0.016, -0.598, 0.664, 0xc36934);
}

function wheel(root) {
  const p = group(root, -0.643, 1.283, 1.031);
  const color = 0x94522f;
  rod(p, wood, [0, 0, -0.688], [0, 0, 0.373], 0.13, WOOD, 0.13, 12);
  const rotor = joint(p);
  for (const [z, r, h, d, c] of [
    [-0.226, 1.027, 0.112, 0.127, color],
    [0.226, 1.027, 0.112, 0.127, honey],
    [0.221, 0.927, 0.112, 0.042, wood],
    [0.219, 1.032, 0.114, 0.042, wood],
  ]) {
    band(rotor, c, 0, 0, z, r, h, d, WOOD, 16).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 16; i++) {
    const spoke = group(rotor);
    spoke.rotation.z = (i * TAU) / 16;
    const paddle = slab(spoke, honey, 0, 0.986, 0, 0.123, 0.226, 0.553, 0.039, 0.014, WOOD);
    paddle.rotation.z = -0.232;
    if (i % 2 === 0) {
      timber(spoke, color, 0, 0.506, 0, 0.121, 0.889, 0.216, 0.028);
      bead(spoke, 0x673621, 0, 0.98, 0.285, 0.039, 0.039, 0.021, 0, 6);
    }
  }
  for (const [z, r, d, c] of [
    [0, 0.235, 0.586, wood],
    [0.284, 0.211, 0.115, honey],
    [0.346, 0.126, 0.078, 0x653e32],
  ])
    drum(rotor, c, 0, 0, z, r, d, r, WOOD, 10).rotation.x = Math.PI / 2;
  slab(root, 0xb98e6c, -0.797, 0.131, 1.026, 2.022, 0.246, 1.145, 0.309, 0.027, STONE);
  slab(root, 0x3796aa, -0.796, 0.25, 1.026, 1.823, 0.069, 0.943, 0.223, 0.016);
  for (const z of [0.471, 1.556]) {
    slab(root, 0xd1ad8a, -0.794, 0.196, z, 2.082, 0.366, 0.167, 0.074, 0.037, STONE);
  }
  slab(root, 0xc79c73, -1.728, 0.218, 1.017, 0.225, 0.401, 1.08, 0.103, 0.044, STONE);
  slab(root, 0xc79c73, 0.134, 0.191, 1.017, 0.177, 0.369, 1.066, 0.071, 0.038, STONE);
  const spout = group(root, -1.568, 2.272, 0.627);
  slab(spout, wood, 0, 0, 0, 0.45, 0.108, 0.713, 0.068, 0.023, WOOD);
  for (const x of [-0.207, 0.207]) timber(spout, honey, x, 0.078, 0, 0.081, 0.177, 0.704, 0.021);
  const profile = [
    [-0.152, 0.103],
    [0.31, 0.11],
    [0.421, 0.101],
    [0.48, 0.046],
    [0.503, -0.116],
    [0.51, -0.315],
    [0.499, -0.514],
    [0.481, -0.746],
  ];
  surface(
    spout,
    0x4db1c2,
    6,
    7,
    (u, v) => {
      const [z, h] = profile[Math.round(v * 7)];
      const wave = Math.sin(3 * u * Math.PI);
      return [
        (u - 0.5) * (0.358 - 0.121 * v),
        h + 0.008 * wave,
        z + 0.042 * v * wave,
        tone(0.91 + 0.27 * v + 0.081 * wave),
      ];
    },
    0,
    false,
    true,
  );
  const splash = joint(root, -1.578, 1.814, 1.138);
  for (let i = 0; i < 5; i++)
    bead(
      splash,
      0xade5e3,
      0.061 * (i - 2),
      0.044 * Math.cos(i * 1.744),
      0.078 * Math.sin(i * 2.516),
      0.066,
      0.09,
      0.077,
      0,
      6,
    );
  const spray = joint(root, -0.197, 0.296, 1.233);
  for (let i = 0; i < 5; i++)
    bead(
      spray,
      0x9cdce3,
      0.103 * (i - 2),
      0.027 * Math.cos(i * 1.113),
      0.083 * Math.sin(i * 2.41),
      0.074,
      0.038,
      0.068,
      0,
      6,
    );
  return (t) => {
    rotor.rotation.z = t * 0.63;
    splash.scale.y = 0.919 + 0.227 * Math.sin(t * 10.08);
    spray.position.y = 0.327 + 0.057 * Math.sin(t * 10.08 + 0.947);
    spray.scale.y = 0.907 + 0.483 * Math.cos(t * 10.08);
  };
}

function grinder(root) {
  const p = group(root, 1.318, 0, 0.958);
  p.scale.setScalar(0.831);
  drum(p, wood, 0, 0.282, 0, 0.597, 0.547, 0.671, WOOD, 12, 0.061);
  band(p, 0xb36e41, 0, 0.522, 0, 0.724, 0.223, 0.106, WOOD, 14);
  drum(p, 0xd9c5a5, 0, 0.678, 0, 0.732, 0.217, 0.693, STONE, 14, 0.041);
  drum(p, 0xf0dcb7, 0, 0.794, 0, 0.542, 0.023, 0.547, 0, 14);
  const runner = joint(p, 0, 0.766, 0);
  runner.name = 'Runner stone';
  rod(runner, wood, [0, -0.019, 0], [0, 0.441, 0], 0.079, WOOD, 0.071, 8);
  rod(runner, honey, [0, 0.286, -0.394], [0, 0.286, 0.561], 0.063, WOOD, 0.064, 8);
  const axle = group(runner, 0, 0.286, 0.384);
  axle.rotation.x = Math.PI / 2;
  const stone = joint(axle);
  stone.name = 'Grinding wheel';
  drum(stone, 0x997e78, 0, 0, 0, 0.261, 0.224, 0.261, STONE, 13, 0.031);
  for (const side of [-1, 1]) {
    drum(stone, 0xc5a890, 0, side * 0.102, 0, 0.157, 0.05, 0.157, STONE, 12);
    drum(stone, wood, 0, side * 0.129, 0, 0.079, 0.072, 0.079, WOOD, 7);
  }
  const a = group(runner, 0, 0.263, -0.376);
  a.rotation.x = 0.062;
  slab(a, 0xb17543, 0, -0.093, 0, 0.392, 0.209, 0.101, 0.044, 0.017, WOOD);
  const bag = joint(root, 0.551, 0.031, 1.618, 0.894);
  bag.name = 'Flour bag';
  sack(bag, 0, 0, 0, 0.852, 0, true);
  return (t, phase) => {
    runner.rotation.y = t * 0.813;
    stone.rotation.y = (-t * 0.813 * 0.384) / 0.261;
    bag.scale.y = 0.596 + 0.572 * smooth(0.029, 0.843, phase) - 0.572 * smooth(0.938, 0.999, phase);
  };
}

export function mill(root) {
  granary(root);
  const current = wheel(root),
    grind = grinder(root);
  return (t, { phase }) => {
    current(t);
    grind(t, phase);
  };
}
