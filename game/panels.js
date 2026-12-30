import {
  catalog, shops, businesses, upgradeQuote, production, saleStats, placementQuote,
  vaultInfo, upcoming,
} from './economy.js';
import { icon, employeeFor } from './art.js';
import { badge, perkSection, comboLoss, holdingCombo } from './combo-ui.js';
import { rushCard } from './rush-ui.js';

import { vaultTerms, levelLimit, nextMilestone } from './progression.js';
import { perks } from './perks.js';
import { cash, compactCash, escape } from './format.js';
export { amount, cash, rateText, oddsText } from './format.js';

const cost = (value) => `<span class="cost" aria-label="${cash(value)}">${compactCash(value)}</span>`;
const button = (action, id, css, inside, price = 0, label) =>
  `<button type="button" class="key ${css}" data-do="${action}" data-id="${id}" ${label ? `aria-label="${label}"` : ''} ${price ? `data-price="${price}"` : ''}>${inside}</button>`;
const tool = (action, id, glyph, label) =>
  `<button type="button" class="tool" data-do="${action}" data-id="${id}" aria-label="${label}">${icon(glyph)}${action === 'map' ? icon('home') : ''}</button>`;

export function interfaceMarkup() {
  const controls = [
    ['map', 'map', 'Map overview (1)'],
    ['pan', 'hand', 'Pan tool'],
    ['out', 'minus', 'Zoom out'],
    ['in', 'plus', 'Zoom in'],
  ];
  return `
  <div id="bubbles" aria-hidden="true"></div>
  <button id="first-stand" data-do="build" data-id="press" hidden>
    <span>${icon('press')}<span>Lemonade Stand<b>Build free</b></span></span>
  </button>
  <button class="identity corner" data-do="town" aria-label="Center on village">
    ${icon('lemon')}
    <span class="nameplate"><span class="headline">Lemon Bay</span>
      <span class="income">${icon('trend')}<span id="rate"></span></span>
    </span>
  </button>
  <button class="wallet corner" data-do="open" data-id="vault" aria-label="Open vault">
    ${icon('vault')}
    <span class="balance"><span class="limit">Vault 1</span><b class="money"></b><span class="unit" hidden></span></span>
  </button>
  <button id="crew" class="launch corner" data-do="open" data-id="crew" aria-description="Hire or visit employees" hidden>
    <span class="medal">${icon('crew-drill')}${icon('crew-mine')}</span><span class="label">Crew</span>
  </button>
  <nav aria-label="Village controls" class="toolbelt">
    ${controls.map(([cmd, g, label]) => tool(cmd, '', g, label)).join('')}
  </nav>
  <button class="launch corner" id="shop" data-do="open" data-id="shop">
    <span class="medal">${icon('press')}</span><span class="label">Shop</span>
  </button>
  <span id="row-hint" role="status" hidden></span>
  <div id="income-changes" hidden></div>
  <div id="combo-pins"></div>
  <section id="combo-inspection" aria-label="Perk details" hidden></section>
  <div id="placement" hidden>
    <div class="instructions" role="status"><span class="combo-hint" hidden></span>
      <span class="plot-tip"></span><button data-do="range" aria-pressed="false" hidden>Show range</button></div>
    <div class="drop-actions">${button('cancel', '', 'ivory', icon('x'))}
      <div><b></b><span class="hint"></span></div> ${button('confirm', '', 'green', '')}
    </div>
  </div>`;
}

// Show the amount of one sale next to its interval everywhere the player
// compares businesses. Keep the unit attached to the number on small screens.
function earnings({ batch, period }) {
  const seconds = Math.round(period) / 1000;
  return `<span class="earnings">${icon('coin')}<b aria-label="${cash(batch)}">${compactCash(batch)}</b><span><span aria-hidden="true">/ </span><span class="sr"> every </span>${seconds}s</span></span>`;
}

