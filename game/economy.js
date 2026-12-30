import { vaultTerms, levelLimit, levelBatch, levelPrice } from './progression.js';
import {
  perks,
  legendaryChance,
  rollPerks,
  rollStream,
  starterPerks,
  restorePerks,
  productionFactor,
  validMultiplier,
  timed,
  multipliers,
  factorFor,
} from './perks.js';
export { legendaryTiers, ODDS_STEP, MAX_HALVINGS } from './perks.js';
import { findCombos, previewLinks, placementBonuses } from './combos.js';
import { schedule, visitClock, restoreVisits, enterRush, winRush, restoreBoost, MAX_RUSH } from './rush.js';

// The catalogue describes designs. A saved site is one specific, movable
// establishment. Its id is never reused, even after demolition.
// prettier-ignore
export const catalog = {
  press:   { title: 'Lemonade Stand',  size: 3, price: 5,      batch: 1,     cycle: 3,  loads: 5, cost: 8,      hire: 36,     color: 'citrus' },
  news:    { title: 'Newspaper Stall', size: 3, price: 45,     batch: 9,     cycle: 5,  loads: 5, cost: 38,     hire: 135,    color: 'sky' },
  pizza:   { title: 'Pizza Shop',      size: 4, price: 260,    batch: 64,    cycle: 8,  loads: 5, cost: 215,    hire: 680,    color: 'spark' },
  coffee:  { title: 'Coffee Shop',     size: 4, price: 1500,   batch: 480,   cycle: 12, loads: 4, cost: 1200,   hire: 3300,   color: 'latte' },
  market:  { title: 'Supermarket',     size: 4, price: 9000,   batch: 3600,  cycle: 18, loads: 4, cost: 7200,   hire: 18000,  color: 'berry' },
  factory: { title: 'Factory',         size: 5, price: 56000,  batch: 28000, cycle: 26, loads: 4, cost: 43500,  hire: 98000,  color: 'amber' },
  tower:   { title: 'Corporate Tower', size: 5, price: 365000, batch: 220000,cycle: 40, loads: 3, cost: 285000, hire: 620000, color: 'royal' },
  vault:   { title: 'Town Hall',       size: 4, plot: [-19, -19], color: 'royal' },
};
export const ids = Object.keys(catalog);
export const shops = ids.filter((kind) => kind !== 'vault');
export const LIMIT = 22;
export const EARLY_LIMIT = 40;
export const VERSION = 5;
const integer = (n, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;
const minimum = (a, b) => (a < b ? a : b);

// Money is always whole dollars. Only the wire format uses decimal strings.
export const serialize = (value) => JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? String(v) : v));
const dollars = (value) => (typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value) ? BigInt(value) : 0n);
export function newCompany(now) {
  const vault = { kind: 'vault', name: catalog.vault.title, plot: [...catalog.vault.plot], level: 1 };
  return {
    version: VERSION,
    time: now,
    coins: 0n,
    earned: 0n,
    overflow: 0n,
    nextId: 1,
    purchases: {},
    sites: { vault },
    rush: null,
  };
}

// Avoid recalculating huge powers for every simultaneous crew deposit.
let lastLevel, terms;
export function vaultInfo(state) {
  const level = state.sites.vault.level;
  if (level !== lastLevel) {
    terms = Object.freeze(vaultTerms(level));
    lastLevel = level;
  }
  return terms;
}

export function businesses(state) {
  return Object.keys(state.sites).filter((id) => id !== 'vault');
}

export function quote(state, kind, boost = 1) {
  const count = businesses(state).filter((id) => state.sites[id].kind === kind).length;
  const spec = catalog[kind];
  // Losing the only source of income must never strand the player.
  // Free replacements cannot be demolished for unlimited rolls.
  if (kind === 'press' && !count) return { count, price: 0n, chance: 0 };
  const n = kind === 'press' ? count - 1 : count;
  const price = Math.ceil((spec.price * (100 + 30 * n + 6 * n * n)) / 100);
  // Price depends on standing shops. Odds depend on lifetime paid builds
  // of this design, so demolishing a shop never replenishes better odds.
  const chance = legendaryChance(kind, state.purchases[kind] || 0, boost);
  return { count, price: BigInt(price), chance };
}

