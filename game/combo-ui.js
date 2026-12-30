import { icon } from './art.js';
import { escape, compactCash, rateText } from './format.js';
import {
  catalog,
  buildingPerks,
  combos,
  comboPreview,
  investment,
  upgradeQuote,
  siteProduction,
  saleAmount,
  saleStats,
} from './economy.js';
import { COMBO_RANGE } from './combos.js';
import { perks } from './perks.js';
import { levelPrice } from './progression.js';
import { clockText, bolt } from './rush-ui.js';

const { corporateSponsorship, lunchRush, industrialSupply } = perks;
const range = COMBO_RANGE + ' tiles';
const glyphs = {
  speed: 'clock',
  sale: 'coin',
  upgrade: 'up',
  luck: 'sparkle',
  multiplier: 'sparkle',
  sponsorship: 'trend',
};
const metrics = {
  speed: 'speed',
  sale: 'per sale',
  upgrade: 'upgrade cost',
  multiplier: 'sales & capacity',
  sponsorship: 'per sale',
};
const sponsorStep = 1 + corporateSponsorship.percent / 100;
function amount({ effect, percent, factor }, types = 0) {
  if (effect === 'luck') return 'Higher';
  if (effect === 'sponsorship') return Number((sponsorStep ** types).toFixed(2)) + '×';
  return factor ? factor + '×' : (effect === 'upgrade' ? '−' : '+') + percent + '%';
}
const luckDescription = 'New buildings placed nearby are more likely to be Legendary.';
const effectText = (recipe, types) => recipe.source ? luckDescription : amount(recipe, types) + ' ' + metrics[recipe.effect];
export function badge(recipe) {
  const style = recipe.duration
    ? 'timed'
    : recipe === corporateSponsorship
      ? 'sale perk-sponsorship'
      : recipe.effect;
  return `<span aria-hidden="true" class="perk perk-${style}">${recipe.duration ? bolt : icon(glyphs[recipe.effect])}</span>`;
}
const names = (state, ids) => {
  const others = ids.slice(0, 2).map((key) => escape(state.sites[key].name));
  const extra = ids.length - others.length;
  return others.join(' &amp; ') + (extra ? ' + ' + extra + ' more' : '');
};
const shops = (n) => n + (n === 1 ? ' shop' : ' shops');

function requirement(kind, group) {
  const { recipe } = group;
  if (recipe === industrialSupply)
    return 'Other builds and upgrades within ' + range + ' cost ' + recipe.percent + '% less';
  if (recipe === corporateSponsorship) return 'Place different shop types within ' + range;
  if (recipe.kinds.length === 2) {
    const partner = recipe.kinds.find((k) => k !== kind);
    return `Needs a ${catalog[partner].title} within ${range}`;
  }
  return `${group.partners.length + 1}/3 stands · Place ${2 - group.partners.length} more within ${range}`;
}

function coverage(group) {
  return group.sponsorTypes + '/' + (group.sponsorTypes + group.missing.length) + ' types';
}
function caption(state, id, group) {
  const { recipe, owned, active, partners, providers, serves } = group;
  if (recipe.source) return luckDescription;
  if (recipe === corporateSponsorship) {
    if (!owned) return 'From ' + names(state, partners) + ' · ' + coverage(group);
    const missing = group.missing.map((k) => catalog[k].title);
    return coverage(group) + (missing.length ? ' · Missing ' + missing.join(', ') : ' · All types nearby');
  }
  if (recipe === industrialSupply) {
    if (!owned) return 'From ' + names(state, providers);
    const help = 'Nearby builds and upgrades cost ' + recipe.percent + '% less';
    return providers.length ? help + ' · Also from ' + names(state, providers) : help;
  }
  const help = serves?.length ? 'Boosts ' + shops(serves.length) : '';
  if (!active || group.outgoingOnly)
    return [help, requirement(state.sites[id].kind, group)].filter(Boolean).join(' · ');
  const pairs = serves ? group.near : partners;
  const sources = owned ? pairs : pairs.filter((key) => state.sites[key].perks[recipe.key]);
  return (owned ? 'With ' : 'From ') + names(state, sources) + (help ? ' · ' + help : '');
}