function forecast(state, kind, rules) {
  const rolls = upcoming(state, kind, rules);
  const slots = rolls.map(({ owned, lucky }, i) => {
    const keys = Object.keys(owned);
    const bonus = owned.legendary;
    const text = keys.map((k) => perks[k].name + (k === 'legendary' ? ' ' + bonus + '×' : '')).join(' + ') || 'Ordinary';
    const detail = text + (lucky ? ' · Legendary ' + lucky + '× near Lucky Lemon' : '');
    const icons = keys.map((key) => badge(perks[key])).join('');
    return `<span class="roll ${keys.length ? 'reward' : 'plain'}" role="img" aria-label="${i + 1}. ${detail}">${icons}</span>`;
  });
  return `<div class="rolls"><b>Next 3</b>${slots.join('')}</div>`;
}

function store(state, rules) {
  // Pick once on open so passive income never moves a button during a tap.
  // Let someone with just enough for a discounted plot enter placement.
  // The preview and final purchase both reprice against the chosen plot.
  const supplier = Object.values(state.sites).some((site) => site.perks?.industrialSupply);
  const offerArea = supplier ? { construction: perks.industrialSupply.percent } : null;
  const offers = shops.map((kind) => {
    const { count, price } = placementQuote(state, kind);
    const minimum = supplier ? placementQuote(state, kind, 1, offerArea).price : price;
    return { kind, price, count, minimum };
  });
  const featured = offers.reduce((best, offer) => {
    if (best.minimum > state.coins) return offer.minimum < best.minimum ? offer : best;
    return offer.minimum <= state.coins && offer.price > best.price ? offer : best;
  });
  const ordered = [featured, ...offers.filter((offer) => offer !== featured)];
  const cards = ordered.map(({ kind, price, count, minimum }) => {
    const spec = catalog[kind];
    const stats = production(kind);
    const title = spec.title;
    const priceLabel = price ? 'Build ' + cost(price) : 'Build free';
    return `<article class="product ${spec.color}${kind === featured.kind ? ' featured' : ''}">
      <div class="artboard">${icon(kind)}</div>
      <div class="product-name">
        <h3>${title}</h3>
        <small>${spec.size}×${spec.size} tiles${count ? '<span>' + count + ' built</span>' : ''}</small>
      </div>
      <div class="shop-stats">
        ${earnings(stats)}
        <span class="capacity">Capacity <b>${cash(stats.capacity)}</b></span>
      </div>
      ${button('build', kind, 'green', priceLabel, minimum, 'Build ' + title + (price ? ' for ' + cash(price) : ' for free'))}
      ${forecast(state, kind, rules)}
    </article>`;
  });
  return `<div class="storefront">${cards.join('')}</div>`;
}

function employee(state, id, small = false) {
  const site = state.sites[id],
    spec = catalog[site.kind];
  const worker = site.manager && employeeFor(id);
  const status = site.auto ? 'Auto-collecting' : 'Paused';
  const building = escape(site.name);
  const action = worker
    ? button('toggle', id, site.auto ? 'ivory' : 'green', site.auto ? 'Pause' : 'Resume')
    : button('hire', id, small ? 'ivory' : 'green', 'Hire ' + cost(spec.hire), spec.hire);
  const title = worker ? worker.name : small ? 'Auto-collect' : building;
  const caption = small ? (worker ? status : 'Even while away') : worker ? building : 'Level ' + site.level;
  const image = worker
    ? `<canvas class="sprite person" data-employee="${id}" aria-hidden="true" width="152" height="152"></canvas>`
    : icon(small ? 'hire' : site.kind);
  const visit =
    worker && !small
      ? `<span class="status ${site.auto ? 'working' : ''}">${status}</span>
       ${tool('visit-employee', id, 'focus', 'Visit ' + worker.name + ' at ' + building)}`
      : '';
  return `<div class="employee ${spec.color} ${worker ? 'hired' : 'vacancy'}">
    <div class="portrait">${image}</div>
    <div class="employee-name"><b>${title}</b><small${small && site.auto ? ' class="working"' : ''}>${caption}</small></div>
    ${visit}${action}
  </div>`;
}

