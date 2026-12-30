import {
  legendaryChance, rollPerks, starterPerks, restorePerks, productionFactor, validMultiplier, timed, multipliers, factorFor,
} from './perks.js';
export { legendaryTiers, ODDS_STEP, MAX_HALVINGS } from './perks.js';
import { findCombos, previewLinks } from './combos.js';
import { schedule, visitClock, restoreVisits, enterRush, winRush, restoreBoost, migrateVisits } from './rush.js';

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
export const MAX_LEVEL = 40;
const MAX_CASH = Number.MAX_SAFE_INTEGER;
const integer = (n, fallback, min = 0, max = MAX_CASH) =>
  Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;

export function newCompany(now) {
  const vault = { kind: 'vault', name: catalog.vault.title, plot: [...catalog.vault.plot] };
  return { version: 4, time: now, coins: 0, nextId: 1, purchases: {}, sites: { vault }, rush: null };
}

export function businesses(state) {
  return Object.keys(state.sites).filter((id) => id !== 'vault');
}

export function quote(state, kind, boost = 1) {
  const count = businesses(state).filter((id) => state.sites[id].kind === kind).length;
  const spec = catalog[kind];
  // Losing the only source of income must never strand the player.
  // Free replacements cannot be demolished for unlimited rolls.
  if (kind === 'press' && !count) return { count, price: 0, chance: 0 };
  const n = kind === 'press' ? count - 1 : count;
  const price = Math.ceil((spec.price * (100 + 30 * n + 6 * n * n)) / 100);
  // Price depends on standing shops. Odds depend on lifetime paid builds
  // of this design, so demolishing a shop never replenishes better odds.
  const chance = legendaryChance(kind, state.purchases[kind] || 0, boost);
  return { count, price, chance };
}

export function output(kind, level) {
  return catalog[kind].batch * level * 2 ** Math.floor(level / 5);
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
    rows.push({ recipe: { ...recipe, factor: factorFor(recipe, value) }, until: value.until, active: true, owned: true });
  }
  combos(state).get(id).groups.forEach((group, index) => {
    if (group.owned || group.active) rows.push({ ...group, index });
  });
  return rows;
}

// A ghost replaces its original plot. Omitting the new plot previews
// demolition. Include neighbours that lose a bonus even on a partner swap.
export function comboPreview(state, id, plot) {
  const kind = state.sites[id]?.kind ?? id;
  if (kind === 'vault') return null;
  return previewLinks(state.sites, catalog, combos(state), id, plot);
}

// Only a new build can benefit from nearby luck. Recompute at purchase so
// the client cannot submit a stale offer or change an existing multiplier.
export function placementQuote(state, kind, boost = 1, link) {
  const luck = boost * (1 + (link?.luck || 0) / 100);
  return quote(state, kind, luck);
}

const levels = new Map(shops.map((kind) => [kind, []]));
export function production(kind, level = 1, multiplier = 1) {
  return statsFor(kind, level, validMultiplier(multiplier));
}
function statsFor(kind, level, multiplier) {
  const row = (levels.get(kind)[level] ??= new Map());
  if (!row.has(multiplier)) {
    const spec = catalog[kind];
    const batch = output(kind, level) * multiplier;
    const period = spec.cycle * (1000 - Math.min(500, Math.floor(level / 3) * 50));
    const capacity = batch * spec.loads;
    row.set(multiplier, Object.freeze({ batch, period, capacity, rate: (batch * 1000) / period }));
  }
  return row.get(multiplier);
}

export function siteProduction(site, level = site.level) {
  return statsFor(site.kind, level, productionFactor(site));
}

// elapsed measures work at normal speed. A combo changes future work only,
// so moving a shop never rounds away progress or revalues an earlier sale.
function saleAmount(batch, percent) {
  return percent ? Math.round((batch * (100 + percent)) / 100) : batch;
}

export function saleStats(state, id, level) {
  const stats = siteProduction(state.sites[id], level);
  const { speed, sale } = combos(state).get(id);
  if (speed === 1 && !sale) return stats;
  const batch = saleAmount(stats.batch, sale);
  const period = stats.period / speed;
  return { ...stats, batch, period, rate: (batch * 1000) / period };
}

export function timeToSale(state, id) {
  const site = state.sites[id];
  const remaining = siteProduction(site).period - site.elapsed;
  return remaining / combos(state).get(id).speed;
}

// One boundary for production, the roof marker and tap-to-bank.
export function tillFull(site) {
  return site.kind !== 'vault' && site.till >= siteProduction(site).capacity;
}

export function investment(kind, level, count = 1, discount = 0) {
  const levels = Math.min(count, MAX_LEVEL - level);
  let cost = 0;
  // Round each level individually so bulk and single purchases agree.
  for (let n = level; n < level + levels; n++) {
    const base = Math.ceil(catalog[kind].cost * 1.54 ** (n - 1));
    cost += Math.ceil((base * (100 - discount)) / 100);
  }
  return { cost, levels };
}

export function upgradeQuote(state, id, count = 1) {
  const { kind, level } = state.sites[id];
  return investment(kind, level, count, combos(state).get(id).upgrade);
}

export function totals(state) {
  let rate = 0,
    bankedRate = 0,
    ready = 0,
    managers = 0;
  for (const id of businesses(state)) {
    const site = state.sites[id];
    const stats = saleStats(state, id);
    ready += site.till;
    if (site.manager) managers++;
    if (site.till < stats.capacity) rate += stats.rate;
    if (site.auto) bankedRate += stats.rate;
  }
  return { rate, bankedRate, ready, managers };
}