export function output(kind, level) {
  return levelBatch(catalog[kind], level);
}

// Neighbours only change on a confirmed layout edit. A restored company
// gets a new sites object, so no derived bonus has to be saved or trusted.
const layouts = new WeakMap();
export function combos(state) {
  if (!layouts.has(state.sites)) layouts.set(state.sites, findCombos(state.sites, catalog));
  return layouts.get(state.sites);
}

// Only owned perks and actual incoming bonuses belong in the panel.
// Potential matches stay in the placement preview and the shop guide.
export function buildingPerks(state, id) {
  const owned = state.sites[id]?.perks;
  if (!owned) return [];
  const rows = [];
  for (const recipe of multipliers) {
    const value = owned[recipe.key];
    if (!value) continue;
    rows.push({
      recipe: { ...recipe, factor: factorFor(recipe, value) },
      until: value.until,
      active: true,
      owned: true,
    });
  }
  combos(state)
    .get(id)
    .groups.forEach((group, index) => {
      if (group.owned || group.active) rows.push({ ...group, index });
    });
  return rows;
}

function paidRoll(kind, ordinal, seed, boost) {
  return rollPerks(kind, legendaryChance(kind, ordinal, boost), rollStream(seed, kind, ordinal));
}

export function upcoming(state, kind, { rollSeed, boost = 1 } = {}) {
  const free = !quote(state, kind).price;
  let ordinal = state.purchases[kind] || 0;
  return Array.from({ length: 3 }, (_, index) => {
    if (free && !index) return { owned: starterPerks(kind) };
    const owned = paidRoll(kind, ordinal, rollSeed, boost);
    const lucky = paidRoll(kind, ordinal, rollSeed, boost * (1 + perks.luckyLemon.percent / 100));
    ordinal++;
    return { owned, lucky: lucky.legendary !== owned.legendary ? lucky.legendary : undefined };
  });
}

// Compute both rates before display rounding, including neighbours affected
// indirectly when a Tower gains or loses a trade. Reuse the layout while idle.
export function projectedIncome(state, id, link) {
  const siteDeltas = new Map();
  let before = 0n,
    after = 0n;
  for (const [key, old] of combos(state)) {
    const site = state.sites[key];
    if (tillFull(site)) continue;
    const next = link.after.get(key);
    const units = rateUnits(site, old);
    before += units;
    if (!next) continue;
    const updated = old.speed === next.speed && old.sale === next.sale && old.sponsorTypes === next.sponsorTypes
      ? units
      : rateUnits(site, next);
    after += updated;
    if (updated !== units) siteDeltas.set(key, displayRate(updated - units));
  }
  if (link.newBuild && link.after.has(id)) {
    const added = rateUnits({ kind: id, level: 1, perks: link.rolled }, link);
    after += added;
    siteDeltas.set(id, displayRate(added));
  }
  const delta = after - before;
  return {
    siteDeltas,
    rate: displayRate(after),
    rateDelta: displayRate(delta),
    tenths: before ? (delta * 1000n) / before : null,
  };
}

export function comboPreview(state, id, plot, { rollSeed, boost = 1 } = {}) {
  const kind = state.sites[id]?.kind ?? id;
  if (kind === 'vault') return null;
  let rolled;
  if (rollSeed && plot && !state.sites[id] && quote(state, kind).price) {
    const { luck } = placementBonuses(state.sites, catalog, kind, plot);
    rolled = paidRoll(kind, state.purchases[kind] || 0, rollSeed, boost * (1 + luck / 100));
  }
  const link = previewLinks(state.sites, catalog, combos(state), id, plot, rolled);
  link.rolled = rolled;
  if (link.newBuild && plot) {
    link.baseOffer = quote(state, kind, boost);
    link.offer = placementQuote(state, kind, boost, link);
  }
  return Object.assign(link, projectedIncome(state, id, link));
}

// Only a new build can benefit from nearby luck and construction discounts.
export function placementQuote(state, kind, boost = 1, link) {
  const luck = boost * (1 + (link?.luck || 0) / 100);
  const offer = quote(state, kind, luck);
  if (link?.construction) offer.price = (offer.price * BigInt(100 - link.construction) + 99n) / 100n;
  return offer;
}