function roster(state) {
  const sites = businesses(state);
  if (!sites.length) return '<p class="empty">Build a stand to start hiring.</p>';
  function section(title, ids) {
    if (!ids.length) return '';
    return `<section><h3>${title} <span>${ids.length}</span></h3>
      ${ids.map((id) => employee(state, id)).join('')}</section>`;
  }
  const hired = sites.filter((id) => state.sites[id].manager);
  return `<div class="roster">
    ${section('Employees', hired)}
    ${section(
      'Open positions',
      sites.filter((id) => !state.sites[id].manager),
    )}
  </div>`;
}

function siteTools(id) {
  return `<div class="site-actions">
    ${tool('locate', id, 'focus', 'Find on map')}
    ${tool('move', id, 'move', 'Move building')}
    ${id === 'vault' ? '' : tool('remove', id, 'demolish', 'Demolish building')}
  </div>`;
}

function hall(state) {
  const sites = businesses(state);
  const level = state.sites.vault.level;
  const { fee, capacity, maxLevel, limit } = vaultInfo(state);
  const next = vaultTerms(level + 1);
  const unlock = (terms) => terms.maxLevel ? 'Shop level ' + terms.maxLevel : cash(terms.limit) + ' per upgrade';
  const caps = shops.map((kind) => {
    const spec = catalog[kind];
    return `<li><span>${spec.title}</span><b>${levelLimit(spec, level)} → ${levelLimit(spec, level + 1)}</b></li>`;
  }).join('');
  return `<div class="vault-overview royal">
    <div class="artboard">${icon('vault')}</div>
    <div class="vault-balance">
      <div><span>Vault level ${level}</span><strong id="stored"></strong>
        <small>of ${cash(capacity)}</small></div>
      ${siteTools('vault')}
    </div>
    <div class="totals">
      <div>Ready to collect<b id="pending"></b></div>
      <div>Crew deposits<b id="automated"></b></div>
    </div>
  </div>
  <section class="vault-upgrade">
    <div class="vault-room"><div class="progress" aria-hidden="true"><i id="vault-fill"></i></div><span id="full-in"></span></div>
    <div class="vault-next"><div><h3>Vault level ${level + 1}</h3><small>Holds ${cash(next.capacity)}</small></div>
      ${button('upgrade-vault', 'vault', 'green', 'Upgrade ' + cost(fee), fee, 'Upgrade Vault for ' + cash(fee))}
    </div>
    <details><summary>${unlock({ maxLevel, limit })} → ${unlock(next)}</summary>
      <small>Shop limits before discounts. Each level is purchased separately.</small>
      <ul>${caps}</ul>
    </details>
  </section>
  <div class="holdings">
    ${
      sites
        .map((id) => {
          const site = state.sites[id];
          return `<button class="holding" data-do="open" data-id="${id}">${icon(site.kind)}
        <span>${escape(site.name)}<small>Level ${site.level}${holdingCombo(state, id)}</small></span>
        <b data-ready="${id}"></b>${icon('arrow')}</button>`;
        })
        .join('') || button('open', 'shop', 'green', 'Visit shop')
    }
  </div>`;
}

function upgrade(state, id, count) {
  const { level, auto, kind } = state.sites[id];
  const { cost: price, levels, limit } = upgradeQuote(state, id, count);
  if (!levels) return `<footer class="max-level">
    <span>Level ${level} reached<small>Upgrade the Vault for more levels</small></span>
    ${button('open', 'vault', 'green', 'View Vault')}</footer>`;
  const next = level + levels,
    stats = saleStats(state, id, next);
  const remaining = limit - level;
  const milestone = nextMilestone(catalog[kind], level);
  const milestoneText = 'Level ' + milestone + ' pays ' + compactCash(saleStats(state, id, milestone).batch) + ' per sale';
  const options = [1, 5].map((n) => {
    const gain = Math.min(n, remaining);
    return `<button type="button" data-do="count" data-n="${n}" aria-label="${gain} ${gain === 1 ? 'level' : 'levels'}" aria-pressed="${n === count}">+${gain}</button>`;
  });
  return `<footer>
    <div class="next-level">
      <b>Level ${next}</b><small class="milestone">${milestoneText}</small>
      <div>${earnings(stats)}${auto ? '' : `<span class="capacity">${compactCash(stats.capacity)} max</span>`}</div>
    </div>
    ${remaining > 1 ? `<div class="quantities" role="group" aria-label="Upgrade by">${options.join('')}</div>` : ''}
    ${button('invest', id, 'green', 'Upgrade ' + cost(price), price)}
  </footer>`;
}

