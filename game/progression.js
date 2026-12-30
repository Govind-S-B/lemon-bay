// Vaults 1–8 open five shop levels each. From Vault 9 on, upgrades unlock
// by their individual price, so different businesses reach milestones in turn.
const FIRST_LIMIT = 6_488_064_000_000n; // 16 hours of ordinary level-40 Tower output
const SCALE = 10n ** 36n;

// Round 8^(r/5) just once, for the five possible remainders. Whole groups
// of five are exact shifts, avoiding both floating point and cumulative drift.
const factors = [
  SCALE,
  1515716566510398082347259801306445239n,
  2297396709994070013597253893555855179n,
  3482202253184496556545080069918984396n,
  5278031643091577037496007884918560532n,
];

function scaled(value, steps) {
  const remainder = steps % 5;
  return (value * factors[remainder]) << (3n * BigInt((steps - remainder) / 5));
}

function roundUp(value, divisor) {
  return (value + divisor - 1n) / divisor;
}

// The original 1.54 price curve, with each price rounded up before discounts.
function earlyPrice(cost, target) {
  const power = BigInt(target - 2);
  return roundUp(BigInt(cost) * 77n ** power, 50n ** power);
}

export function vaultTerms(vaultLevel) {
  if (!Number.isSafeInteger(vaultLevel) || vaultLevel < 1) throw new RangeError('Invalid Vault level');
  const maxLevel = vaultLevel <= 8 ? vaultLevel * 5 : null;
  const limit = maxLevel ? null : roundUp(scaled(FIRST_LIMIT, vaultLevel - 9), SCALE);
  let fee;
  if (vaultLevel < 8) {
    // Sixteen ordinary Tower upgrades at this gate.
    fee = 16n * earlyPrice(285000, maxLevel + 1);
  } else if (vaultLevel === 8) {
    // The last five-level gate uses the price ceiling one step before Vault 9.
    fee = roundUp(8n * FIRST_LIMIT * factors[4], SCALE);
  } else {
    fee = 64n * limit;
  }
  return { fee, capacity: 8n * fee, limit, maxLevel };
}

export function levelPrice(spec, targetLevel, discount = 0) {
  if (!Number.isSafeInteger(targetLevel) || targetLevel < 2) throw new RangeError('Invalid upgrade target');
  if (!Number.isInteger(discount) || discount < 0 || discount >= 100)
    throw new RangeError('Invalid discount');
  const percent = BigInt(100 - discount);
  if (targetLevel <= 40) return roundUp(earlyPrice(spec.cost, targetLevel) * percent, 100n);

  // Level 40 sells twice per original cycle. Keep the exact fraction through
  // the discount, including a Factory's non-integral dollars per second.
  const amount = BigInt(spec.batch) * 40n * 256n * (16n * 3600n * 2n);
  return roundUp(scaled(amount * percent, targetLevel - 41), BigInt(spec.cycle) * 100n * SCALE);
}

// Price and ceiling advance by the same factor. Solve the small first-tier
// problem once per shop/discount instead of scanning from 40 at every tier.
const firstUnlocks = new WeakMap();
export function levelLimit(spec, vaultLevel, discount = 0) {
  if (vaultLevel <= 8) return vaultLevel * 5;
  let unlocks = firstUnlocks.get(spec);
  if (!unlocks) {
    unlocks = new Map();
    firstUnlocks.set(spec, unlocks);
  }
  if (!unlocks.has(discount)) {
    let level = 40;
    while (levelPrice(spec, level + 1, discount) <= FIRST_LIMIT) level++;
    unlocks.set(discount, level);
  }
  return unlocks.get(discount) + (vaultLevel - 9);
}

// Starting at 40, the 3×3, 4×4 and 5×5 shops jump every 6, 5 and 4 levels.
function spacing(spec) {
  return 9 - spec.size;
}

export function nextMilestone(spec, level) {
  if (level < 40) return level + 5 - (level % 5);
  const gap = spacing(spec);
  return level + gap - ((level - 40) % gap);
}

export function levelBatch(spec, level) {
  if (!Number.isSafeInteger(level) || level < 1) throw new RangeError('Invalid shop level');
  if (level <= 40) return BigInt(spec.batch) * BigInt(level) * 2n ** BigInt(Math.floor(level / 5));
  const since = (level - 40) % spacing(spec);
  // Each intermediate step adds 1/40 of the last milestone's output.
  const base = BigInt(spec.batch) * 256n * BigInt(40 + since);
  return (scaled(base, level - 40 - since) + SCALE / 2n) / SCALE;
}