function result(state, id, group, count) {
  if (group.outgoingOnly) return 'Nearby only';
  if (!group.active) return 'Inactive';
  const site = state.sites[id];
  const base = siteProduction(site);
  const actual = saleStats(state, id);
  const link = combos(state).get(id);
  switch (group.recipe.effect) {
    case 'speed':
      return base.period / 1000 + 's → ' + actual.period / 1000 + 's';
    case 'sale':
    case 'sponsorship': {
      const without =
        group.recipe === corporateSponsorship ? { sale: link.sale } : { sponsorTypes: link.sponsorTypes };
      return compactCash(saleAmount(base.batch, without)) + ' → ' + compactCash(actual.batch);
    }
    case 'upgrade': {
      const { cost, levels } = upgradeQuote(state, id, count);
      if (!levels) return 'Vault limit';
      const full = investment(site.kind, site.level, levels, link.upgrade - group.recipe.percent).cost;
      return count ? 'Save ' + compactCash(full - cost) : compactCash(full) + ' → ' + compactCash(cost);
    }
    case 'luck':
      return 'Permanent';
  }
}

// One comparison feeds both the map and the expanded receipt. The rate is
// separate because a full till stops income without cancelling the perk.
export function impactFacts(site, old, next) {
  const facts = [];
  function compare(title, a, b, format, lower = false) {
    const from = format(a), to = format(b);
    const tone = a === b ? '' : (lower ? b < a : b > a) ? 'gain' : 'loss';
    facts.push({ title, from, to, tone });
  }
  if (old.speed !== next.speed) {
    const { period } = siteProduction(site);
    compare('Time per sale', period / old.speed, period / next.speed, ms => ms / 1000 + 's', true);
  }
  if (old.sale !== next.sale || old.sponsorTypes !== next.sponsorTypes) {
    const { batch } = siteProduction(site);
    compare('Per sale', saleAmount(batch, old), saleAmount(batch, next), compactCash);
  }
  if (old.upgrade !== next.upgrade) {
    const price = pct => levelPrice(catalog[site.kind], site.level + 1, pct);
    compare('Discount', old.upgrade, next.upgrade, pct => pct + '%');
    compare('Next upgrade', price(old.upgrade), price(next.upgrade), compactCash, true);
  }
  return facts;
}

export function placementLabels(state, preview) {
  const { combo: link, id } = preview;
  const tags = new Map();
  function add(key, text, tone = '') {
    if (!tags.has(key)) tags.set(key, []);
    tags.get(key).push({ text, tone });
  }
  for (const key of new Set([...link.gained, ...link.lost])) {
    const site = state.sites[key], next = link.after.get(key);
    if (!site) {
      if (next.speed > 1 && key !== 'press') add(key, '+' + Math.round(100 * (next.speed - 1)) + '% speed', 'gain');
      if (next.sponsorTypes) add(key, amount(corporateSponsorship, next.sponsorTypes) + ' per sale', 'gain');
      if (next.sale) add(key, '+' + next.sale + '% per sale', 'gain');
      if (next.upgrade && next.upgrade !== link.construction) add(key, 'Upgrades −' + next.upgrade + '%', 'gain');
      continue;
    }
    for (const { title, from, to, tone } of impactFacts(site, link.before.get(key), next)) {
      if (title === 'Next upgrade') continue;
      if (title === 'Discount') add(key, 'Upgrade discount ' + from + ' → ' + to, tone);
      else if (title === 'Time per sale') add(key, from + ' → ' + to, tone);
      else add(key, from === to ? 'Same sale price' : 'Per sale ' + from + ' → ' + to, tone);
    }
  }
  if (!link.newBuild) return tags;
  if (link.construction && link.offer && link.baseOffer.price !== link.offer.price)
    add(id, 'Build ' + compactCash(link.baseOffer.price) + ' → ' + compactCash(link.offer.price), 'gain');
  return tags;
}

