// A venture occupies one tile rectangle, even when the machinery overhangs it.
// World coordinates are cell centres. The shop, models and save data share these ids.
// The four trades sit on the tips of a diamond around Town Hall. Keep
// the smaller plots on half cells so every building snaps to whole tiles.
export const catalog = {
  press: {
    title: 'Lemonade Stand',
    size: 3,
    plot: [-18.5, -7.5],
    cycle: 5,
    batch: 12,
    cost: 48,
    hire: 180,
    manager: 'Pip',
    product: 'Fresh lemonade',
    color: 'citrus',
  },
  mine: {
    title: 'Flour Mill',
    size: 4,
    plot: [-18, -18],
    cycle: 8,
    batch: 40,
    cost: 145,
    hire: 420,
    manager: 'Flint',
    product: 'Stoneground flour',
    color: 'amber',
  },
  drill: {
    title: 'Berry Farm',
    size: 3,
    plot: [-7.5, -18.5],
    cycle: 11,
    batch: 82,
    cost: 240,
    hire: 650,
    manager: 'Viola',
    product: 'Strawberries',
    color: 'berry',
  },
  works: {
    title: 'Village Bakery',
    size: 4,
    plot: [-8, -8],
    price: 640,
    cycle: 15,
    batch: 168,
    cost: 380,
    hire: 1200,
    manager: 'Poppy',
    product: 'Fresh bread',
    color: 'spark',
  },
  vault: { title: 'Town Hall', size: 4, plot: [-13, -13], color: 'royal' },
};
// Keep the save key and the plot identifiers stable across the village redesign.
// An exact old default may be updated once. A player's choice is theirs to keep.
const formerNames = {
  press: 'Lemon Press',
  mine: 'Gold Mine',
  drill: 'Nectar Drill',
  works: 'Spark Works',
  vault: 'Coin Vault',
};
export const ids = Object.keys(catalog);
export const shops = ids.filter((id) => id !== 'vault');
export const LIMIT = 22;
const MAX_COINS = 1e14;
const number = (value, fallback, min = 0, max = MAX_COINS) =>
  Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback;

export function newCompany(now) {
  const sites = {};
  for (const id of ids) {
    const { plot, title, price } = catalog[id];
    sites[id] = {
      name: title,
      owned: !price,
      plot: price ? null : [...plot],
      level: 1,
      manager: id === 'mine',
      auto: id === 'mine',
      till: id === 'press' ? 36 : 0,
      elapsed: 0,
    };
  }
  return { version: 1, village: true, time: now, coins: 1250, sites };
}

export function capacity(state) {
  return 4000 * 2 ** (state.sites.vault.level - 1);
}

export function output(id, level) {
  return catalog[id].batch * level * 2 ** Math.floor(level / 5);
}

export function investment(id, level, count = 1) {
  const limit = id === 'vault' ? 20 : 40;
  let cost = 0;
  const levels = Math.min(count, limit - level);
  for (let n = level; n < level + levels; n++) {
    cost += id === 'vault' ? 1200 * 2 ** (n - 1) : Math.ceil(catalog[id].cost * 1.34 ** (n - 1));
  }
  return { cost, levels };
}

export function totals(state) {
  let rate = 0,
    bankedRate = 0,
    ready = 0,
    managers = 0;
  for (const id of shops) {
    const site = state.sites[id];
    if (site.manager) managers++;
    ready += site.till;
    if (!site.plot) continue;
    const sales = output(id, site.level) / catalog[id].cycle;
    rate += sales;
    if (site.auto) bankedRate += sales;
  }
  return { rate, bankedRate, ready, managers };
}

function credit(state, site) {
  const amount = Math.min(capacity(state) - state.coins, site.till);
  state.coins += amount;
  site.till -= amount;
  return amount;
}

function bankable(state, dt) {
  let sum = 0;
  for (const id of shops) {
    const site = state.sites[id];
    if (!site.plot || !site.auto) continue;
    const n = Math.floor((site.elapsed + dt) / (catalog[id].cycle * 1000));
    if (n) sum += n * output(id, site.level);
  }
  return sum;
}

function produce(state, dt) {
  for (const id of shops) {
    const site = state.sites[id];
    if (!site.plot) continue;
    const period = catalog[id].cycle * 1000;
    site.elapsed += dt;
    const batches = Math.floor(site.elapsed / period);
    site.elapsed %= period;
    if (batches) site.till = Math.min(MAX_COINS, site.till + batches * output(id, site.level));
    if (site.auto) credit(state, site);
  }
}

