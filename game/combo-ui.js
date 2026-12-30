import { icon } from './art.js';
import { escape, compactCash, oddsText, rateText } from './format.js';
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
  tillFull,
  quote,
  placementQuote,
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
  luck: 'legendary odds',
  multiplier: 'sales & capacity',
  sponsorship: 'per sale',
};
const sponsorStep = 1 + corporateSponsorship.percent / 100;
function amount({ effect, percent, factor }, types = 0) {
  if (effect === 'sponsorship') return Number((sponsorStep ** types).toFixed(2)) + '×';
  return factor ? factor + '×' : (effect === 'upgrade' ? '−' : '+') + percent + '%';
}
const effectText = (recipe, types) => amount(recipe, types) + ' ' + metrics[recipe.effect];
export function badge(recipe, numbers = false, types) {
  const style = recipe.duration
    ? 'timed'
    : recipe === corporateSponsorship
      ? 'sale perk-sponsorship'
      : recipe.effect;
  return `<span aria-hidden="true" class="perk perk-${style}">${recipe.duration ? bolt : icon(glyphs[recipe.effect])}${numbers ? amount(recipe, types) : ''}</span>`;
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
  if (recipe.source) return 'Applies to new paid builds within ' + range;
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
  const owned = state.sites[id]?.perks ?? link.rolled ?? {};
  if (!link.newBuild && tags.has(id)) return tags;
  if (owned.legendary) add(id, 'Legendary ' + owned.legendary + '×');
  if (owned.rushHour) add(id, 'Rush Hour ' + owned.rushHour.factor + '×');
  if (owned.luckyLemon) add(id, '+' + perks.luckyLemon.percent + '% Legendary odds nearby');
  if (link.luck && link.offer)
    add(id, 'Legendary ' + oddsText(link.baseOffer.chance) + ' → ' + oddsText(link.offer.chance), 'gain');
  if (link.construction && link.offer && link.baseOffer.price !== link.offer.price)
    add(id, 'Build ' + compactCash(link.baseOffer.price) + ' → ' + compactCash(link.offer.price), 'gain');
  return tags;
}