// A stand can complete the row at either end. Use the same resolved groups
// as production, even when a full till masks the income change.
export function rowHint(preview) {
  if (preview.kind !== 'press' || !preview.combo || preview.inspect) return '';
  const change = preview.combo.changes.find((c) => c.recipe === perks.lemonadeRow);
  if (change?.gained.includes(preview.id)) return `Lemonade Row · ${change.recipe.percent}% faster`;
  if (change?.lost.includes(preview.id)) return 'Lemonade Row lost';
  return '';
}

function perkStatus(group) {
  const { recipe, active, owned, outgoingOnly } = group;
  if (recipe === corporateSponsorship) return coverage(group);
  if (recipe === perks.lemonadeRow && !active) return `${group.partners.length + 1} of 3 stands`;
  if (recipe.source) return 'New paid builds';
  if (outgoingOnly) return 'Helps nearby shops';
  if (!active) return 'Inactive';
  if (owned) return 'Active';
  return 'From a nearby shop';
}

export function perkSection(state, id, count) {
  const cards = buildingPerks(state, id).map((group) => {
    const { recipe, until, index, sponsorTypes } = group;
    const fixed = !!recipe.factor;
    const tag = fixed ? 'div' : 'button';
    const action = fixed ? '' : `data-do="inspect" data-id="${id}" data-n="${index}"`;
    const status = until ? `<time data-rush-time>${clockText(until - state.time)}</time>`
      : fixed ? 'Permanent' : perkStatus(group);
    const metric = recipe.effect === 'upgrade' ? 'Upgrade cost'
      : recipe.effect === 'luck' ? 'Legendary odds'
      : fixed ? 'Sales &amp; capacity' : recipe.effect === 'speed' ? 'Speed' : 'Per sale';
    const detail = fixed ? '' : `<span class="sr">Inspect perk. ${caption(state, id, group)}. ${result(state, id, group, count)}</span>`;
    return `<${tag} class="combo-card${fixed || group.active ? ' linked' : ''}${fixed ? ' multiplier' : ''}${until ? ' timed' : ''}" ${action}>
      ${badge(recipe)}<span><b>${recipe.name}</b><small>${status}</small></span>
      <span><b>${amount(recipe, sponsorTypes)}</b><small>${metric}</small></span>
      ${fixed ? '' : icon('focus')}${detail}</${tag}>`;
  });
  return `<section class="perks" aria-label="Perks"><h3>Perks</h3>
    ${cards.join('') || '<small>No perks yet.</small>'}</section>`;
}

