import { joint, drum, band, ball, GOLD, batch, LEATHER } from './kit.js';
import { vec, smooth } from '../../scenery/core.js';
import { crown } from './produce.js';
import { holdAt } from './carry.js';

// A drawstring takings bag. The clasp and rope follow the pouch as the
// worker lifts it to the window. One mesh serves every trip in the village.
const patterns = new WeakMap();
export function takings(body, limbs, material) {
  let purse, coins;
  return (deposit, treasury) => {
    if (!deposit || !deposit.carry) {
      if (purse) purse.visible = false;
      if (coins) for (const coin of coins) coin.visible = false;
      return;
    }
    if (!purse) {
      if (!patterns.has(material)) {
        const p = joint(body);
        p.removeFromParent();
        ball(p, 0xb35a2d, 0, -0.012, 0, 0.121, 0.119, 0.106, LEATHER, 2);
        drum(p, 0x924a28, 0, 0.101, 0, 0.053, 0.085, 0.092, LEATHER, 12);
        band(p, 0xffbb39, 0, 0.085, 0, 0.075, 0.024, 0.016, GOLD, 12);
        drum(p, 0xffbf38, 0, -0.023, 0.103, 0.044, 0.017, 0.044, GOLD, 12).rotation.x = 1.571;
        batch(p, material);
        const coin = joint(body);
        coin.removeFromParent();
        crown(coin, 0, 0, 0, 0.153);
        batch(coin, material);
        patterns.set(material, { p, coin });
      }
      const base = patterns.get(material);
      purse = base.p.clone();
      coins = Array.from({ length: 3 }, () => {
        const money = base.coin.clone();
        money.name = 'Deposit coin';
        body.add(money);
        return money;
      });
      purse.name = 'Vault pouch';
      body.add(purse);
    }
    const { carry, reach, age, slot } = deposit;
    purse.visible = carry > 0.005;
    purse.position.set(
      0.048 * (1 - carry) - 0.041 * reach,
      0.044 + 0.093 * carry + 0.238 * reach,
      0.017 + 0.197 * carry + 0.018 * reach,
    );
    purse.rotation.set(0.642 * reach, 0, 0.341 * reach);
    purse.scale.setScalar(0.35 + 0.65 * carry);
    for (const arm of limbs) holdAt(body, arm, purse, arm.s * 0.105, 0, -0.027, carry);

    // The three coins in the mouth of the bag become the three coins
    // at the window. The actual balance still belongs to the simulation.
    const pile = treasury?.userData.piles?.[slot > 0 ? 1 : 0];
    const to = pile && age > 0.56 ? body.worldToLocal(treasury.localToWorld(vec(...pile))) : null;
    for (let i = 0; i < 3; i++) {
      const coin = coins[i];
      const u = to ? (age - 0.618 - i * 0.145) / 0.469 : -1;
      coin.visible = purse.visible && u < 1.08;
      if (!coin.visible) continue;
      const a = Math.min(1, Math.max(0, u));
      coin.position
        .set((i - 1) * 0.032, 0.13, 0)
        .multiplyScalar(purse.scale.x)
        .applyQuaternion(purse.quaternion)
        .add(purse.position);
      if (a > 0) {
        coin.position.lerp(to, a);
        coin.position.y += 1.0 * a * (1 - a);
      }
      coin.rotation.set(
        purse.rotation.x + (2 * Math.PI - Math.PI * 0.5 - purse.rotation.x) * a,
        (i - 1) * 0.164 * (1 - a),
        0.41 - i * 0.233 + 0.472 * a,
      );
      coin.scale.setScalar(
        purse.scale.x * (0.527 + 0.603 * smooth(0, 0.31, u)) * (1 - smooth(0.955, 1.08, u)),
      );
    }
  };
}