// The LCM of cycle * [10..20] for every business. Sale periods are multiples
// of 50 ms and all speed factors are multiples of 1/4. This gives an exact
// common denominator even when subtracting nearly identical enormous rates.
const UNIT = 1_089_469_180_800n;
function displayRate(units) {
  const whole = units / UNIT;
  return whole > 1_000_000_000_000n || whole < -1_000_000_000_000n
    ? whole
    : Number(whole) + Number(units % UNIT) / Number(UNIT);
}
function unitsPerSecond(batch, period, speed = 1) {
  return batch * ((UNIT * BigInt(speed * 1000)) / BigInt(period));
}

const levels = new Map(shops.map((kind) => [kind, new Map()]));
export function production(kind, level = 1, multiplier = 1) {
  return statsFor(kind, level, validMultiplier(multiplier));
}
function statsFor(kind, level, multiplier) {
  const cache = levels.get(kind);
  if (!cache.has(level)) {
    // Retaining every old level would grow quadratically in total digits.
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    cache.set(level, new Map());
  }
  const row = cache.get(level);
  if (!row.has(multiplier)) {
    const spec = catalog[kind];
    const batch = output(kind, level) * BigInt(multiplier);
    const period = spec.cycle * (1000 - Math.min(500, Math.floor(level / 3) * 50));
    const capacity = batch * BigInt(spec.loads);
    row.set(
      multiplier,
      Object.freeze({ batch, period, capacity, rate: displayRate(unitsPerSecond(batch, period)) }),
    );
  }
  return row.get(multiplier);
}

export function siteProduction(site, level = site.level) {
  return statsFor(site.kind, level, productionFactor(site));
}

// Combine Local Supply and Sponsorship before rounding a sale once.
const sponsor = Array.from({ length: shops.length }, (_, i) => [
  BigInt(100 + perks.corporateSponsorship.percent) ** BigInt(i),
  100n ** BigInt(i + 1),
]);
export function saleAmount(batch, { sale = 0, sponsorTypes = 0 }) {
  if (!sale && !sponsorTypes) return batch;
  const [n, d] = sponsor[sponsorTypes];
  return (batch * BigInt(100 + sale) * n + d / 2n) / d;
}
function rateUnits(site, link) {
  const { batch, period } = siteProduction(site);
  return unitsPerSecond(saleAmount(batch, link), period, link.speed);
}
export function saleStats(state, id, level) {
  const stats = siteProduction(state.sites[id], level);
  const link = combos(state).get(id);
  if (link.speed === 1 && !link.sale && !link.sponsorTypes) return stats;
  const batch = saleAmount(stats.batch, link);
  const period = stats.period / link.speed;
  return { ...stats, batch, period, rate: displayRate(unitsPerSecond(batch, stats.period, link.speed)) };
}

export function timeToSale(state, id) {
  const site = state.sites[id];
  const remaining = siteProduction(site).period - site.elapsed;
  return remaining / combos(state).get(id).speed;
}

// One boundary for production, the roof marker and tap-to-bank.
export function tillFull(site) {
  return site.kind !== 'vault' && !site.auto && site.till >= siteProduction(site).capacity;
}

export function investment(kind, level, count = 1, discount = 0, limit = Infinity) {
  const levels = Math.max(0, Math.min(count, limit - level));
  let cost = 0n;
  for (let n = 1; n <= levels; n++) cost += levelPrice(catalog[kind], level + n, discount);
  return { cost, levels };
}

export function upgradeQuote(state, id, count = 1) {
  const { kind, level } = state.sites[id];
  const discount = combos(state).get(id).upgrade;
  const limit = levelLimit(catalog[kind], state.sites.vault.level, discount);
  return { ...investment(kind, level, count, discount, limit), limit };
}

export function totals(state) {
  let rate = 0n,
    bankedRate = 0n,
    ready = 0n,
    managers = 0;
  for (const [id, link] of combos(state)) {
    const site = state.sites[id];
    ready += site.till;
    if (site.manager) managers++;
    if (tillFull(site)) continue;
    const units = rateUnits(site, link);
    rate += units;
    if (site.auto) bankedRate += units;
  }
  return { rate: displayRate(rate), bankedRate: displayRate(bankedRate), ready, managers };
}