// A stand can complete the row at either end. Use the same resolved groups
// as production, even when a full till masks the income change.
export function rowHint(preview) {
  if (preview.kind !== 'press' || !preview.combo || preview.inspect) return '';
  const link = preview.combo;
  const row = link.groups.find((g) => g.recipe === perks.lemonadeRow);
  if (row?.active) return `Lemonade Row · ${row.recipe.percent}% faster`;
  if (row?.owned || row?.partners.length)
    return `Lemonade Row · ${row.partners.length + 1} of 3 stands`;
  if (link.changes.some((c) => c.recipe === perks.lemonadeRow && c.lost.includes(preview.id)))
    return 'Lemonade Row lost';
  // Three ordinary stands can be in range without any of them owning the perk.
  if (row && (row.near.length >= 2 || row.near.some((id) =>
    link.after.get(id).groups.some((g) => g.recipe === perks.lemonadeRow && g.near.length >= 2))))
    return 'One stand needs Lemonade Row';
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
  if (recipe.source)
    return row('Example', 'Next ' + catalog[recipe.source].title) + rule('Applies to all paid builds in range.');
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

export function inspectionMarkup(state, preview, boost) {
  const { id, group, combo } = preview;
  const choices = combo.groups
    .map((item, i) =>
      !item.owned && !item.active
        ? ''
        : `<button data-do="inspect" data-id="${id}" data-n="${i}" aria-pressed="${item === group}" class="${item.active ? 'linked' : 'inactive'}">${badge(item.recipe)}${item.recipe.name}</button>`,
    )
    .join('');
  const { recipe } = group;
  let detail = result(state, id, group);
  if (recipe.source) {
    const base = quote(state, recipe.source, boost);
    const nearby = placementQuote(state, recipe.source, boost, { luck: recipe.percent });
    detail = oddsText(base.chance) + ' → ' + oddsText(nearby.chance);
  }
  return `<div class="inspect-title"><b>${escape(state.sites[id].name)}</b><span>${range}</span>
    <button class="tool" data-do="cancel" aria-label="Close inspection">${icon('x')}</button></div>
    <div class="inspect-choices">${choices}</div>
    <div role="status"><div class="inspect-effect"><b>${effectText(recipe, group.sponsorTypes)}</b><strong>${detail}</strong></div>
    ${inspectionFacts(state, id, group)}</div>`;
}

export function holdingCombo(state, id) {
  const groups = buildingPerks(state, id);
  return groups.length
    ? `<strong class="holding-combo"> · ${groups
        .map(
          ({ recipe, active, sponsorTypes, outgoingOnly }) =>
            recipe.name +
            (active ? ' ' + amount(recipe, sponsorTypes) + (outgoingOnly ? ' nearby' : '') : ' (inactive)'),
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
        `Only this stand gives new paid builds ${effectText(recipe)}. Existing shops keep their multipliers.`,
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

export function comboHint(kind, link, separateIncome = false) {
  const effects = [separateIncome ? '' : villageChange(link), ...impact(link)];
  if (link.rolled?.legendary) effects.push('Legendary ' + link.rolled.legendary + '×');
  if (link.construction) effects.push('−' + link.construction + '% build & upgrades');
  for (const group of link.groups) {
    const { recipe, active, outgoingOnly } = group;
    if (recipe === corporateSponsorship) {
      effects.push(`Sponsorship ${amount(recipe, group.sponsorTypes)} · ${coverage(group)}`);
      if (group.owned && group.missing.length === 1) effects.push('Missing ' + catalog[group.missing[0]].title);
    } else if (active && !(recipe === industrialSupply && link.construction)) {
      effects.push(
        recipe.source ? recipe.name : recipe.name + ' ' + amount(recipe) + (outgoingOnly ? ' nearby' : ''),
      );
    } else if (!active && group.owned && !link.lost.length) {
      effects.push(recipe.name + ' · ' + requirement(kind, group));
    }
  }
  for (const recipe of link.possible) effects.push('Possible ' + recipe.name);
  for (const { recipe } of link.providers) effects.push(recipe.name + ' nearby');
  return effects.filter(Boolean).join(' · ');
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

// Persistent pins can open an inspection. During placement the ghost
// owns the gesture and all map annotations are transparent to input.
export function comboPins(container, state, numbers = false) {
  const pins = new Map();
  let layout;
  return {
    update(preview) {
      const current = preview ? null : combos(state);
      if (current && current === layout) return;
      layout = current;
      const link = preview?.combo;
      const next = new Map();
      function mark(id, marker, groups = []) {
        next.set(id, { marker, groups });
      }
      function highlight(id, group, first = false) {
        const pin = next.get(id);
        const list = pin?.marker === 'active' ? pin.groups : [];
        if (!list.some((g) => g.recipe === group.recipe)) {
          if (first) list.unshift(group);
          else list.push(group);
        }
        mark(id, 'active', list);
      }
      if (layout) {
        for (const id of layout.keys()) {
          // Timed rewards already have a countdown pin.
          const benefits = buildingPerks(state, id).filter((g) => g.active && !g.until);
          if (benefits.length) mark(id, 'earning', benefits);
        }
      } else if (preview?.inspect) {
        const { group, id } = preview;
        mark(id, 'inspected', [group]);
        for (const partner of group.partners) mark(partner, group.active ? 'active' : 'near', [group]);
      } else if (link) {
        for (const g of link.groups) {
          for (const id of g.partners) {
            if (g.active) highlight(id, g);
            else if (!next.has(id)) mark(id, 'near', [g]);
          }
        }
        // A new type can lift a Tower's offer to shops beyond the ghost's
        // own range. Show those recipients as well as direct partners.
        for (const { recipe, gained } of link.changes) {
          for (const id of gained) {
            if (id !== preview.id)
              highlight(
                id,
                link.after.get(id).groups.find((g) => g.recipe === recipe),
              );
          }
        }
        for (const id of link.candidates) if (next.get(id)?.marker !== 'active') mark(id, 'possible');
        for (const { id, recipe } of link.providers) highlight(id, { recipe }, true);
        for (const id of link.lost) if (id !== preview.id) mark(id, 'losing');
      }
      for (const [id, pin] of pins) {
        if (next.has(id)) continue;
        pin.remove();
        pins.delete(id);
      }
      for (const [id, { marker, groups }] of next) {
        let pin = pins.get(id);
        if (!pin) {
          pin = document.createElement('button');
          pin.dataset.id = id;
          pins.set(id, pin);
          container.append(pin);
        }
        pin.dataset.do = groups.some(({ recipe }) => recipe.factor) ? 'open' : 'inspect';
        const numeric = numbers && !!layout;
        pin.disabled = !layout;
        pin.className = marker + (numeric ? ' numeric' : '');
        const label =
          marker === 'possible'
            ? 'Possible perk partner'
            : `Inspect ${state.sites[id].name} · ${groups
                .map(
                  ({ recipe, sponsorTypes, outgoingOnly }) =>
                    recipe.name + ' ' + effectText(recipe, sponsorTypes) + (outgoingOnly ? ' nearby' : ''),
                )
                .join(' · ')}`;
        pin.setAttribute('aria-label', label);
        const visible = numeric ? groups : groups.slice(0, 3);
        const markup =
          marker === 'possible'
            ? '?'
            : marker === 'near'
              ? '2/3'
              : marker === 'losing'
                ? 'At risk'
                : visible.map(({ recipe, sponsorTypes }) => badge(recipe, numeric, sponsorTypes)).join('');
        if (pin.innerHTML !== markup) pin.innerHTML = markup;
      }
    },
    position(project, zoom) {
      const scale = Math.min(1, innerHeight / (zoom * 44));
      for (const [id, pin] of pins) {
        pin.hidden = !!layout && tillFull(state.sites[id]);
        if (pin.hidden) continue;
        const [x, y] = project(id);
        pin.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-100%) scale(${Math.max(scale, 0.55)})`;
      }
    },
  };
}