function inspectionFacts(state, id, group) {
  const { recipe, owned, partners, providers, serves, active, outgoingOnly } = group;
  const kind = state.sites[id].kind;
  const row = (key, value) => `<div class="inspect-fact"><span>${key}</span><b>${value}</b></div>`;
  const rule = (text) => `<p>${text}</p>`;
  if (recipe.source) return rule(luckDescription);
  if (recipe === corporateSponsorship) {
    if (!owned)
      return row('From', names(state, partners)) + row('Shop types', coverage(group)) +
        rule('Only the strongest Tower bonus applies.');
    const missing = group.missing.map((key) => catalog[key].title);
    return row('Shop types', coverage(group)) +
      (missing.length ? row('Missing', missing.join(', ')) : '') +
      rule(`Each different shop type multiplies sales by ${sponsorStep}×. Shops use their strongest Tower bonus.`);
  }
  if (recipe === industrialSupply) {
    return (providers.length ? row('From', names(state, providers)) : '') +
      (owned ? row('Serving', shops(partners.length)) : '') +
      rule(`Nearby builds and upgrades cost ${recipe.percent}% less. Only one supplier counts.`);
  }
  let facts = '';
  if (!active || outgoingOnly) {
    if (recipe.kinds.length === 2) facts = row('Needs', catalog[recipe.kinds.find((key) => key !== kind)].title);
    else facts = row('Stands', (partners.length + 1) + '/3');
  } else {
    const sources = serves ? group.near : partners;
    facts = row(owned ? 'With' : 'From', names(state, owned ? sources : sources.filter((key) => state.sites[key].perks[recipe.key])));
  }
  if (recipe === lunchRush) {
    if (serves?.length) facts += row('Boosts', names(state, serves));
    return facts + rule('Pizza and Coffee speed each other up. A shop with this perk also speeds up nearby Factories and Towers.');
  }
  if (recipe === perks.lemonadeRow) {
    const status = active ? row('In this row', names(state, partners)) : row('Stands in range', (partners.length + 1) + ' of 3');
    return status + rule('One stand must be within 5 tiles of two others. Only one needs the perk. A straight line is optional.');
  }
  return facts + rule(recipe === perks.morningEdition
    ? 'Place a Newspaper Stall near a Tower. Both cost less to upgrade.'
    : 'Pair a Supermarket with a Factory. Both earn more per sale.');
}

export function inspectionMarkup(state, preview) {
  const { id, group, combo } = preview;
  const choices = combo.groups
    .map((item, i) =>
      !item.owned && !item.active
        ? ''
        : `<button data-do="inspect" data-id="${id}" data-n="${i}" aria-pressed="${item === group}" class="${item.active ? 'linked' : 'inactive'}">${badge(item.recipe)}${item.recipe.name}</button>`,
    )
    .join('');
  const { recipe } = group;
  const effect = recipe.source ? '' : `<div class="inspect-effect"><b>${effectText(recipe, group.sponsorTypes)}</b><strong>${result(state, id, group)}</strong></div>`;
  return `<div class="inspect-title"><b>${escape(state.sites[id].name)}</b><span>${range}</span>
    <button class="tool" data-do="cancel" aria-label="Close inspection">${icon('x')}</button></div>
    <div class="inspect-choices">${choices}</div>
    <div role="status">${effect}
    ${inspectionFacts(state, id, group)}</div>`;
}

export function holdingCombo(state, id) {
  const groups = buildingPerks(state, id);
  return groups.length
    ? `<strong class="holding-combo"> · ${groups
        .map(
          ({ recipe, active, sponsorTypes, outgoingOnly }) =>
            recipe.name +
            (recipe.source ? '' : active ? ' ' + amount(recipe, sponsorTypes) + (outgoingOnly ? ' nearby' : '') : ' (inactive)'),
        )
        .join(' · ')}</strong>`
    : '';
}

export function comboLoss(state, id) {
  const losses = new Map();
  function warn(recipe, message) {
    losses.set(recipe, [losses.get(recipe), message].filter(Boolean).join(' '));
  }
  for (const { recipe, owned, until } of buildingPerks(state, id)) {
    if (!owned) continue;
    if (recipe.factor) {
      warn(
        recipe,
        until
          ? 'The remaining ' + amount(recipe) + ' boost will end.'
          : 'The ' + amount(recipe) + ' legendary bonus will be lost forever.',
      );
    } else if (recipe === industrialSupply) {
      warn(recipe, 'This shop will stop discounting nearby builds and upgrades.');
    } else if (recipe.odds) {
      warn(recipe, 'You’ll lose this shop’s ' + effectText(recipe) + ' perk.');
    }
    if (recipe.source)
      warn(
        recipe,
        'New buildings nearby will lose their extra chance of becoming Legendary. Existing shops keep their multipliers.',
      );
  }
  const preview = comboPreview(state, id);
  for (const { recipe, lost } of preview.changes) {
    if (!lost.length) continue;
    if (recipe === corporateSponsorship) {
      const changes = lost
        .slice(0, 2)
        .map(
          (k) =>
            escape(state.sites[k].name) +
            ' ' +
            amount(recipe, combos(state).get(k).sponsorTypes) +
            ' → ' +
            amount(recipe, preview.after.get(k).sponsorTypes),
        );
      if (lost.length > 2) changes.push(shops(lost.length - 2) + ' also earn less');
      warn(recipe, changes.join(' · '));
      continue;
    }
    const effect =
      recipe.effect === 'upgrade' ? recipe.percent + '% upgrade discount' : effectText(recipe) + ' bonus';
    warn(recipe, `${names(state, lost)} will lose the ${effect}.`);
  }
  if (!losses.size) return '';
  const lines = Array.from(
    losses,
    ([recipe, message]) =>
      `<p class="combo-loss">${badge(recipe)}<span><b>${recipe.name}</b>${message}</span></p>`,
  );
  return `${lines.join('')}<button class="keep-perk" data-do="move" data-id="${id}">${icon('move')}Move instead</button>`;
}

