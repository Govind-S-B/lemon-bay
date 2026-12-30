// Keys are stable save IDs. Percentages belong to the building that can
// roll the perk. The kinds needed to activate it are a separate rule.
export const legendaryTiers = [
  { multiplier: 100, percent: 1 },
  { multiplier: 25, percent: 9 },
  { multiplier: 10, percent: 90 },
];
export const ODDS_STEP = 10;
export const MAX_HALVINGS = 4;
export const perks = {
  legendary: {
    name: 'Legendary',
    effect: 'multiplier',
    tiers: legendaryTiers,
    odds: { press: 5, news: 4.5, pizza: 4, coffee: 3.5, market: 1.5, factory: 0.5, tower: 0.1 },
  },
  rushHour: { name: 'Rush Hour', effect: 'multiplier', factor: 10, duration: 600000 },
  luckyLemon: { name: 'Lucky Lemon', source: 'press', effect: 'luck', percent: 50 },
  lemonadeRow: {
    name: 'Lemonade Row',
    kinds: ['press', 'press', 'press'],
    odds: { press: 40 },
    effect: 'speed',
    percent: 50,
  },
  lunchRush: {
    name: 'Lunch Rush',
    kinds: ['pizza', 'coffee'],
    recipients: ['factory', 'tower'],
    odds: { pizza: 35, coffee: 25 },
    effect: 'speed',
    percent: 25,
  },
  morningEdition: {
    name: 'Morning Edition',
    kinds: ['news', 'tower'],
    odds: { news: 40, tower: 15 },
    effect: 'upgrade',
    percent: 15,
  },
  localSupply: {
    name: 'Local Supply',
    kinds: ['factory', 'market'],
    odds: { factory: 20, market: 30 },
    effect: 'sale',
    percent: 20,
  },
  industrialSupply: {
    name: 'Industrial Supply',
    odds: { factory: 30, market: 20 },
    effect: 'upgrade',
    percent: 10,
  },
  // Recomputed from the layout, never rolled or copied into a save.
  corporateSponsorship: {
    name: 'Corporate Sponsorship',
    effect: 'sponsorship',
    percent: 31,
  },
};
for (const [key, rule] of Object.entries(perks)) rule.key = key;
const drops = Object.values(perks).filter((rule) => rule.odds);
export const multipliers = Object.values(perks).filter((rule) => rule.effect === 'multiplier');
export const timed = multipliers.filter((rule) => rule.duration);
export const recipes = drops.filter((rule) => rule !== perks.legendary);
export const starters = Object.values(perks).filter((rule) => rule.source);
export const RUSH_TIME = perks.rushHour.duration;
export const RUSH_FACTOR = perks.rushHour.factor;
const tiers = new Set(legendaryTiers.map((tier) => tier.multiplier));
export const validMultiplier = (value) => (tiers.has(value) ? value : 1);

export function legendaryChance(kind, purchases, boost) {
  const steps = Math.min(MAX_HALVINGS, Math.floor(purchases / ODDS_STEP));
  return Math.min(1, (perks.legendary.odds[kind] * boost) / (100 * 2 ** steps));
}

export function starterPerks(kind) {
  const owned = {};
  for (const rule of starters) if (rule.source === kind) owned[rule.key] = true;
  return owned;
}

// One deterministic stream per village, design and paid purchase number.
// Opening the shop, moving a ghost and loading a save never advance it.
// Lucky Lemon changes the threshold on the same draw.
export function rollStream(seed, kind, ordinal) {
  let x = 2166136261;
  for (const c of seed + '/' + kind + '/' + ordinal) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), x | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One sample selects both rarity
// and tier. Neighbour effects each get an independent draw after that.
export function rollPerks(kind, chance, random) {
  const owned = {};
  for (const rule of drops) {
    if (!rule.odds[kind]) continue;
    const probability = rule === perks.legendary ? chance : rule.odds[kind] / 100;
    const sample = random();
    if (sample >= probability) continue;
    if (!rule.tiers) {
      owned[rule.key] = true;
      continue;
    }
    let cumulative = 0;
    for (const { multiplier, percent } of rule.tiers) {
      cumulative += percent;
      if (sample < (probability * cumulative) / 100) {
        owned[rule.key] = multiplier;
        break;
      }
    }
  }
  return owned;
}

export function restorePerks({ kind, perks: saved }, awarded, restoreBoost) {
  if (!saved) return {};
  const owned = {};
  const factor = validMultiplier(saved.legendary);
  if (factor > 1) owned.legendary = factor;
  const rush = saved.rushHour && restoreBoost(saved.rushHour);
  if (rush) owned.rushHour = rush;
  for (const { source, key } of starters) {
    if (kind === source && saved[key] === true && !awarded.has(key)) {
      owned[key] = true;
      awarded.add(key);
    }
  }
  for (const { key, odds } of recipes) {
    if (odds[kind] && saved[key] === true) owned[key] = true;
  }
  return owned;
}

export function factorFor(rule, value) {
  return rule.duration ? (value.factor ?? rule.factor) : validMultiplier(value);
}

export function productionFactor(site) {
  let total = 1;
  for (const rule of multipliers) {
    const value = site.perks?.[rule.key];
    if (value) total *= factorFor(rule, value);
  }
  return total;
}

export function grantTimed(site, rule, now, award) {
  const item = { until: now + rule.duration, ...award };
  // Newer wins always end later. Only retain older wins while stronger.
  let current = site.perks[rule.key],
    previous;
  while (current && current.factor > item.factor) {
    previous = current;
    current = current.next;
  }
  if (previous) previous.next = item;
  else site.perks[rule.key] = item;
}
