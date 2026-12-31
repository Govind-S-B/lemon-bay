// Development fixtures. Scripted actions run against the game's economy.
// A scenario describes player choices. Only successful transactions enter the log.
import {
  act,
  advance,
  catalog,
  combos,
  freePlot,
  newCompany,
  tillFull,
  vaultInfo,
} from '../src/mechanics/economy.js';
import { reading } from '../src/runtime/sound.js';
import { hash, random } from '../src/scenery/noise.js';
import { scanTills } from '../src/interface/tills.js';

export { random };

export function census(state) {
  const shops = combos(state);
  const reading = scanTills(shops, state.sites, new Map());
  const sites = Array.from(shops.keys(), (id) => state.sites[id]);
  return {
    reading,
    shops: sites.length,
    working: sites.filter((s) => s.auto).length,
    links: [...shops.values()].filter((s) => s.groups.some((g) => g.active && g.partners.length)).length,
    vault: state.sites.vault.level,
    milestones: reading[3] + 1 - state.sites.vault.level,
  };
}

export const stages = {
  empty: [0, 0, 0, 0, false],
  stand: [1, 0, 0, 0, false],
  row: [3, 0, 2, 0, false],
  crew: [7, 4, 2, 0, false],
  district: [7, 4, 2, 9, false],
  mature: [7, 4, 2, 64, true],
};

// These are explicit constructed comparisons. No claim about a typical play style.
export function fixed(key, seconds, behavior = 'quiet') {
  const reading = stages[key];
  if (!reading) throw Error('Unknown stage ' + key);
  const start = {
    time: 0,
    reading,
    action: 'initial',
    shops: reading[0],
    working: (reading[1] * reading[0]) / 4,
    links: reading[2] === 2 ? reading[0] : 0,
    vault: key === 'mature' ? 9 : key === 'district' ? 2 : 1,
  };
  start.milestones = reading[3] - start.vault + 1;
  const events = [start];
  for (let time = 1; behavior !== 'quiet' && time < seconds; time += 12) {
    events.push({ ...start, time, action: behavior === 'burst' ? 'invest' : 'inspect' });
  }
  return events;
}

export function simulate(seconds, seed = 1) {
  const r = random(seed),
    state = newCompany(0);
  const events = [{ time: 0, action: 'initial', ...census(state) }];
  const ids = [];
  let quiet = 0;
  const change = (action, id, data) => {
    const result = act(state, action, id, data, { random: r });
    if (!result) return false;
    if (action === 'build') ids.push(result);
    events.push({ time: state.time / 1000, action, id: action === 'build' ? result : id, ...census(state) });
    return true;
  };
  // No money is injected. Collect full tills, hire, expand and buy upgrades.
  for (let ms = 1500 + Math.floor(4000 * r()); ms < seconds * 1000;) {
    advance(state, ms);
    let acted = false;
    if (ms >= quiet) {
      for (const id of ids) if (tillFull(state.sites[id])) acted = change('collect', id) || acted;
      const shop = ids.find((id) => !state.sites[id].auto);
      if (shop && (ids.length >= 3 || r() < 0.35)) acted = change('hire', shop) || acted;
      const next = ['press', 'press', 'press', 'news', 'pizza', 'coffee', 'market', 'factory', 'tower'][
        ids.length
      ];
      if (
        next &&
        (!ids.length || r() < 0.7) &&
        state.coins >= (ids.length ? BigInt(catalog[next].price) : 0n)
      ) {
        acted = change('build', next, freePlot(state, next, [0, 0])) || acted;
      }
      if (ids.length && (r() < 0.35 || !next)) {
        const id = ids[Math.floor(ids.length * r())];
        acted = change('invest', id, r() < 0.4 ? 5 : 1) || acted;
      }
      if (state.coins >= vaultInfo(state).fee) acted = change('upgrade-vault', 'vault') || acted;
      if (!acted && r() < 0.12) events.push({ time: ms / 1000, action: 'inspect', ...census(state) });
      if (ms > 90000 && r() < 0.05) quiet = ms + 30000 + Math.floor(r() * 60000);
    }
    ms += Math.floor((seconds > 3600 && ms > 1200000 ? 40000 : 1500) * (1 + 3 * r()));
  }
  return events;
}

export function reader(events, age = 0) {
  let cursor = 0,
    live = -1,
    build = -Infinity,
    momentum = -1;
  return (time, i) => {
    // The production scheduler reads the town 750 ms before the next attack.
    const at = Math.max(0, time + 0.27 - 0.75),
      since = cursor;
    while (cursor < events.length && events[cursor].time <= at) {
      const e = events[cursor++];
      if (e.action !== 'initial') live = e.time + 18;
      if (['build', 'invest', 'upgrade-vault'].includes(e.action)) {
        if (e.time < build + 24) momentum = e.time + 24;
        build = e.time;
      }
    }
    const town = events[cursor - 1];
    return {
      state: reading(town.reading, age + i, hash),
      live: live > at,
      fast: momentum > at,
      town,
      events: events.slice(since, cursor),
    };
  };
}
