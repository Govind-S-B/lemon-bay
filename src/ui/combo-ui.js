import { icon } from './art.js';
import { escape, compactCash, htmlList } from './format.js';
import {
  catalog,
  buildingPerks,
  combos,
  comboPreview,
  investment,
  upgradeQuote,
  cyclePeriod,
  baseBatch,
  saleAmount,
  saleStats,
} from '../simulation/economy.js';
import { COMBO_RANGE } from '../simulation/combos.js';
import { perks } from '../simulation/perks.js';
import { levelPrice } from '../simulation/progression.js';
import { clockText, bolt, pinAt } from './rush-ui.js';

const { corporateSponsorship, lunchRush, industrialSupply, lemonadeRow } = perks;
const range = COMBO_RANGE + ' tiles';
const metrics = {
  speed: ['clock', 'Speed'],
  sale: ['coin', 'Per sale'],
  upgrade: ['up', 'Upgrade cost'],
  luck: ['sparkle', 'Legendary odds'],
  multiplier: ['sparkle', 'Sales &amp; capacity'],
  sponsorship: ['trend', 'Per sale'],
};
const sponsorStep = 1 + corporateSponsorship.percent / 100;
function amount({ effect, percent, factor }, types = 0) {
  if (effect === 'luck') return 'Higher';
  if (effect === 'sponsorship') return Number((sponsorStep ** types).toFixed(2)) + '×';
  return factor ? factor + '×' : (effect === 'upgrade' ? '−' : '+') + percent + '%';
}
const luckDescription = 'New buildings placed nearby are more likely to be Legendary.';
const effectText = (recipe, types) => recipe.source ? luckDescription
  : amount(recipe, types) + ' ' + metrics[recipe.effect][1].toLowerCase();
export function badge({ duration, effect }) {
  const style = duration ? 'timed' : effect === 'sponsorship' ? 'sale perk-sponsorship' : effect;
  return `<span aria-hidden="true" class="perk perk-${style}">${duration ? bolt : icon(metrics[effect][0])}</span>`;
}
const names = ({ sites }, ids) =>
  htmlList(ids.slice(0, 2), (key, i) => (i ? ' &amp; ' : '') + escape(sites[key].name)) +
  (ids.length > 2 ? ' + ' + (ids.length - 2) + ' more' : '');
const shops = (n) => n + (n === 1 ? ' shop' : ' shops');

function coverage({ sponsorTypes, missing }) {
  return sponsorTypes + '/' + (sponsorTypes + missing.length) + ' types';
}
const row = (key, value) => `<div class="inspect-fact"><span>${key}</span><b>${value}</b></div>`;
const rule = text => `<p>${text}</p>`;

// Screen readers get the same requirements and sources as the inspector,
// with a short caption in place of the rule and individual fact rows.
function describe(state, id, group, inspect = false) {
  const { recipe, owned, partners, providers, serves, active, outgoingOnly } = group;
  if (recipe.source) return inspect ? rule(luckDescription) : luckDescription;
  if (recipe === corporateSponsorship) {
    const types = coverage(group);
    const missing = owned && group.missing.map(k => catalog[k].title).join(', ');
    const from = owned ? '' : names(state, partners);
    if (!inspect) return owned ? types + (missing ? ' · Missing ' + missing : ' · All types nearby')
      : 'From ' + from + ' · ' + types;
    return (owned ? '' : row('From', from)) + row('Shop types', types) + (missing ? row('Missing', missing) : '') +
      rule(owned ? `Each different shop type multiplies sales by ${sponsorStep}×. Shops use their strongest Tower bonus.`
        : 'Only the strongest Tower bonus applies.');
  }
  if (recipe === industrialSupply) {
    const from = names(state, providers);
    const help = 'Nearby builds and upgrades cost ' + recipe.percent + '% less';
    if (!inspect) return owned ? help + (from ? ' · Also from ' + from : '') : 'From ' + from;
    return (from ? row('From', from) : '') + (owned ? row('Serving', shops(partners.length)) : '') +
      rule(help + '. Only one supplier counts.');
  }
  if (recipe === lemonadeRow) {
    const count = partners.length + 1;
    if (inspect) return (active ? row('In this row', names(state, partners)) : row('Stands in range', count + ' of 3')) +
      rule(`One stand must be within ${range} of two others. Only one needs the perk. A straight line is optional.`);
    if (!active) return `${count}/3 stands · Place ${3 - count} more within ${range}`;
  }
  const needs = !active || outgoingOnly;
  let facts;
  if (needs) {
    const other = recipe.kinds.find(k => k !== state.sites[id].kind);
    const partner = catalog[other].title;
    facts = inspect ? row('Needs', partner) : `Needs a ${partner} within ${range}`;
  } else {
    const pairs = serves ? group.near : partners;
    const sources = names(state, owned ? pairs : pairs.filter(k => state.sites[k].perks[recipe.key]));
    const label = owned ? 'With' : 'From';
    facts = inspect ? row(label, sources) : label + ' ' + sources;
  }
  if (serves?.length) {
    if (inspect) facts += row('Boosts', names(state, serves));
    else {
      const help = 'Boosts ' + shops(serves.length);
      return needs ? help + ' · ' + facts : facts + ' · ' + help;
    }
  }
  if (!inspect) return facts;
  if (recipe === lunchRush) return facts + rule('Pizza and Coffee speed each other up. A shop with this perk also speeds up nearby Factories and Towers.');
  return facts + rule(recipe === perks.morningEdition
    ? 'Place a Newspaper Stall near a Tower. Both cost less to upgrade.'
    : 'Pair a Supermarket with a Factory. Both earn more per sale.');
}

