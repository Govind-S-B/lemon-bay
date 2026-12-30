// Vaults 1–8 open five shop levels each. From Vault 9 on, upgrades unlock
// by their individual price, so different businesses reach milestones in turn.
const FIRST_LIMIT = 6_488_064_000_000n; // 16 hours of ordinary level-40 Tower output
const SCALE = 10n ** 36n;

// At 36 decimals these truncated products give the nearest values of
// 8^(r/5). Square the second factor for the fourth to avoid drift.
const first = 1515716566510398082347259801306445239n;
const second = first * first / SCALE;
const factors = [SCALE, first, second, first * second / SCALE, second * second / SCALE];

function scaled(value, steps, divisor = 1n, nearest = false) {
  const remainder = steps % 5;
  if (remainder) {
    value *= factors[remainder];
    divisor *= SCALE;
  }
  value <<= BigInt(3 * ((steps - remainder) / 5));
  if (divisor === 1n) return value;
  return nearest ? (value + divisor / 2n) / divisor : roundUp(value, divisor);
}

function roundUp(value, divisor) {
  return (value + (divisor - 1n)) / divisor;
}

// The original 1.54 price curve, with each price rounded up before discounts.
function earlyPrice(cost, target) {
  const power = BigInt(target - 2);
  return roundUp(BigInt(cost) * 77n ** power, 50n ** power);
}

function requireInt(n, min, name, max = Infinity) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new RangeError('Invalid ' + name);
}

// Panels request this level and the next. History scans request this
// level and the last. Adjacent levels always occupy different slots.
const recent = [];
export function vaultTerms(vaultLevel) {
  requireInt(vaultLevel, 1, 'Vault level');
  const slot = vaultLevel % 2;
  if (recent[slot]?.level === vaultLevel) return recent[slot].terms;
  const maxLevel = vaultLevel <= 8 ? vaultLevel * 5 : null;
  const limit = maxLevel ? null : scaled(FIRST_LIMIT, vaultLevel - 9);
  // Sixteen Tower upgrades at each early gate. Vault 8 uses the price ceiling one step before Vault 9.
  const fee = limit ? 64n * limit :
    vaultLevel === 8 ? scaled(8n * FIRST_LIMIT, 4) : 16n * earlyPrice(285000, maxLevel + 1);
  const terms = Object.freeze({ fee, capacity: 8n * fee, limit, maxLevel });
  recent[slot] = { level: vaultLevel, terms };
  return terms;
}

export function levelPrice(spec, targetLevel, discount = 0) {
  requireInt(targetLevel, 2, 'upgrade target');
  requireInt(discount, 0, 'discount', 99);
  const percent = BigInt(100 - discount);
  if (targetLevel <= 40) return roundUp(earlyPrice(spec.cost, targetLevel) * percent, 100n);

  // Level 40 sells twice per original cycle. Keep the exact fraction through
  // the discount, including a Factory's non-integral dollars per second.
  const amount = BigInt(spec.batch) * 11_796_480n; // 40 × 256 × 16 × 3600 × 2 / 100
  return scaled(amount * percent, targetLevel - 41, BigInt(spec.cycle));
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
  let level = unlocks.get(discount);
  if (!level) {
    level = 40;
    while (levelPrice(spec, level + 1, discount) <= FIRST_LIMIT) level++;
    unlocks.set(discount, level);
  }
  return level + (vaultLevel - 9);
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

export function batchUnits(spec, level) {
  return 40 + (level - 40) % spacing(spec);
}

export function levelBatch(spec, level) {
  requireInt(level, 1, 'shop level');
  if (level <= 40) return BigInt(spec.batch) * BigInt(level << Math.floor(level / 5));
  const units = batchUnits(spec, level);
  // Each intermediate step adds 1/40 of the last milestone's output.
  const base = BigInt(spec.batch) * 256n * BigInt(units);
  return scaled(base, level - units, 1n, true);
}
