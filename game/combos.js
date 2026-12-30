import { perks, recipes, starters, starterPerks } from './perks.js';

export const COMBO_RANGE = 5;
const { lunchRush, industrialSupply, corporateSponsorship } = perks;
const pairsAndRows = recipes.filter((rule) => rule.kinds);

// Shortest distance between square plots, including diagonal gaps.
function inRange(a, b, catalog) {
  const reach = (catalog[a.kind].size + catalog[b.kind].size) / 2;
  const dx = Math.max(0, Math.abs(a.plot[0] - b.plot[0]) - reach);
  const dz = Math.max(0, Math.abs(a.plot[1] - b.plot[1]) - reach);
  return dx * dx + dz * dz <= COMBO_RANGE * COMBO_RANGE;
}

// A purchase needs just the existing providers, never a hypothetical
// layout or a new shop's rolls. Its own drop cannot lower its price.
export function placementBonuses(sites, catalog, kind, plot) {
  const ghost = { kind, plot };
  let luck = 0,
    construction = 0;
  for (const id in sites) {
    const site = sites[id];
    if (!site.perks || !inRange(ghost, site, catalog)) continue;
    if (site.perks.luckyLemon) luck = perks.luckyLemon.percent;
    if (site.perks.industrialSupply) construction = industrialSupply.percent;
  }
  return { luck, construction };
}

// A preview changes only edges touching the ghost. Other shops can still
// change payout two hops away if their strongest Tower gains or loses a type.
function neighbourhood(sites, catalog, before, ghost) {
  const edges = new Map();
  const moved = before?.has(ghost) && sites[ghost];
  // Match the order of a committed layout even when an older building
  // moves into range. Row anchors depend on the first qualifying shop.
  const order = moved && new Map(Object.keys(sites).map((id, i) => [id, i]));
  for (const id in sites) {
    if (id === 'vault') continue;
    if (!before) {
      const near = [];
      for (const [other, adjacent] of edges) {
        if (!inRange(sites[id], sites[other], catalog)) continue;
        near.push(other);
        adjacent.push(id);
      }
      edges.set(id, near);
    } else if (id === ghost) {
      edges.set(id, []);
    } else {
      const near = before.get(id).near;
      const present = !!sites[ghost] && inRange(sites[id], sites[ghost], catalog);
      if (present === near.includes(ghost)) edges.set(id, near);
      else if (!present)
        edges.set(
          id,
          near.filter((k) => k !== ghost),
        );
      else {
        const adjacent = near.concat(ghost);
        if (moved) adjacent.sort((a, b) => order.get(a) - order.get(b));
        edges.set(id, adjacent);
      }
    }
  }
  if (before && sites[ghost]) {
    for (const [id, near] of edges) if (near.includes(ghost)) edges.get(ghost).push(id);
  }
  return edges;
}

function linkFor(site, near = []) {
  const groups = [];
  for (const recipe of starters) {
    if (site.perks?.[recipe.key]) groups.push({ recipe, owned: true, partners: [], active: true });
  }
  return { groups, near, active: !!groups.length, partners: [], speed: 1, sale: 0, upgrade: 0, sponsorTypes: 0 };
}