export const priceChange = (a, b) => compactCash(a) + ' → ' + compactCash(b);
function result(state, id, { recipe, active, outgoingOnly }, count, quote) {
  if (outgoingOnly) return 'Nearby only';
  if (!active) return 'Inactive';
  if (recipe.source) return 'Permanent';
  const site = state.sites[id], link = combos(state).get(id);
  if (recipe.effect === 'upgrade') {
    const { cost, levels } = quote ?? upgradeQuote(state, id, count);
    if (!levels) return 'Vault limit';
    const full = investment(site.kind, site.level, levels, link.upgrade - recipe.percent).cost;
    return count ? 'Save ' + compactCash(full - cost) : priceChange(full, cost);
  }
  const actual = saleStats(state, id);
  if (recipe.effect === 'speed') return cyclePeriod(site) / 1000 + 's → ' + actual.period / 1000 + 's';
  const without = recipe === corporateSponsorship ? { sale: link.sale } : { sponsorTypes: link.sponsorTypes };
  return priceChange(saleAmount(baseBatch(site), without), actual.batch);
}

// One comparison feeds both the map and the expanded receipt. The rate is
// separate because a full till stops income without cancelling the perk.
const neutral = { speed: 1, sale: 0, sponsorTypes: 0, upgrade: 0 };
export function impactFacts(site, old = neutral, next, write, showPrice = true) {
  function compare(title, a, b, format, lower = false) {
    const tone = a === b ? '' : (lower ? b < a : b > a) ? 'gain' : 'loss';
    write(title, format(a), format(b), tone);
  }
  if (old.speed !== next.speed) {
    const period = cyclePeriod(site);
    compare('Time per sale', period / old.speed, period / next.speed, ms => ms / 1000 + 's', true);
  }
  if (old.sale !== next.sale || old.sponsorTypes !== next.sponsorTypes) {
    const batch = baseBatch(site);
    compare('Per sale', saleAmount(batch, old), saleAmount(batch, next), compactCash);
  }
  if (old.upgrade !== next.upgrade) {
    const price = pct => levelPrice(catalog[site.kind], site.level + 1, pct);
    compare('Discount', old.upgrade, next.upgrade, pct => pct + '%');
    if (showPrice) compare('Next upgrade', price(old.upgrade), price(next.upgrade), compactCash, true);
  }
}