function credit(state, amount) {
  const room = vaultInfo(state).capacity - state.coins;
  const paid = room > 0n ? minimum(room, amount) : 0n;
  state.coins += paid;
  state.earned += paid;
  return paid;
}

function collect(state, site) {
  const paid = credit(state, site.till);
  site.till -= paid;
  if (site.reserve && site.till <= siteProduction(site).capacity) delete site.reserve;
  return paid;
}

function produce(state, site, work, link) {
  const { period, batch, capacity } = siteProduction(site);
  if (!site.auto && site.till >= capacity) return;
  const span = site.elapsed + work;
  if (span < period) {
    site.elapsed = span;
    return;
  }
  const amount = BigInt(Math.floor(span / period)) * saleAmount(batch, link);
  site.elapsed = span % period;
  if (site.auto) state.overflow += amount - credit(state, amount);
  else {
    site.till = minimum(capacity, site.till + amount);
    if (site.till === capacity) site.elapsed = 0;
  }
}

export function advance(state, now) {
  if (!Number.isSafeInteger(now) || now <= state.time) return;
  const links = combos(state);
  // All deposits before an expiry must precede release of the remaining
  // manual reserve, even when a single offline tick spans multiple boosts.
  // Settle any waiting crew cash first, then sales, then the shrinking tills.
  while (state.time < now) {
    let end = now,
      expires = false;
    for (const id of links.keys()) {
      const site = state.sites[id];
      if (site.auto && site.till) collect(state, site);
      for (const { key } of timed) {
        const item = site.perks[key];
        if (item && item.until <= end) {
          end = item.until;
          expires = true;
        }
      }
    }
    for (const [id, link] of links) produce(state, state.sites[id], (end - state.time) * link.speed, link);
    state.time = end;
    if (expires)
      for (const id of links.keys()) {
        const site = state.sites[id];
        for (const { key } of timed) {
          const active = site.perks[key];
          if (active?.until !== end) continue;
          if (active.next) site.perks[key] = active.next;
          else delete site.perks[key];
          const { capacity } = siteProduction(site);
          if (site.till >= capacity) {
            site.till -= credit(state, site.till - capacity);
            if (site.till > capacity) site.reserve = true;
            if (!site.auto) site.elapsed = 0;
          }
        }
      }
  }
  visitClock(state);
}

export function snap(kind, x, z) {
  const half = catalog[kind].size / 2;
  return [Math.round(x - half) + half, Math.round(z - half) + half];
}

// A design key means a new purchase. Only an instance id can exclude
// an occupied plot from its own collision test during a move.
export function obstruction(state, id, point) {
  const kind = state.sites[id]?.kind ?? id;
  if (!Object.hasOwn(catalog, kind) || !Array.isArray(point) || point.length !== 2) return 'Choose a plot';
  const half = catalog[kind].size / 2;
  if (point.some((v) => !Number.isFinite(v) || !Number.isInteger(v - half) || Math.abs(v) + half > LIMIT))
    return 'Outside the building area';
  for (const other in state.sites) {
    if (other === id) continue;
    const site = state.sites[other];
    const gap = half + catalog[site.kind].size / 2;
    if (point.every((v, i) => Math.abs(v - site.plot[i]) < gap)) return 'Blocked by ' + site.name;
  }
  return '';
}

export function freePlot(state, kind, center) {
  const [x, z] = snap(kind, ...center);
  // Prefer nearby, walkable lots with a free tile for a path. Fall back to
  // flush placement if the field is crowded. Manual drops may always touch.
  let best,
    score = Infinity;
  for (let d = 0; d <= LIMIT * 2 && d * d <= score; d++) {
    for (let i = -d; i <= d; i++) {
      for (const p of [
        [x + i, z - d],
        [x - i, z + d],
        [x - d, z - i],
        [x + d, z + i],
      ]) {
        if (obstruction(state, kind, p)) continue;
        let cost = (p[0] - center[0]) ** 2 + (p[1] - center[1]) ** 2;
        for (const site of Object.values(state.sites)) {
          const gap = Math.max(Math.abs(p[0] - site.plot[0]), Math.abs(p[1] - site.plot[1]));
          if (gap < (catalog[kind].size + catalog[site.kind].size) / 2 + 1) cost += 24;
        }
        if (cost < score) {
          score = cost;
          best = p;
        }
      }
    }
  }
  return best;
}