function villageChange({ rateDelta, newBuild, free }) {
  if (rateDelta == null) return '';
  if (!rateDelta) return 'No income change';
  const absolute = rateDelta < 0 ? -rateDelta : rateDelta;
  const display = rateText(absolute);
  const rate = display.length > 25 ? compactCash(absolute) + '/s' : display;
  return 'Village ' + (rateDelta < 0 ? '−' : '+') + rate + (newBuild && !free ? ' before rolls' : '');
}

// Count affected shops once, even if moving one building changes several
// perks. The matching roof pins identify exactly which shops are affected.
function impact(link, includeSingle = false) {
  const effects = [];
  if (link.gained.length > 1 || (includeSingle && link.gained.length))
    effects.push('Stronger bonuses for ' + shops(link.gained.length));
  if (link.lost.length) effects.push('Weaker bonuses for ' + shops(link.lost.length));
  return effects;
}

export function comboNotice(link) {
  if (!link) return '';
  const notices = [];
  if (!link.newBuild && link.rateDelta) notices.push(villageChange(link));
  if (link.changes.length > 1) notices.push(...impact(link, true));
  else if (link.changes.length) {
    const { recipe, gained, lost } = link.changes[0];
    notices.push(recipe.name);
    if (gained.length)
      notices.push(
        (recipe === corporateSponsorship ? 'Stronger' : effectText(recipe)) + ' for ' + shops(gained.length),
      );
    if (lost.length) notices.push('Reduced for ' + shops(lost.length));
  }
  return notices.join(' · ');
}

// Only the selected perk and its partners appear during inspection.
export function comboPins(container, state) {
  const pins = new Map();
  return {
    update({ id: selected, group }) {
      const next = new Map([[selected, 'inspected']]);
      for (const id of group.partners) next.set(id, group.active ? 'active' : 'near');
      for (const [id, pin] of pins) {
        if (next.has(id)) continue;
        pin.remove();
        pins.delete(id);
      }
      for (const [id, marker] of next) {
        let pin = pins.get(id);
        if (!pin) {
          pin = document.createElement('button');
          pin.dataset.id = id;
          pin.disabled = true;
          pins.set(id, pin);
          container.append(pin);
        }
        pin.className = marker;
        const { recipe, sponsorTypes, outgoingOnly } = group;
        const effect = effectText(recipe, sponsorTypes) + (outgoingOnly ? ' nearby' : '');
        pin.setAttribute('aria-label', `Inspect ${state.sites[id].name} · ${recipe.name} ${effect}`);
        const markup = marker === 'near' ? '2/3' : badge(recipe);
        if (pin.innerHTML !== markup) pin.innerHTML = markup;
      }
    },
    position(project, zoom) {
      const scale = Math.min(1, innerHeight / (zoom * 44));
      for (const [id, pin] of pins) {
        const [x, y] = project(id);
        pin.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-100%) scale(${Math.max(scale, 0.55)})`;
      }
    },
  };
}