export function placementLabels(state, preview, tags = new Map()) {
  const { combo: link, id } = preview;
  function add(key, text, tone = 'gain') {
    const facts = tags.get(key), fact = { text, tone };
    if (facts) facts.push(fact);
    else tags.set(key, [fact]);
  }
  for (const key of new Set([...link.gained, ...link.lost])) {
    const site = state.sites[key], next = link.after.get(key);
    if (!site) {
      if (next.speed > 1 && key !== 'press') add(key, '+' + Math.round(100 * (next.speed - 1)) + '% speed');
      if (next.sponsorTypes) add(key, amount(corporateSponsorship, next.sponsorTypes) + ' per sale');
      if (next.sale) add(key, '+' + next.sale + '% per sale');
      if (next.upgrade && next.upgrade !== link.construction) add(key, 'Upgrades −' + next.upgrade + '%');
      continue;
    }
    impactFacts(site, link.before.get(key), next, (title, from, to, tone) => {
      const change = from + ' → ' + to;
      if (title === 'Discount') add(key, 'Upgrade discount ' + change, tone);
      else if (title === 'Time per sale') add(key, change, tone);
      else add(key, from === to ? 'Same sale price' : 'Per sale ' + change, tone);
    }, false);
  }
  if (link.newBuild && link.construction && link.offer && link.baseOffer.price !== link.offer.price)
    add(id, 'Build ' + priceChange(link.baseOffer.price, link.offer.price));
  return tags;
}

// A stand can complete the row at either end. Use the same resolved groups
// as production, even when a full till masks the income change.
export function rowHint(preview) {
  if (preview.kind !== 'press' || !preview.combo || preview.inspect) return '';
  const change = preview.combo.changes.find((c) => c.recipe === lemonadeRow);
  if (change?.gained.includes(preview.id)) return `Lemonade Row · ${change.recipe.percent}% faster`;
  if (change?.lost.includes(preview.id)) return 'Lemonade Row lost';
  return '';
}

function perkStatus(group) {
  const { recipe, active, owned, outgoingOnly } = group;
  if (recipe === corporateSponsorship) return coverage(group);
  if (recipe === lemonadeRow && !active) return `${group.partners.length + 1} of 3 stands`;
  if (recipe.source) return 'New paid builds';
  if (outgoingOnly) return 'Helps nearby shops';
  if (!active) return 'Inactive';
  if (owned) return 'Active';
  return 'From a nearby shop';
}

export function perkSection(state, id, count, quote) {
  const cards = htmlList(buildingPerks(state, id), group => {
    const { recipe, until, index, sponsorTypes } = group;
    const fixed = !!recipe.factor;
    const tag = fixed ? 'div' : 'button';
    const action = fixed ? '' : `data-do="inspect" data-id="${id}" data-n="${index}"`;
    const status = until ? `<time data-rush-time>${clockText(until - state.time)}</time>`
      : fixed ? 'Permanent' : perkStatus(group);
    const detail = fixed ? '' : `<span class="sr">Inspect perk. ${describe(state, id, group)}. ${result(state, id, group, count, quote)}</span>`;
    return `<${tag} class="combo-card${fixed || group.active ? ' linked' : ''}${fixed ? ' multiplier' : ''}${until ? ' timed' : ''}" ${action}>
      ${badge(recipe)}<span><b>${recipe.name}</b><small>${status}</small></span>
      <span><b>${amount(recipe, sponsorTypes)}</b><small>${metrics[recipe.effect][1]}</small></span>
      ${fixed ? '' : icon('focus')}${detail}</${tag}>`;
  });
  return `<section class="perks" aria-label="Perks"><h3>Perks</h3>
    ${cards || '<small>No perks yet.</small>'}</section>`;
}

export function inspectionMarkup(state, preview) {
  const { id, group, combo } = preview;
  const choices = htmlList(combo.groups, (item, i) => !item.owned && !item.active ? ''
    : `<button data-do="inspect" data-id="${id}" data-n="${i}" aria-pressed="${item === group}" class="${item.active ? 'linked' : 'inactive'}">${badge(item.recipe)}${item.recipe.name}</button>`);
  const { recipe } = group;
  const effect = recipe.source ? '' : `<div class="inspect-effect"><b>${effectText(recipe, group.sponsorTypes)}</b><strong>${result(state, id, group)}</strong></div>`;
  return `<div class="inspect-title"><b>${escape(state.sites[id].name)}</b><span>${range}</span>
    <button class="tool" data-do="cancel" aria-label="Close inspection">${icon('x')}</button></div>
    <div class="inspect-choices">${choices}</div>
    <div role="status">${effect}
    ${describe(state, id, group, true)}</div>`;
}

