import * as T from 'three';
import { smooth, vec } from '../../scenery/core.js';
import { batch, drum } from './kit.js';
import { WOODGRAIN } from './timberline.js';
import { lemonade } from './produce.js';
import { grip } from './carry.js';

// Shared serving tray for the alternate workshop stands.
const templates = new WeakMap();
export function order(body, material) {
  if (!templates.has(material)) {
    const model = new T.Group();
    model.userData.joint = true;
    drum(model, 0x975226, 0, 0, 0, 0.176, 0.028, 0.174, WOODGRAIN, 14, 0.009);
    lemonade(model, 0, 0.015, 0, 0.224).rotation.y = 0.37;
    batch(model, material);
    templates.set(material, model);
  }
  const load = templates.get(material).clone();
  load.name = 'Order';
  load.visible = false;
  body.add(load);
  const palm = vec();
  // Keep the platter level as the shoulder girdle rocks. Solve both arms
  // against its rim so the wrists stay attached during turns and handoffs.
  return (arms, carry, lean, sway, reach, bow) => {
    load.visible = carry > 0.012;
    if (!load.visible) return;
    const weight = smooth(0.01, 0.72, carry);
    load.scale.setScalar(carry);
    load.rotation.set(-lean, -0.09 * reach, 0.033 * sway);
    load.position.set(0, 0.116 + 0.014 * sway - 0.042 * bow, 0.271 + 0.032 * bow);
    for (const arm of arms) {
      palm
        .set(arm.s * 0.15, 0.003, -0.036)
        .multiplyScalar(carry)
        .applyQuaternion(load.quaternion)
        .add(load.position);
      grip(arm, palm.x, palm.y, palm.z, weight);
    }
  };
}
