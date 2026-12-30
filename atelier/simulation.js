// The workshop gallery runs its own fixed five-plot demonstration. It has
// no storage or purchases in the playable village. Its original timing is
// also the reference for the animated delivery, lighting and mesh tests.
export const catalog = {
  press: { title: 'Lemonade Stand', size: 3, plot: [-18.5, -7.5], cycle: 5, batch: 12, hire: 180 },
  mine: { title: 'Flour Mill', size: 4, plot: [-18, -18], cycle: 8, batch: 40, hire: 420 },
  drill: { title: 'Berry Farm', size: 3, plot: [-7.5, -18.5], cycle: 11, batch: 82, hire: 650 },
  works: { title: 'Village Bakery', size: 4, plot: [-8, -8], cycle: 15, batch: 168, hire: 1200 },
  vault: { title: 'Town Hall', size: 4, plot: [-13, -13] },
};
export const ids = Object.keys(catalog);
export const shops = ids.filter((id) => id !== 'vault');

export function newCompany(time) {
  const sites = {};
  for (const id of ids) {
    const { plot, title } = catalog[id];
    sites[id] = {
      name: title, owned: id !== 'works', plot: id === 'works' ? null : [...plot], level: 1,
      manager: id === 'mine', auto: id === 'mine', till: id === 'press' ? 36 : 0, elapsed: 0,
    };
  }
  return { exhibit: catalog, time, coins: 1250, sites };
}
export const capacity = (state) => 4000 * 2 ** (state.sites.vault.level - 1);
export const output = (id) => catalog[id].batch;

function credit(state, site) {
  const amount = Math.min(capacity(state) - state.coins, site.till);
  state.coins += amount;
  site.till -= amount;
  return amount;
}
export function advance(state, now) {
  for (const id of shops) {
    const site = state.sites[id];
    if (!site.plot) continue;
    const period = catalog[id].cycle * 1000;
    site.elapsed += now - state.time;
    site.till += Math.floor(site.elapsed / period) * output(id);
    site.elapsed %= period;
    if (site.auto) credit(state, site);
  }
  state.time = now;
}
export function obstruction(state, id, point) {
  for (const other of ids) {
    const site = state.sites[other];
    if (other === id || !site.plot) continue;
    const gap = (catalog[id].size + catalog[other].size) / 2;
    if (point.every((v, i) => Math.abs(v - site.plot[i]) < gap)) return 'Blocked by ' + site.name;
  }
  return '';
}
export function act(state, action, id, point) {
  const site = state.sites[id];
  switch (action) {
    case 'place':
      if (obstruction(state, id, point)) return false;
      if (!site.owned) state.coins -= 640;
      site.owned = true;
      site.plot = [...point];
      break;
    case 'pack':
      site.plot = null;
      break;
    case 'collect':
      return credit(state, site);
    case 'invest':
      state.coins -= 1200;
      site.level++;
      break;
    case 'hire':
      state.coins -= catalog[id].hire;
      site.manager = site.auto = true;
      break;
    case 'toggle':
      site.auto = !site.auto;
      break;
    default:
      return false;
  }
  advance(state, state.time);
  return true;
}