function credit(state, amount) {
  state.coins = Math.min(MAX_CASH, state.coins + amount);
  return amount;
}

function collect(state, site) {
  const amount = site.till;
  site.till = 0;
  return credit(state, amount);
}

function produce(state, site, work, sale) {
  const { period, batch, capacity } = siteProduction(site);
  if (site.till >= capacity) return;
  const span = site.elapsed + work;
  if (span < period) {
    site.elapsed = span;
    return;
  }
  const amount = Math.floor(span / period) * saleAmount(batch, sale);
  site.elapsed = span % period;
  if (site.auto) credit(state, amount);
  else {
    site.till = Math.min(capacity, site.till + amount);
    // Stop on the exact full cycle. There is no stored time or overflow.
    if (site.till === capacity) site.elapsed = 0;
  }
}

export function advance(state, now) {
  if (!Number.isSafeInteger(now) || now <= state.time) return;
  const links = combos(state);
  for (const id in state.sites) {
    if (id === 'vault') continue;
    const site = state.sites[id];
    const { speed, sale } = links.get(id);
    let from = state.time;
    // Split offline work at each expiry. A sale on the boundary still
    // receives the old factor. Expire simultaneous perks together.
    while (true) {
      let end = Infinity;
      for (const { key } of timed) end = Math.min(end, site.perks?.[key]?.until ?? Infinity);
      if (end > now) break;
      produce(state, site, (end - from) * speed, sale);
      from = end;
      for (const { key } of timed) {
        const active = site.perks[key];
        if (active?.until !== end) continue;
        if (active.next) site.perks[key] = active.next;
        else delete site.perks[key];
      }
      const { capacity } = siteProduction(site);
      if (site.till >= capacity) {
        // A shrinking till never destroys earned money.
        credit(state, site.till - capacity);
        site.till = capacity;
        site.elapsed = 0;
      }
    }
    produce(state, site, (now - from) * speed, sale);
  }
  state.time = now;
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
  return { kind, plot: [...plot], name, perks, level: 1, manager: false, auto: false, till: 0, elapsed: 0 };
}

export function act(state, action, id, data, { random = Math.random, boost = 1 } = {}) {
  if (action === 'build') {
    if (!shops.includes(id) || obstruction(state, id, data)) return false;
    const { price, chance } = placementQuote(state, id, boost, comboPreview(state, id, data));
    if (price > state.coins) return false;
    const perks = price ? rollPerks(id, chance, random) : starterPerks(id);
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
  if (id === 'vault') return false;
  const { kind, level } = site;
  switch (action) {
    case 'rush':
      return enterRush(state, id);
    case 'rush-win':
      return winRush(state, id, data);
    case 'collect':
      return collect(state, site);
    case 'invest': {
      if (data !== 1 && data !== 5) return false;
      const { cost, levels } = upgradeQuote(state, id, data);
      if (!levels || cost > state.coins) return false;
      state.coins -= cost;
      site.level += levels;
      // Preserve the fraction already worked when cycle speed changes.
      site.elapsed = Math.floor(
        (4 * site.elapsed * siteProduction(site).period) / siteProduction(site, level).period,
      ) / 4;
      return true;
    }
    case 'hire':
      if (site.manager || state.coins < catalog[kind].hire) return false;
      state.coins -= catalog[kind].hire;
      site.manager = site.auto = true;
      collect(state, site);
      return true;
    case 'toggle':
      if (!site.manager) return false;
      site.auto = !site.auto;
      if (site.auto) collect(state, site);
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
  state.coins = integer(saved.coins, 0);
  state.nextId = integer(saved.nextId, 1, 1, 1e12);
  state.time = integer(saved.time, now, 0, now);
  for (const kind of shops) {
    const paid = integer(saved.purchases?.[kind], 0, 0, 1e12);
    if (paid) state.purchases[kind] = paid;
  }
  const legacyRoute = migrateVisits(saved.rush, state.time);
  const awarded = new Set();
  for (const [id, data] of Object.entries(saved.sites)) {
    if (!shops.includes(data?.kind) || !id.startsWith(data.kind + '-')) continue;
    const index = Number(id.slice(data.kind.length + 1));
    if (!integer(index, 0, 1, 1e12) || id !== data.kind + '-' + index) continue;
    if (obstruction(state, data.kind, data.plot)) continue;
    const owned = restorePerks(data, awarded,
      (boost) => restoreBoost(saved.rush, id, boost, state.time, legacyRoute));
    const site = openSite(data.kind, data.plot, label(data.name) || catalog[data.kind].title, owned);
    site.level = integer(data.level, 1, 1, MAX_LEVEL);
    const { capacity, period } = siteProduction(site);
    site.till = integer(data.till, 0, 0, capacity);
    // Speed bonuses produce exact quarter milliseconds, even across many short ticks.
    site.elapsed = site.till === capacity || typeof data.elapsed !== 'number'
      ? 0
      : integer(data.elapsed * 4, 0, 0, period * 4 - 1) / 4;
    site.manager = data.manager === true;
    site.auto = site.manager && data.auto === true;
    if (site.auto) collect(state, site);
    state.sites[id] = site;
    state.nextId = Math.max(state.nextId, index + 1);
  }
  restoreVisits(state, saved.rush, now);
  advance(state, now);
  return state;
}