// Replay whole batches while preserving cycle remainders. If the vault fills
// offline, split once at that exact millisecond. This gives each till the same
// overflow as live play without stepping through months of production.
export function advance(state, now) {
  if (!Number.isSafeInteger(now) || now < state.time) return;
  const dt = now - state.time;
  state.time = now;
  for (const id of shops) {
    const site = state.sites[id];
    if (site.plot && site.auto && site.till) credit(state, site);
  }
  if (!dt) return;
  const room = capacity(state) - state.coins;
  if (room > 0 && bankable(state, dt) > room) {
    let before = 0,
      full = dt;
    while (full - before > 1) {
      const mid = before + Math.floor((full - before) / 2);
      if (bankable(state, mid) >= room) full = mid;
      else before = mid;
    }
    produce(state, before);
    produce(state, 1);
    produce(state, dt - full);
  } else produce(state, dt);
}

export function snap(id, x, z) {
  const half = catalog[id].size / 2;
  return [Math.round(x - half) + half, Math.round(z - half) + half];
}

export function obstruction(state, id, point) {
  if (!Array.isArray(point) || point.length !== 2) return 'Choose a plot';
  const half = catalog[id].size / 2;
  if (point.some((v) => !Number.isFinite(v) || !Number.isInteger(v - half) || Math.abs(v) + half > LIMIT))
    return 'Outside the building area';
  for (const other of ids) {
    const site = state.sites[other];
    if (id === other || !site.plot) continue;
    if (point.every((v, i) => Math.abs(v - site.plot[i]) < half + catalog[other].size / 2))
      return 'Blocked by ' + site.name;
  }
  return '';
}

export function freePlot(state, id, center) {
  const [x, z] = snap(id, ...center);
  for (let d = 0; d <= LIMIT * 2; d++) {
    for (let i = -d; i <= d; i++) {
      for (const p of [
        [x + i, z - d],
        [x - i, z + d],
        [x - d, z - i],
        [x + d, z + i],
      ])
        if (!obstruction(state, id, p)) return p;
    }
  }
}

export function label(text) {
  return typeof text === 'string' ? Array.from(text.trim().replace(/\s+/g, ' ')).slice(0, 20).join('') : '';
}

// The only purchase boundary. Quoted prices and vacancy are checked again on commit.
export function act(state, action, id, data) {
  if (!Object.hasOwn(catalog, id)) return false;
  const site = state.sites[id],
    spec = catalog[id];
  if (!site || !spec) return false;
  switch (action) {
    case 'place': {
      const cost = site.owned ? 0 : spec.price;
      if (obstruction(state, id, data) || state.coins < cost) return false;
      state.coins -= cost;
      site.owned = true;
      site.plot = [...data];
      break;
    }
    case 'pack':
      if (id === 'vault' || !site.plot) return false;
      site.plot = null;
      break;
    case 'name': {
      const name = label(data);
      if (!site.owned || !name) return false;
      site.name = name;
      break;
    }
    case 'collect':
      if (id === 'vault') return shops.reduce((sum, key) => sum + credit(state, state.sites[key]), 0);
      return credit(state, site);
    case 'invest': {
      if (!site.plot || (data !== 1 && data !== 5) || (id === 'vault' && data !== 1)) return false;
      const { cost, levels } = investment(id, site.level, data);
      if (!levels || cost > state.coins) return false;
      state.coins -= cost;
      site.level += levels;
      break;
    }
    case 'hire':
      if (!site.plot || !spec.hire || site.manager || state.coins < spec.hire) return false;
      state.coins -= spec.hire;
      site.manager = site.auto = true;
      break;
    case 'toggle':
      if (!site.plot || !site.manager) return false;
      site.auto = !site.auto;
      break;
    default:
      return false;
  }
  advance(state, state.time);
  return true;
}

// Rebuild only known fields. Bad positions cannot cover another site or block the board.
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
  for (const id of ids) state.sites[id].plot = null;
  for (const id of ['vault', ...shops]) {
    const spec = catalog[id],
      site = state.sites[id],
      data = saved.sites[id] ?? {};
    const business = id !== 'vault';
    site.name = !saved.village && data.name === formerNames[id] ? spec.title : label(data.name) || spec.title;
    site.owned = !spec.price || data.owned === true;
    if (!site.owned) continue;
    site.level = number(data.level, 1, 1, business ? 40 : 20);
    site.plot = !obstruction(state, id, data.plot) ? data.plot : business ? null : [...spec.plot];
    site.till = business ? number(data.till, 0) : 0;
    site.elapsed = business ? number(data.elapsed, 0, 0, spec.cycle * 1000 - 1) : 0;
    site.manager = business && data.manager === true;
    site.auto = site.manager && data.auto === true;
  }
  state.coins = number(saved.coins, state.coins, 0, capacity(state));
  state.time = number(saved.time, now, 0, now);
  advance(state, now);
  return state;
}
