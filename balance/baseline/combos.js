import { recipes, starters, starterPerks } from './perks.js';

export const COMBO_RANGE = 5;

// Shortest distance between square plots, including diagonal gaps.
function inRange(a, b, catalog) {
  const reach = (catalog[a.kind].size + catalog[b.kind].size) / 2;
  const dx = Math.max(0, Math.abs(a.plot[0] - b.plot[0]) - reach);
  const dz = Math.max(0, Math.abs(a.plot[1] - b.plot[1]) - reach);
  return dx * dx + dz * dz <= COMBO_RANGE * COMBO_RANGE;
}

function linkFor(site) {
  const groups = [];
  for (const recipe of starters) {
    if (site.perks?.[recipe.key]) groups.push({ recipe, owned: true, partners: [], active: true });
  }
  return { groups, active: !!groups.length, partners: [], speed: 1, sale: 0, upgrade: 0 };
}

function add(link, group) {
  link.groups.push(group);
  link.partners.push(...group.partners);
  if (!group.active) return;
  link.active = true;
  const { effect, percent } = group.recipe;
  if (effect === 'speed') link.speed += percent / 100;
  else link[effect] += percent;
}

// A pair needs one owner on that edge. For a row, the owner can be
// at either end or in the middle. Never pass a bonus down a chain.
function membership(recipe, id, neighbours, owns) {
  const near = neighbours.get(id);
  const owned = owns(id);
  let anchor = id;
  let partners = near;
  if (recipe.kinds.length === 2) {
    if (!owned) partners = near.filter(owns);
  } else {
    const qualifies = (center) => {
      const ends = neighbours.get(center);
      return ends.length >= 2 && (owns(center) || ends.some(owns));
    };
    if (!qualifies(id)) {
      const middle = near.find(qualifies);
      if (middle) {
        anchor = middle;
        partners = [middle, ...neighbours.get(middle).filter((other) => other !== id)];
      } else if (!owned) partners = near.filter(owns);
    }
  }
  return { recipe, owned, near, partners, anchor, active: partners.length >= recipe.kinds.length - 1 };
}

// Each current recipe is a pair of trades or a cluster of one trade.
function matches(recipe, a, b, catalog) {
  return (a.kind !== b.kind || recipe.kinds[0] === recipe.kinds[1]) && inRange(a, b, catalog);
}

export function findCombos(sites, catalog) {
  const links = new Map();
  for (const id in sites) if (id !== 'vault') links.set(id, linkFor(sites[id]));
  for (const recipe of recipes) {
    const neighbours = new Map();
    for (const id of links.keys()) {
      const site = sites[id];
      if (!recipe.kinds.includes(site.kind)) continue;
      const near = [];
      for (const [other, adjacent] of neighbours) {
        if (!matches(recipe, site, sites[other], catalog)) continue;
        near.push(other);
        adjacent.push(id);
      }
      neighbours.set(id, near);
    }
    const owns = (key) => !!sites[key].perks?.[recipe.key];
    for (const id of neighbours.keys()) add(links.get(id), membership(recipe, id, neighbours, owns));
  }
  return links;
}

// Only distances to the ghost can change. Compare each affected recipe
// separately, including shops losing one of several active benefits.
export function previewLinks(sites, catalog, before, id, plot) {
  const ghost = { kind: sites[id]?.kind ?? id, plot, perks: plot && sites[id]?.perks };
  const providers = [];
  let luck = 0;
  if (plot && !sites[id]) {
    const free = id === 'press' && !Object.values(sites).some((site) => site.kind === id);
    if (free) ghost.perks = starterPerks(id);
    else {
      for (const [other, link] of before) {
        for (const { recipe } of link.groups) {
          if (!recipe.source || !inRange(ghost, sites[other], catalog)) continue;
          providers.push({ id: other, recipe });
          if (recipe.effect === 'luck') luck = Math.max(luck, recipe.percent);
        }
      }
    }
  }
  const next = linkFor(ghost);
  const changes = [],
    possible = [],
    candidates = [];
  for (const recipe of recipes) {
    if (!recipe.kinds.includes(ghost.kind)) continue;
    const neighbours = new Map(),
      partners = [];
    for (const [other, link] of before) {
      if (other === id) continue;
      const group = link.groups.find((g) => g.recipe === recipe);
      if (!group) continue;
      const now = !!plot && matches(recipe, ghost, sites[other], catalog);
      let near = group.near;
      if (now) partners.push(other);
      if (now !== near.includes(id)) near = now ? near.concat(id) : near.filter((key) => key !== id);
      neighbours.set(other, near);
    }
    if (plot) neighbours.set(id, partners);
    const lost = [],
      gained = [];
    const owns = (key) => !!(key === id ? ghost : sites[key]).perks?.[recipe.key];
    for (const key of neighbours.keys()) {
      const group = membership(recipe, key, neighbours, owns);
      // Preview guaranteed gains only. Separately show what a successful
      // roll could unlock here, without consuming randomness on drag.
      if (key === id && !sites[id] && !ghost.perks && !group.active && recipe.odds[ghost.kind]) {
        const hit = membership(recipe, id, neighbours, (k) => k === id || owns(k));
        if (hit.active) {
          possible.push(recipe);
          candidates.push(...hit.partners);
        }
      }
      if (key === id) add(next, group);
      const was = before.get(key)?.groups.find((g) => g.recipe === recipe)?.active;
      if (was && !group.active) lost.push(key);
      if (!was && group.active) gained.push(key);
    }
    if (lost.length || gained.length) changes.push({ recipe, lost, gained });
  }
  return {
    ...next,
    newBuild: !sites[id],
    possible,
    candidates,
    changes,
    providers,
    luck,
    lost: [...new Set(changes.flatMap((change) => change.lost))],
    gained: [...new Set(changes.flatMap((change) => change.gained))],
  };
}
