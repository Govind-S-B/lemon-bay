// Start all policies with the same opening. Choose clusters deterministically using only plot geometry.
import assert from 'node:assert/strict';
import { act, catalog, newCompany, obstruction, LIMIT } from '../../baseline/economy.js';

const kinds = ['press', 'news', 'pizza', 'coffee', 'market', 'factory'];

export function orderField(layout, near) {
  const helpers = layout.sites.filter((s) => s.kind !== 'tower');
  const towers = layout.sites.filter((s) => s.kind === 'tower');
  const links = new Map(towers.map((t) => [t, helpers.filter((s) => near(t, s))]));
  const available = new Set(towers);
  function core(group) {
    const first = [];
    let total = 0;
    for (const k of kinds) {
      let best = -1,
        choice;
      for (const s of helpers)
        if (s.kind === k) {
          let count = 0;
          for (const t of group) if (links.get(t).includes(s)) count++;
          if (count > best) {
            choice = s;
            best = count;
          }
        }
      if (choice) {
        first.push(choice);
        total += best;
      }
    }
    return { first, total };
  }
  // Maximize six-type coverage with only one shop of each type available.
  // Try every first Tower and greedily add three more. Geometry breaks ties.
  let top;
  for (const a of towers) {
    const group = [a];
    while (group.length < 4) {
      let best = -1,
        winner;
      for (const t of towers)
        if (!group.includes(t)) {
          const score = core([...group, t]).total;
          if (score > best) {
            best = score;
            winner = t;
          }
        }
      group.push(winner);
    }
    const c = core(group);
    if (!top || c.total > top.total) top = { ...c, group };
  }
  const ordered = [...top.first, ...top.group];
  const initial = ordered.length;
  const built = new Set(top.first);
  for (const t of top.group) available.delete(t);
  // Then choose groups of up to four Towers with good coverage and cheap setup.
  while (available.size) {
    const group = [],
      needed = new Set();
    while (group.length < 4 && available.size) {
      let best = -Infinity,
        winner;
      for (const t of available) {
        const nearby = links.get(t);
        const score =
          10 * new Set(nearby.map((s) => s.kind)).size -
          nearby.filter((s) => !built.has(s) && !needed.has(s)).length +
          0.1 * nearby.filter((s) => s.kind === 'pizza' || s.kind === 'coffee').length;
        if (score > best) {
          best = score;
          winner = t;
        }
      }
      for (const s of links.get(winner)) if (!built.has(s)) needed.add(s);
      group.push(winner);
      available.delete(winner);
    }
    if (!available.size) for (const s of helpers) if (!built.has(s)) needed.add(s);
    const rank = (s) => (s.kind === 'market' ? -2 : s.kind === 'factory' ? -1 : kinds.indexOf(s.kind));
    ordered.push(...[...needed].sort((a, b) => rank(a) - rank(b)), ...group);
    for (const s of needed) built.add(s);
  }
  assert.equal(ordered.length, layout.sites.length);
  assert.equal(new Set(ordered).size, ordered.length);
  return { ordered, initial };
}

// Prove the one-off reorganization can be made with ordinary moves. First
// park every retained shop on a plot clear of all initial destination slots.
export function relocate(state, initial, original) {
  const vacant = newCompany(0);
  vacant.coins = 1e13;
  assert(act(vacant, 'place', 'vault', state.sites.vault.plot));
  const keys = Object.keys(state.sites).filter((id) => id !== 'vault');
  const unused = new Set(keys);
  const map = initial.map(({ kind, plot }) => {
    assert(act(vacant, 'build', kind, plot, { random: () => 0.99999 }));
    const id = [...unused].find((id) => state.sites[id].kind === kind);
    assert(id);
    unused.delete(id);
    return { id, from: keys.indexOf(id), kind, plot };
  });
  for (const id of unused) assert(act(state, 'demolish', id));
  for (const { id, kind } of map) {
    const limit = LIMIT - catalog[kind].size / 2;
    let spot;
    for (let x = -limit; !spot && x <= limit; x++)
      for (let z = -limit; !spot && z <= limit; z++) {
        if (!obstruction(vacant, kind, [x, z]) && !obstruction(state, id, [x, z])) spot = [x, z];
      }
    assert(spot);
    assert(act(state, 'place', id, spot));
  }
  return map.map(({ id, plot, from }, idx) => {
    assert(act(state, 'place', id, plot));
    return { ...original[from], plot, idx, from };
  });
}