// The default camera offers alternating wings of the original diamond.
// Previewing one of these lots never reserves it. The player can tap or
// drag to any legal cell and panning first suggests a plot near the camera.
export function townLot(state, kind) {
  const [x, z] = state.sites.vault.plot;
  const dx = x > 0 ? -6 : 6,
    dz = z > 0 ? -6 : 6;
  const sites = Object.values(state.sites);
  const room = (p) =>
    !obstruction(state, kind, p) &&
    sites.every((site) => {
      const gap = (catalog[kind].size + catalog[site.kind].size) / 2;
      return p.some((value, i) => Math.abs(value - site.plot[i]) >= gap + 1);
    });
  // At the fixed camera angle, a tower immediately downhill can hide
  // the counter and roof marker of the shop behind it. Leave it a plaza.
  function suggest(p) {
    if (kind === 'tower') {
      const lower = [p[0] + 2, p[1] + 2];
      if (room(lower)) return lower;
    }
    return p;
  }
  for (let ring = 1; ring * 6 <= LIMIT * 2; ring++) {
    for (let j = 0; j <= ring; j++) {
      const left = snap(kind, x + j * dx - 0.25, z + ring * dz + 0.25);
      if (room(left)) return suggest(left);
      const right = snap(kind, x + ring * dx - 0.25, z + j * dz + 0.25);
      if (room(right)) return suggest(right);
    }
  }
  return freePlot(state, kind, [x, z]);
}

export function starterLot(state) {
  for (const id in state.sites) if (id !== 'vault') return null;
  return townLot(state, 'press');
}

export function label(text) {
  return typeof text === 'string' ? Array.from(text.trim().replace(/\s+/g, ' ')).slice(0, 20).join('') : '';
}

function openSite(kind, plot, name, perks) {
  return { kind, plot: [...plot], name, perks, level: 1, manager: false, auto: false, till: 0n, elapsed: 0 };
}

export function act(state, action, id, data, { random, boost = 1, rollSeed } = {}) {
  if (action === 'build') {
    if (!shops.includes(id) || obstruction(state, id, data)) return false;
    const { price, chance } = placementQuote(
      state,
      id,
      boost,
      placementBonuses(state.sites, catalog, id, data),
    );
    if (price > state.coins) return false;
    const draw = random ?? (rollSeed ? rollStream(rollSeed, id, state.purchases[id] || 0) : Math.random);
    const perks = price ? rollPerks(id, chance, draw) : starterPerks(id);
    const title = catalog[id].title;
    let name = title;
    const taken = new Set(Object.values(state.sites).map((s) => s.name));
    for (let i = 2; taken.has(name); i++) name = title + ' ' + i;
    const key = id + '-' + state.nextId++;
    state.coins -= price;
    if (price) state.purchases[id] = (state.purchases[id] || 0) + 1;
    state.sites[key] = openSite(id, data, name, perks);
    if (!state.rush) schedule(state);
    layouts.delete(state.sites);
    return key;
  }
  if (!Object.hasOwn(state.sites, id)) return false;
  const site = state.sites[id];
  if (action === 'place') {
    if (obstruction(state, id, data)) return false;
    site.plot = [...data];
    layouts.delete(state.sites);
    return true;
  }
  if (id === 'vault') {
    if (action !== 'upgrade-vault') return false;
    const { fee } = vaultInfo(state);
    if (state.coins < fee) return false;
    state.coins -= fee;
    site.level++;
    return true;
  }
  const { kind, level } = site;
  switch (action) {
    case 'rush':
      return enterRush(state, id);
    case 'rush-win':
      if (!winRush(state, id, data)) return false;
      if (site.reserve && site.till <= siteProduction(site).capacity) delete site.reserve;
      return true;
    case 'collect':
      return collect(state, site);
    case 'invest': {
      if (data !== 1 && data !== 5) return false;
      const { cost, levels } = upgradeQuote(state, id, data);
      if (!levels || cost > state.coins) return false;
      state.coins -= cost;
      site.level += levels;
      if (site.reserve && site.till <= siteProduction(site).capacity) delete site.reserve;
      // Preserve the fraction already worked when cycle speed changes.
      site.elapsed =
        Math.floor((4 * site.elapsed * siteProduction(site).period) / siteProduction(site, level).period) / 4;
      return true;
    }
    case 'hire':
      if (site.manager || state.coins < catalog[kind].hire) return false;
      state.coins -= BigInt(catalog[kind].hire);
      site.manager = site.auto = true;
      collect(state, site);
      return true;
    case 'toggle':
      if (!site.manager) return false;
      site.auto = !site.auto;
      if (site.auto) collect(state, site);
      else if (tillFull(site)) site.elapsed = 0;
      return true;
    case 'demolish':
      delete state.sites[id];
      if (!businesses(state).length) state.rush = null;
      else if (state.rush?.shop === id) {
        state.rush.shop = null;
        state.rush.spent = true;
      }
      layouts.delete(state.sites);
      return true;
    default:
      return false;
  }
}

