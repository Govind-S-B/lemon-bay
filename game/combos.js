import { perks, recipes, starterPerks } from './perks.js';

export const COMBO_RANGE = 5;
const { luckyLemon, lunchRush, industrialSupply, corporateSponsorship, lemonadeRow } = perks;
const trades = {};
for (const recipe of recipes)
  for (const kind of recipe.kinds || []) trades[kind] = recipe;

// Shortest distance between square plots, including diagonal gaps.
function inRange(a, b, reach) {
  const dx = Math.max(0, Math.abs(a[0] - b[0]) - reach);
  if (dx > COMBO_RANGE) return false;
  const dz = Math.max(0, Math.abs(a[1] - b[1]) - reach);
  return dx * dx + dz * dz <= COMBO_RANGE * COMBO_RANGE;
}

function adjacent(site, catalog, kind, plot) {
  return inRange(site.plot, plot, (catalog[site.kind].size + catalog[kind].size) / 2);
}

// Only existing providers affect a purchase. A preview already knows its neighbours.
export function placementBonuses(sites, catalog, kind, plot, near) {
  let luck = 0, construction = 0;
  for (const id of near || Object.keys(sites)) {
    const site = sites[id], owned = site.perks;
    if (!owned?.luckyLemon && !owned?.industrialSupply) continue;
    if (!near && !adjacent(site, catalog, kind, plot)) continue;
    if (owned.luckyLemon) luck = luckyLemon.percent;
    if (owned.industrialSupply) construction = industrialSupply.percent;
    if (luck && construction) break;
  }
  return { luck, construction };
}

function linkFor(site, near = []) {
  const groups = [];
  if (site.perks?.luckyLemon) groups.push({ recipe: luckyLemon, owned: true, partners: [], active: true });
  return { groups, near, speed: 1, sale: 0, upgrade: 0, sponsorTypes: 0 };
}

function add(link, group) {
  link.groups.push(group);
  if (!group.active || group.outgoingOnly) return;
  const { effect, percent } = group.recipe;
  if (effect === 'speed') link.speed += percent / 100;
  else if (effect === 'sponsorship') link.sponsorTypes = group.sponsorTypes;
  else link[effect] += percent;
}

// Resolve the primary pair or row before choosing a middle stand or sponsor.
function direct(site, catalog, id, link, sponsors) {
  const { kind, perks } = site(id);
  const recipe = trades[kind];
  const [a, b] = recipe.kinds;
  const partner = a === kind ? b : a;
  const owned = !!perks?.[recipe.key];
  const receivesLunch = lunchRush.recipients.includes(kind);
  const servesLunch = recipe === lunchRush && owned;
  let near = [], towers;
  const shared = [], supply = [], lunch = [];
  let covered = owned;
  const present = kind === 'tower' && new Set(), tradesNear = present && [];
  for (const k of link.near) {
    const { kind, perks } = site(k);
    if (kind === partner) {
      near.push(k);
      if (!covered && perks?.[recipe.key]) {
        if (recipe === lemonadeRow) covered = true;
        else shared.push(k);
      }
    }
    if (perks?.industrialSupply) supply.push(k);
    if ((receivesLunch && perks?.lunchRush) || (servesLunch && lunchRush.recipients.includes(kind)))
      lunch.push(k);
    if (kind === 'tower') {
      if (!present) (towers ??= []).push(k);
    } else if (present) {
      tradesNear.push(k);
      present.add(kind);
    }
  }
  if (towers) sponsors.push({ link, towers });
  if (near.length === link.near.length) near = link.near;
  if (receivesLunch && lunch.length)
    add(link, { recipe: lunchRush, partners: lunch, active: true, owned: false });
  const partners = covered ? near : shared;
  const group = { recipe, owned, near, partners, anchor: id, active: partners.length >= recipe.kinds.length - 1 };
  if (servesLunch) {
    group.serves = lunch;
    if (lunch.length) {
      group.outgoingOnly = !group.active;
      group.active = true;
      group.partners = partners.concat(lunch);
    }
  }
  add(link, group);
  if (perks?.industrialSupply || supply.length) {
    const owned = !!perks?.industrialSupply;
    const partners = owned ? link.near : supply;
    add(link, { recipe: industrialSupply, owned, partners, providers: supply,
      active: !!partners.length, outgoingOnly: !supply.length });
  }
  if (present) {
    const missing = Object.keys(catalog).filter(k => k !== 'vault' && k !== 'tower' && !present.has(k));
    const offer = { recipe: corporateSponsorship, owned: true, partners: tradesNear, anchor: id,
      active: !!tradesNear.length, sponsorTypes: present.size, missing };
    add(link, offer);
    return offer;
  }
  return group;
}

