// Coordinates are in the stand's four-unit frame. The lever is low enough
// for the smallest operator and the nozzle ends over the cup, clear of its straw.
import { group, joint, rod, drum, box, GOLD } from './kit.js';
import { bead } from './sculpt.js';
import { lemonade } from './produce.js';
import { slab, teal, ink } from './plaster.js';
import { FOLDED, WOODGRAIN } from './timberline.js';

export function juiceBar(root) {
  const bar = joint(root);
  bar.name = 'Hand press';
  bar.visible = false;
  const body = group(bar, 0.539, 0.848, 0.372);
  slab(body, teal, 0, 0, 0, 0.49, 0.064, 0.514, 0.136, FOLDED);
  box(body, 0x365d59, 0.095, 0.354, 0.126, 0.131, 0.644, 0.128, 0.026, FOLDED);
  drum(body, 0x468373, 0, 0.217, 0, 0.169, 0.313, 0.145, FOLDED, 14);
  drum(body, 0xfac967, 0, 0.368, 0, 0.176, 0.102, 0.227, GOLD, 16);
  const pulp = joint(body, 0, 0.415, 0);
  bead(pulp, 0xffc015, 0, 0.067, 0, 0.175, 0.141, 0.16, FOLDED, 12);
  const plunger = joint(body, 0, 0.715, 0);
  plunger.name = 'Plunger';
  drum(plunger, teal, 0, 0, 0, 0.244, 0.143, 0.195, FOLDED, 14);
  drum(plunger, 0xce8b40, 0, -0.064, 0, 0.21, 0.047, 0.213, GOLD, 14);
  rod(plunger, 0x357263, [0.105, 0.017, 0.104], [0.12, 0.033, 0.241], 0.06, FOLDED);
  rod(body, 0x396c5c, [0.118, 0.066, 0.205], [0.118, 0.745, 0.205], 0.057, FOLDED);
  rod(body, 0xd49847, [-0.068, 0.203, 0.108], [-0.068, 0.203, 0.48], 0.076, GOLD);
  const lever = joint(body, -0.068, 0.203, 0.473);
  rod(lever, ink, [0, 0, 0], [-0.367, 0, 0], 0.031, WOODGRAIN, 0.034, 8);
  const grip = group(lever, -0.367, 0, 0);
  rod(grip, 0xce4926, [0, 0, -0.099], [0, 0, 0.099], 0.056, FOLDED, 0.055, 10);
  const knob = joint(grip);
  knob.name = 'Press grip';
  // A bent downspout and a short free jet, from the mouth to the drink.
  const elbow = group(bar, 0.471, 1.373, 0.239, Math.atan2(0.163, 0.634));
  drum(elbow, 0xd6953e, 0, -0.074, 0, 0.048, 0.196, 0.044, GOLD, 12);
  rod(elbow, 0xdf9f49, [0, 0, 0], [0, 0, -0.106], 0.049, GOLD);
  const tube = joint(elbow);
  const tap = joint(elbow);
  tap.name = 'Filling spout';
  rod(tube, 0xe5a74c, [0, 0, 0], [0, 0, -0.655], 0.034, GOLD);
  drum(tap, 0xbd803b, 0, -0.035, 0, 0.046, 0.118, 0.046, GOLD, 10);
  const stream = joint(tap, 0, -0.09, 0);
  stream.name = 'Juice stream';
  drum(stream, 0xffcc1d, 0, -0.116, 0, 0.026, 0.232, 0.033, 0, 8);
  // Call out a ready order with the desk bell at the free end of the bar.
  const bell = group(bar, 0.281, 0.848, 1.178);
  drum(bell, ink, 0, 0.025, 0, 0.171, 0.05, 0.167, WOODGRAIN, 12);
  bead(bell, 0xe99d2e, 0, 0.058, 0, 0.148, 0.093, 0.146, GOLD, 12);
  const button = joint(bell);
  button.name = 'Bell button';
  drum(button, ink, 0, -0.032, 0, 0.018, 0.058, 0.019, GOLD, 8);
  drum(button, 0xffd269, 0, 0, 0, 0.061, 0.033, 0.058, GOLD, 12);
  const glass = joint(bar);
  glass.name = 'Served glass';
  const cup = lemonade(glass, 0, 0, 0, 0.313, true);
  const liquid = cup.getObjectByName('Lemonade level');
  const cloth = joint(bar);
  cloth.name = 'Polishing cloth';
  slab(cloth, 0x88cbd1, 0, 0, 0, 0.205, 0.032, 0.212, 0.039, FOLDED);
  for (const s of [-1, 1]) box(cloth, 0xfff2cf, 0.065 * s, 0.031, 0, 0.014, 0.006, 0.188, 0.002, FOLDED);
  return (job) => {
    bar.visible = !!job;
    if (!job) return;
    const { push, pour, fill, drink } = job;
    cloth.position.set(0.267 + 0.008 * (job.cloth || 0), 0.848, -0.702 + 0.405 * (job.cloth || 0));
    cloth.rotation.y = 0.16 - 0.385 * (job.cloth || 0);
    tube.scale.z = 1 - 0.79 * job.retract;
    tap.position.z = -0.655 * tube.scale.z;
    plunger.position.y = 0.724 - 0.176 * push;
    pulp.scale.y = 1 - 0.58 * push;
    lever.rotation.z = -0.229 + 0.615 * push;
    button.position.y = 0.195 - 0.044 * job.ring;
    stream.visible = pour > 0.01;
    stream.scale.set(pour, 1, pour);
    glass.visible = job.size > 0.01;
    glass.scale.setScalar(Math.max(0.001, job.size));
    glass.position.set(drink.x, drink.y, drink.z);
    glass.rotation.set(0, drink.yaw, 0);
    liquid.scale.y = 0.147 + 0.853 * fill;
  };
}