// Never use raw save data as object keys, markup, or model names.
export function restore(text, now) {
  const state = newCompany(now);
  if (!text) return state;
  let saved;
  try {
    saved = JSON.parse(text);
  } catch {
    return state;
  }
  if (saved?.version !== state.version || !saved.sites?.vault) return state;
  const hall = saved.sites.vault;
  if (!obstruction(state, 'vault', hall.plot)) state.sites.vault.plot = hall.plot;
  state.sites.vault.name = label(hall.name) || catalog.vault.title;
  // An earned Vault level needs about one decimal digit per 5.54 steps
  // in lifetime deposits. Bound corrupt input by its own size before a
  // large shift, without imposing a gameplay ceiling on real villages.
  state.sites.vault.level = integer(hall.level, 1, 1, 100 + 6 * text.length);
  state.coins = minimum(dollars(saved.coins), vaultInfo(state).capacity);
  state.earned = dollars(saved.earned);
  state.overflow = dollars(saved.overflow);
  state.nextId = integer(saved.nextId, 1, 1, 1e12);
  state.time = integer(saved.time, now, 0, now);
  for (const kind of shops) {
    const paid = integer(saved.purchases?.[kind], 0, 0, 1e12);
    if (paid) state.purchases[kind] = paid;
  }
  const awarded = new Set();
  for (const [id, data] of Object.entries(saved.sites)) {
    if (!shops.includes(data?.kind) || !id.startsWith(data.kind + '-')) continue;
    const index = Number(id.slice(data.kind.length + 1));
    if (!integer(index, 0, 1, 1e12) || id !== data.kind + '-' + index) continue;
    if (obstruction(state, data.kind, data.plot)) continue;
    const owned = restorePerks(data, awarded, (boost) => restoreBoost(saved.rush, id, boost, state.time));
    const site = openSite(data.kind, data.plot, label(data.name) || catalog[data.kind].title, owned);
    // A purchased level remains valid after moving away from a discount.
    const maxDiscount = ['tower', 'news'].includes(data.kind) ? 25 : 10;
    site.level = integer(
      data.level,
      1,
      1,
      levelLimit(catalog[data.kind], state.sites.vault.level, maxDiscount),
    );
    const { capacity, period } = siteProduction(site);
    const held = dollars(data.till);
    site.till =
      held <= capacity || (data.reserve === true && held <= capacity * BigInt(MAX_RUSH)) ? held : 0n;
    if (site.till > capacity) site.reserve = true;
    // Speed bonuses produce exact quarter milliseconds, even across many short ticks.
    site.elapsed =
      (!data.auto && site.till >= capacity) || typeof data.elapsed !== 'number'
        ? 0
        : integer(data.elapsed * 4, 0, 0, period * 4 - 1) / 4;
    site.manager = data.manager === true;
    site.auto = site.manager && data.auto === true;
    state.sites[id] = site;
    state.nextId = Math.max(state.nextId, index + 1);
  }
  restoreVisits(state, saved.rush, now);
  advance(state, now);
  return state;
}