const row = link => link.groups.find(g => g.recipe === lemonadeRow);
// Only a Tower offer or row centre can affect shops one edge farther.
function resolve(site, catalog, links, ids, before) {
  const ends = [], sponsors = [];
  for (const id of ids) {
    const link = links.get(id);
    const group = direct(site, catalog, id, link, sponsors);
    if (group.recipe === lemonadeRow && !group.active) ends.push(group);
    const prev = before?.get(id);
    if (!prev || prev.near === link.near) continue;
    const tower = group.recipe === corporateSponsorship;
    if (!tower && (group.recipe !== lemonadeRow || !(group.active || row(prev).active))) continue;
    for (const k of tower ? group.partners : group.near) {
      const other = links.get(k);
      if (other !== before.get(k)) continue;
      if (!tower) {
        const end = row(other);
        if (end.active && end.anchor === k) continue;
      }
      links.set(k, linkFor(site(k), other.near));
      ids.push(k);
    }
  }
  // Only unfinished rows and shops next to a Tower need a second pass.
  for (const group of ends) {
    for (const middle of group.near) {
      const center = row(links.get(middle));
      if (!center.active || center.anchor !== middle) continue;
      const id = group.anchor;
      group.active = true;
      group.anchor = middle;
      group.partners = [middle, ...center.near.filter(k => k !== id)];
      links.get(id).speed += lemonadeRow.percent / 100;
      break;
    }
  }
  for (const { link, towers } of sponsors) {
    let best;
    for (const k of towers) {
      const offer = links.get(k).groups.at(-1);
      if (!best || offer.sponsorTypes > best.sponsorTypes) best = offer;
    }
    add(link, { ...best, owned: false, partners: [best.anchor] });
  }
  return links;
}

export function findCombos(sites, catalog) {
  const links = new Map();
  const placed = [];
  for (const id in sites) {
    if (id === 'vault') continue;
    const { plot, kind } = sites[id];
    const radius = catalog[kind].size / 2;
    const near = [];
    for (const other of placed) {
      if (!inRange(plot, other.plot, radius + other.radius)) continue;
      near.push(other.id);
      other.near.push(id);
    }
    placed.push({ id, plot, radius, near });
    links.set(id, linkFor(sites[id], near));
  }
  return resolve(k => sites[k], catalog, links, links.keys());
}

// Previews and committed edits share all unchanged links.
export function editCombos(sites, catalog, before, id, ghost = sites[id]) {
  const site = k => k === id ? ghost : sites[k];
  const old = before.get(id)?.near, near = [];
  if (ghost?.plot) {
    for (const k of before.keys())
      if (k !== id && adjacent(sites[k], catalog, ghost.kind, ghost.plot)) near.push(k);
    if (old?.length === near.length && old.every((k, i) => near[i] === k)) return before;
  }
  const links = new Map(before);
  const changed = [];
  function replace(k, near) {
    links.set(k, linkFor(site(k), near));
    changed.push(k);
  }
  if (old) for (const k of old)
    if (!near.includes(k)) replace(k, before.get(k).near.filter(x => x !== id));
  let earlier;
  for (const k of near) {
    if (old?.includes(k)) continue;
    const neighbours = before.get(k).near.slice();
    if (old) {
      // A row chooses its first eligible center in original insertion order.
      if (!earlier) {
        earlier = new Set();
        for (const x of before.keys()) {
          if (x === id) break;
          earlier.add(x);
        }
      }
      let at = 0;
      while (earlier.has(neighbours[at])) at++;
      neighbours.splice(at, 0, id);
    } else neighbours.push(id);
    replace(k, neighbours);
  }
  if (!ghost?.plot) links.delete(id);
  else replace(id, near);
  return resolve(site, catalog, links, changed, before);
}

function strength(group) {
  return group?.active && !group.outgoingOnly ? (group.sponsorTypes ?? 1) : 0;
}

function differences(before, after, repriced) {
  const changes = [];
  function compare(id, recipe, a, b) {
    if (a === b || recipe.source) return;
    let change = changes.find(c => c.recipe === recipe);
    if (!change) changes.push(change = { recipe, lost: [], gained: [] });
    (b > a ? change.gained : change.lost).push(id);
  }
  for (const [id, link] of after) {
    const prior = before.get(id);
    if (link === prior) continue;
    if (prior) {
      if (prior.speed !== link.speed || prior.sale !== link.sale || prior.sponsorTypes !== link.sponsorTypes)
        repriced.push(id);
      else if (prior.upgrade === link.upgrade) continue;
    }
    for (const group of link.groups) {
      const earlier = prior?.groups.find(g => g.recipe === group.recipe);
      compare(id, group.recipe, strength(earlier), strength(group));
    }
    if (prior) for (const group of prior.groups)
      if (!link.groups.some(g => g.recipe === group.recipe)) compare(id, group.recipe, strength(group), 0);
  }
  return changes;
}

export function previewLinks(sites, catalog, before, id, plot, rolled, free) {
  const current = sites[id], newBuild = !current, kind = current?.kind ?? id;
  const ghost = { kind, plot, perks: free ? starterPerks(kind) : rolled ?? current?.perks };
  const after = editCombos(sites, catalog, before, id, ghost);
  const next = after.get(id) ?? linkFor(ghost);
  const repriced = plot || newBuild ? [] : [id];
  const changes = after === before ? [] : differences(before, after, repriced);
  const affected = read => changes.length ? [...new Set(changes.flatMap(read))] : [];
  const discounts = plot && newBuild && !free
    ? placementBonuses(sites, catalog, kind, plot, next.near)
    : { luck: 0, construction: 0 };
  return {
    ...next, before, after, newBuild, free, changes, repriced, ...discounts,
    lost: affected(c => c.lost), gained: affected(c => c.gained),
  };
}