export function perkNames(state, id, discovery = false) {
  return buildingPerks(state, id).map(({ recipe, owned, active, sponsorTypes, outgoingOnly }) => {
    const { name, factor, source } = recipe;
    if (factor) return name + ' ' + factor + '×';
    if (discovery && !owned) return name + ' (shared)';
    if (!active) return name + ' (inactive)';
    return source || discovery ? name : name + ' ' + amount(recipe, sponsorTypes) + (outgoingOnly ? ' nearby' : '');
  }).join(' · ');
}

export function holdingCombo(state, id) {
  const names = perkNames(state, id);
  return names ? `<strong class="holding-combo"> · ${names}</strong>` : '';
}

export function comboLoss(state, id) {
  const losses = new Map();
  function warn(recipe, message) {
    const prior = losses.get(recipe);
    losses.set(recipe, prior ? prior + ' ' + message : message);
  }
  for (const { recipe, owned, until } of buildingPerks(state, id)) {
    if (!owned) continue;
    if (recipe.factor) {
      warn(recipe, until ? 'The remaining ' + amount(recipe) + ' boost will end.'
        : 'The ' + amount(recipe) + ' legendary bonus will be lost forever.');
    } else if (recipe === industrialSupply) {
      warn(recipe, 'This shop will stop discounting nearby builds and upgrades.');
    } else if (recipe.source) {
      warn(recipe, 'New buildings nearby will lose their extra chance of becoming Legendary. Existing shops keep their multipliers.');
    } else if (recipe.odds) warn(recipe, 'You’ll lose this shop’s ' + effectText(recipe) + ' perk.');
  }
  const preview = comboPreview(state, id);
  for (const { recipe, lost } of preview.changes) {
    if (!lost.length) continue;
    if (recipe === corporateSponsorship) {
      const changes = lost.slice(0, 2).map(k => {
        const multiplier = links => amount(recipe, links.get(k).sponsorTypes);
        return `${escape(state.sites[k].name)} ${multiplier(preview.before)} → ${multiplier(preview.after)}`;
      });
      if (lost.length > 2) changes.push(shops(lost.length - 2) + ' also earn less');
      warn(recipe, changes.join(' · '));
      continue;
    }
    const effect =
      recipe.effect === 'upgrade' ? recipe.percent + '% upgrade discount' : effectText(recipe) + ' bonus';
    warn(recipe, `${names(state, lost)} will lose the ${effect}.`);
  }
  if (!losses.size) return '';
  const lines = htmlList(losses, ([recipe, message]) =>
    `<p class="combo-loss">${badge(recipe)}<span><b>${recipe.name}</b>${message}</span></p>`);
  return `${lines}<button class="keep-perk" data-do="move" data-id="${id}">${icon('move')}Move instead</button>`;
}

// Only the selected perk and its partners appear during inspection.
export function comboPins(container, state) {
  const pins = [];
  return {
    update({ id: selected, group }) {
      const { recipe, partners, active, sponsorTypes, outgoingOnly } = group;
      const effect = effectText(recipe, sponsorTypes) + (outgoingOnly ? ' nearby' : '');
      const glyph = badge(recipe);
      while (pins.length > partners.length + 1) pins.pop().remove();
      for (const [i, id] of [selected, ...partners].entries()) {
        const pin = pins[i] ?? document.createElement('button');
        pin.dataset.id = id;
        pin.className = !i ? 'inspected' : active ? 'active' : 'near';
        pin.setAttribute('aria-label', `Inspect ${state.sites[id].name} · ${recipe.name} ${effect}`);
        pin.innerHTML = i && !active ? '2/3' : glyph;
        if (!pins[i]) {
          pin.disabled = true;
          pins.push(pin);
          container.append(pin);
        }
      }
    },
    position(project, zoom) {
      const scale = Math.max(0.55, Math.min(1, innerHeight / (zoom * 44)));
      for (const pin of pins) {
        const [x, y] = project(pin.dataset.id);
        pinAt(pin, x, y, scale);
      }
    },
  };
}