function management(state, id, count) {
  const site = state.sites[id],
    { kind, level, auto } = site;
  const stats = saleStats(state, id);
  const ready = auto
    ? ''
    : `<div class="collection">
    <div><small>Ready</small><div class="available"><b id="held"></b><span> / ${compactCash(stats.capacity)}</span></div></div>
    ${button('collect', id, 'golden', 'Collect')}
  </div>`;
  return `<div class="management ${catalog[kind].color}${auto ? ' automatic' : ''}">
    <div class="artboard"><span class="tag">Level ${level}</span>${icon(kind)}</div>
    <div class="ledger">
      <div class="sale">${earnings(stats)}</div>
      <div class="cycle"><div class="progress" aria-hidden="true"><i></i></div><span class="time-left"></span></div>
      ${ready}
    </div>
    ${employee(state, id, true)}
  </div>${rushCard(state, id)}${perkSection(state, id, count)}${upgrade(state, id, count)}`;
}

function demolition(state, id) {
  const site = state.sites[id];
  const loss = [`the level ${site.level} building`];
  if (site.manager) loss.push('its employee');
  if (!site.auto) loss.push('any uncollected cash');
  const last = loss.pop();
  return `<div class="demolition">${icon(site.kind)}
    <h3>Demolish ${escape(site.name)}?</h3>
    <p>You’ll lose ${loss.length ? loss.join(', ') + ' and ' : ''}${last}. No refund.</p>
    ${comboLoss(state, id)}
    <div>${button('keep', id, 'ivory', 'Cancel')}
    ${button('demolish', id, 'danger', icon('demolish') + ' Demolish')}</div></div>`;
}

function menuTabs(page) {
  return `<nav class="tabs" aria-label="Village menus">${['shop', 'crew', 'vault']
    .map(
      (id, i) =>
        `<button ${page === id ? 'id="panel-title"' : ''} data-id="${id}" data-do="tab" aria-pressed="${page === id}">${['Shop', 'Crew', 'Vault'][i]}</button>`,
    )
    .join('')}</nav>`;
}

export function panelMarkup(state, page, back, count = 1, removing = false, rules = {}) {
  const site = state.sites[page];
  const business = site && page !== 'vault';
  const header = business
    ? `${back && !removing ? tool('back', '', 'back', 'Back') : ''}<h2 id="panel-title">${removing ? 'Confirm demolition' : escape(site.name)}</h2>`
    : menuTabs(page);
  const balance = `<span class="budget" role="group" aria-label="Vault balance">${icon('vault')}<span class="money"></span></span>`;
  const body = removing
    ? demolition(state, page)
    : page === 'shop'
      ? store(state, rules)
      : page === 'crew'
        ? roster(state)
        : page === 'vault'
          ? hall(state)
          : management(state, page, count);
  return `<div class="board ${removing ? 'warning' : business ? 'managing' : 'menu ' + page + '-menu'}">
    <header>
      ${header}${!site ? balance : ''}
      <button data-do="close" type="button" class="tool exit" aria-label="Close">${icon('x')}</button>
    </header>
    ${business && !removing ? `<div class="tray">${siteTools(page)}${balance}</div>` : ''}
    <div class="pages">${body}</div>
  </div>`;
}