function add(link, group) {
  link.groups.push(group);
  for (const id of group.partners) if (!link.partners.includes(id)) link.partners.push(id);
  if (!group.active) return;
  link.active = true;
  // A shop can be helping other businesses without improving its own rate.
  if (group.outgoingOnly) return;
  const { effect, percent } = group.recipe;
  if (effect === 'speed') link.speed += percent / 100;
  else if (effect === 'sponsorship') link.sponsorTypes = group.sponsorTypes;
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

// Lunch affects an owner and the other food trade as a pair. Independently,
// a food owner can serve Factories and Towers without a food partner.
function matchTrades(sites, links, recipe) {
  const neighbours = new Map();
  const owns = (key) => !!sites[key].perks?.[recipe.key];
  for (const [id, link] of links) {
    const kind = sites[id].kind;
    if (recipe.kinds.includes(kind)) {
      const partner = recipe.kinds[0] === kind ? recipe.kinds[1] : recipe.kinds[0];
      neighbours.set(
        id,
        link.near.filter((k) => sites[k].kind === partner),
      );
    } else if (recipe.recipients?.includes(kind)) {
      const partners = link.near.filter(owns);
      if (partners.length) add(link, { recipe, partners, active: true, owned: false });
    }
  }
  for (const id of neighbours.keys()) {
    const group = membership(recipe, id, neighbours, owns);
    const link = links.get(id);
    if (recipe === lunchRush && group.owned) {
      group.serves = link.near.filter((k) => recipe.recipients.includes(sites[k].kind));
      if (group.serves.length) {
        group.outgoingOnly = !group.active;
        group.active = true;
        group.partners = group.partners.concat(group.serves);
      }
    }
    add(link, group);
  }
}

function supply(sites, links) {
  for (const [id, link] of links) {
    const owned = !!sites[id].perks?.industrialSupply;
    const providers = link.near.filter((k) => sites[k].perks?.industrialSupply);
    if (!owned && !providers.length) continue;
    const partners = owned ? link.near : providers;
    add(link, {
      recipe: industrialSupply,
      owned,
      partners,
      providers,
      active: !!partners.length,
      outgoingOnly: !providers.length,
    });
  }
}

function sponsorship(sites, catalog, links) {
  const types = Object.keys(catalog).filter((k) => k !== 'vault' && k !== 'tower');
  const best = new Map();
  for (const [id, link] of links) {
    if (sites[id].kind !== 'tower') continue;
    const partners = link.near.filter((k) => sites[k].kind !== 'tower');
    const present = new Set(partners.map((k) => sites[k].kind));
    const group = {
      recipe: corporateSponsorship,
      owned: true,
      partners,
      anchor: id,
      active: !!partners.length,
      sponsorTypes: present.size,
      missing: types.filter((k) => !present.has(k)),
    };
    add(link, group);
    for (const partner of partners) {
      const offer = best.get(partner);
      if (!offer || group.sponsorTypes > offer.sponsorTypes) best.set(partner, group);
    }
  }
  for (const [id, offer] of best) {
    add(links.get(id), { ...offer, owned: false, partners: [offer.anchor] });
  }
}

function resolve(sites, catalog, edges) {
  const links = new Map();
  for (const [id, near] of edges) links.set(id, linkFor(sites[id], near));
  for (const recipe of pairsAndRows) matchTrades(sites, links, recipe);
  supply(sites, links);
  sponsorship(sites, catalog, links);
  return links;
}

export function findCombos(sites, catalog) {
  return resolve(sites, catalog, neighbourhood(sites, catalog));
}

function strength(group) {
  return group?.active && !group.outgoingOnly ? (group.sponsorTypes ?? 1) : 0;
}

// Compare what each business receives, including smaller or stronger
// Sponsorship offers and losing one provider while retaining another.
function differences(before, after) {
  const changes = new Map();
  for (const [id, link] of after) {
    const prior = before.get(id)?.groups || [];
    function compare(recipe, a, b) {
      if (recipe.source || a === b) return;
      if (!changes.has(recipe)) changes.set(recipe, { recipe, lost: [], gained: [] });
      const change = changes.get(recipe);
      (b > a ? change.gained : change.lost).push(id);
    }
    for (const group of link.groups) {
      const earlier = prior.find((g) => g.recipe === group.recipe);
      compare(group.recipe, strength(earlier), strength(group));
    }
    for (const group of prior) {
      if (!link.groups.some((g) => g.recipe === group.recipe)) compare(group.recipe, strength(group), 0);
    }
  }
  return [...changes.values()];
}

export function previewLinks(sites, catalog, before, id, plot, rolled) {
  const newBuild = !sites[id];
  const kind = sites[id]?.kind ?? id;
  const free = newBuild && kind === 'press' && !Object.values(sites).some((site) => site.kind === kind);
  const ghost = { kind, plot, perks: free ? starterPerks(kind) : rolled ?? sites[id]?.perks };
  const layout = { ...sites };
  if (plot) layout[id] = ghost;
  else delete layout[id];
  const edges = neighbourhood(layout, catalog, before, id);
  const after = resolve(layout, catalog, edges);
  const next = after.get(id) ?? linkFor(ghost);
  const changes = differences(before, after);
  const possible = [],
    candidates = new Set(),
    providers = [];
  let luck = 0,
    construction = 0;
  if (plot && newBuild && !free) {
    ({ luck, construction } = placementBonuses(sites, catalog, kind, plot));
    for (const other of next.near)
      if (sites[other].perks?.luckyLemon) providers.push({ id: other, recipe: perks.luckyLemon });

    // No dice are drawn on drag. Neighbour perks are independent, so one
    // all-hits layout identifies every potential gain, including those
    // that benefit only the new shop's neighbours.
    if (!rolled && next.near.length) {
      const eligible = recipes.filter((rule) => rule.odds[kind]);
      const wins = Object.fromEntries(eligible.map((rule) => [rule.key, true]));
      const hit = resolve({ ...layout, [id]: { ...ghost, perks: wins } }, catalog, edges);
      for (const { recipe, gained } of differences(after, hit)) {
        if (!gained.length) continue;
        possible.push(recipe);
        for (const key of gained) {
          if (key !== id) candidates.add(key);
          else
            for (const partner of hit.get(id).groups.find((g) => g.recipe === recipe).partners)
              candidates.add(partner);
        }
      }
    }
  }
  return {
    ...next,
    before,
    after,
    newBuild,
    free,
    possible,
    candidates: [...candidates],
    changes,
    providers,
    construction,
    luck,
    lost: [...new Set(changes.flatMap((change) => change.lost))],
    gained: [...new Set(changes.flatMap((change) => change.gained))],
  };
}
