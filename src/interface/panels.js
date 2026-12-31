import {
  catalog, shops, businesses, upgradeQuote, production, saleStats, placementQuote,
  vaultInfo, upcoming,
} from '../mechanics/economy.js';
import { icon, employeeFor } from './art.js';
import { badge, perkSection, comboLoss, holdingCombo } from './combo-ui.js';
import { rushCard } from './rush-ui.js';
import { vaultTerms, levelLimit, nextMilestone } from '../mechanics/progression.js';
import { perks } from '../mechanics/perks.js';
import { cash, compactCash, escape, htmlList } from './format.js';

const cost = (value) => `<span class="cost" aria-label="${cash(value)}">${compactCash(value)}</span>`;
const div = (css, body) => `<div class="${css}">${body}</div>`;
// The hidden price goes directly back through BigInt, even for thousands of digits.
const priceCode = n => n >= 2 ** 512 ? '0x' + n.toString(16) : n;
const button = (action, id, css, inside, price = 0, label) =>
  `<button type="button" class="key ${css}" data-do="${action}" data-id="${id}" ${label ? `aria-label="${label}"` : ''} ${price ? `data-price="${priceCode(price)}"` : ''}>${inside}</button>`;
const tool = (action, glyph, label, id = '') =>
  `<button type="button" class="tool" data-do="${action}" data-id="${id}" aria-label="${label}">${icon(glyph)}${action === 'map' ? icon('home') : ''}</button>`;

export function interfaceMarkup() {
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
    ${tool('map', 'map', 'Map overview (1)')}
    ${tool('open', 'gear', 'Settings', 'settings')}
    ${tool('out', 'minus', 'Zoom out')}${tool('in', 'plus', 'Zoom in')}
  </nav>
  <button class="launch corner" id="shop" data-do="open" data-id="shop">
    <span class="medal">${icon('press')}</span><span class="label">Shop</span>
  </button>
  <span id="row-hint" role="status" hidden></span>
  <div id="income-changes" hidden></div>
  <div id="combo-pins" aria-hidden="true"></div>
  <section id="combo-inspection" aria-label="Perk details" hidden></section>
  <div id="placement" hidden>
    <div class="instructions" role="status" hidden><span class="plot-tip"></span></div>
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
  const slots = htmlList(upcoming(state, kind, rules), ({ owned }, i) => {
    const rewards = Object.keys(owned).map(key => perks[key]);
    const detail = rewards.map(perk => perk.name).join(' + ') || 'No previewed perks';
    return `<span class="roll" role="img" aria-label="${i + 1}. ${detail}">${htmlList(rewards, badge)}</span>`;
  });
  return div('rolls', '<b>Next 3</b>' + slots);
}

function shelf(id, cards, title, count) {
  const arrows = `<div class="pager" hidden>
    <button data-do="slide" data-id="${id}" data-n="-1" aria-label="Previous ${title}" aria-controls="${id}">‹</button>
    ${count ? '' : '<span class="dots" aria-hidden="true"><i></i><i></i></span>'}
    <button data-do="slide" data-id="${id}" data-n="1" aria-label="Next ${title}" aria-controls="${id}">›</button>
  </div>`;
  const rail = `<div id="${id}" class="rail ${id}">${cards}</div>`;
  return count
    ? `<section><div class="shelf-heading"><h3>${title} <span>${count}</span></h3>${arrows}</div>${rail}</section>`
    : rail + arrows;
}

function store(state, rules) {
  // Feature once on open. A possible discount allows entry to placement,
  // where the actual plot sets the price.
  const discount = Object.values(state.sites).some(s => s.perks?.industrialSupply)
    && { construction: perks.industrialSupply.percent };
  let best, highest;
  const offers = shops.map((kind, i) => {
    const { count, price } = placementQuote(state, kind);
    const minimum = discount ? placementQuote(state, kind, 1, discount).price : price;
    // Highest affordable price wins, otherwise the cheapest future build.
    const score = minimum <= state.coins ? price : -minimum;
    if (!i || score > highest) {
      best = i;
      highest = score;
    }
    return { kind, price, count, minimum };
  });
  if (best) offers.unshift(offers.splice(best, 1)[0]);
  const cards = htmlList(offers, ({ kind, price, count, minimum }, i) => {
    const { title, size, color } = catalog[kind];
    const stats = production(kind);
    const priceLabel = price ? 'Build ' + cost(price) : 'Build free';
    return `<article class="product ${color}${i ? '' : ' featured'}">
      ${div('artboard', icon(kind))}
      <div class="product-name">
        <h3>${title}</h3>
        <small>${size}×${size} tiles${count ? '<span>' + count + ' built</span>' : ''}</small>
      </div>
      <div class="shop-stats">
        ${earnings(stats)}
        <span class="capacity">Capacity <b>${cash(stats.capacity)}</b></span>
      </div>
      ${button('build', kind, 'green', priceLabel, minimum, 'Build ' + title + ' for ' + (price ? cash(price) : 'free'))}
      ${forecast(state, kind, rules)}
    </article>`;
  });
  return shelf('storefront', cards, 'buildings');
}

export function employee(state, id, small = false, detailsOnly = false) {
  const { kind, auto, manager, name, level } = state.sites[id];
  const { hire, color } = catalog[kind];
  const status = auto ? 'Auto-collecting' : 'Paused';
  const building = escape(name);
  const action = manager
    ? button('toggle', id, auto ? 'ivory' : 'green', auto ? 'Pause' : 'Resume')
    : button('hire', id, small ? 'ivory' : 'green', 'Hire ' + cost(hire), hire);
  const title = manager ? employeeFor(id).name : small ? 'Auto-collect' : building;
  const caption = small ? (manager ? status : 'Even while away') : manager ? building : 'Level ' + level;
  const visit =
    manager && !small
      ? `<span class="status${auto ? ' working' : ''}">${status}</span>` +
        tool('visit-employee', 'focus', 'Visit ' + title + ' at ' + building, id)
      : '';
  const details = div('employee-name', `<b>${title}</b><small${small && auto ? ' class="working"' : ''}>${caption}</small>`) +
    visit + action;
  if (detailsOnly) return details;
  const image = manager
    ? `<div class="portrait" data-employee="${id}" aria-hidden="true"></div>`
    : div('portrait', icon(small ? 'hire' : kind));
  return div('employee ' + color + (manager ? '' : ' vacancy'), image + details);
}

function roster(state) {
  const sites = businesses(state);
  if (!sites.length) return '<p class="empty">Build a stand to start hiring.</p>';
  const hired = [], vacancies = [];
  for (const id of sites) (state.sites[id].manager ? hired : vacancies).push(id);
  const section = (id, title, ids) => ids.length
    ? shelf(id, htmlList(ids, key => employee(state, key)), title, ids.length) : '';
  return div('roster', section('employees', 'Employees', hired) +
    section('vacancies', 'Open positions', vacancies));
}

function siteTools(id) {
  return `<div class="site-actions">
    ${tool('locate', 'focus', 'Find on map', id)}
    ${tool('move', 'move', 'Move building', id)}
    ${id === 'vault' ? '' : tool('remove', 'demolish', 'Demolish building', id)}
  </div>`;
}

function hall(state) {
  const level = state.sites.vault.level;
  const current = vaultInfo(state), { fee, capacity } = current;
  const next = vaultTerms(level + 1);
  const unlock = ({ maxLevel, limit }) => maxLevel ? 'Shop level ' + maxLevel : cash(limit) + ' per upgrade';
  const caps = htmlList(shops, kind => {
    const spec = catalog[kind];
    return `<li><span>${spec.title}</span><b>${levelLimit(spec, level)} → ${levelLimit(spec, level + 1)}</b></li>`;
  });
  // Rank once on open so incoming sales never move a card under a finger.
  const sites = businesses(state);
  sites.sort((a, b) => {
    const left = state.sites[a].till, right = state.sites[b].till;
    return left === right ? 0 : left > right ? -1 : 1;
  });
  const holdings = htmlList(sites, id => {
    const { kind, name, level } = state.sites[id];
    return `<button class="holding ${catalog[kind].color}" data-do="open" data-id="${id}">${div('artboard', icon(kind))}` +
      `<span>${escape(name)}<small>Level ${level}${holdingCombo(state, id)}</small></span>` +
      `<b data-ready="${id}"></b></button>`;
  });
  return `<div class="vault-summary">
  <div class="vault-overview royal">
    ${div('artboard', icon('vault'))}
    <div class="vault-balance">
      <div><span>Vault level ${level}</span><strong id="stored"></strong>
        <small>of ${cash(capacity)}</small></div>
      ${siteTools('vault')}
    </div>
    <div class="totals">
      <div>Ready to collect<b id="pending"></b></div>
      <div>Crew deposits<b id="automated"></b></div>
    </div>
    <div class="vault-room"><div class="progress" aria-hidden="true"><i id="vault-fill"></i></div><span id="full-in"></span></div>
  </div>
  <section class="vault-upgrade">
    <div class="vault-next"><div><h3>Vault level ${level + 1}</h3><small>Holds ${cash(next.capacity)}</small></div>
      ${button('upgrade-vault', 'vault', 'green', 'Upgrade ' + cost(fee), fee, 'Upgrade Vault for ' + cash(fee))}
    </div>
    <details><summary>${unlock(current)} → ${unlock(next)}</summary>
      <small>Shop limits before discounts. Each level is purchased separately.</small>
      <ul>${caps}</ul>
    </details>
  </section></div>
  ${holdings ? shelf('holdings', holdings, 'Your businesses', sites.length)
    : div('empty', button('open', 'shop', 'green', 'Visit shop'))}`;
}

function upgrade(state, id, count, { cost: price, levels, limit }) {
  const { level, auto, kind } = state.sites[id];
  if (!levels) return `<footer class="max-level">
    <span>Level ${level} reached<small>Upgrade the Vault for more levels</small></span>
    ${button('open', 'vault', 'green', 'View Vault')}</footer>`;
  const next = level + levels,
    stats = saleStats(state, id, next);
  const remaining = limit - level;
  const milestone = nextMilestone(catalog[kind], level);
  const pay = compactCash(saleStats(state, id, milestone).batch);
  function option(n) {
    const gain = Math.min(n, remaining);
    return `<button type="button" data-do="count" data-n="${n}" aria-label="${gain} ${gain === 1 ? 'level' : 'levels'}" aria-pressed="${n === count}">+${gain}</button>`;
  }
  return `<footer>
    <div class="next-level">
      <b>Level ${next}</b><small class="milestone">Level ${milestone} pays ${pay} per sale</small>
      <div>${earnings(stats)}${auto ? '' : `<span class="capacity">${compactCash(stats.capacity)} max</span>`}</div>
    </div>
    ${remaining > 1 ? `<div class="quantities" role="group" aria-label="Upgrade by">${option(1)}${option(5)}</div>` : ''}
    ${button('invest', id, 'green', 'Upgrade ' + cost(price), price)}
  </footer>`;
}

function management(state, id, count) {
  const { kind, level, auto } = state.sites[id];
  const quote = upgradeQuote(state, id, count);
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
      ${div('sale', earnings(stats))}
      <div class="cycle"><div class="progress" aria-hidden="true"><i></i></div><span class="time-left"></span></div>
      ${ready}
    </div>
    ${employee(state, id, true)}
  </div>${rushCard(state, id)}${perkSection(state, id, count, quote)}${upgrade(state, id, count, quote)}`;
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

function settings() {
  return `<div class="preferences">
    <label>${icon('music')}Enable music</label>
    <a href="./wiki/" target="_blank" rel="noopener">${icon('book')}Open wiki<span aria-hidden="true">↗</span><span class="sr"> (opens in a new tab)</span></a>
    <a href="https://github.com/Govind-S-B/lemon-bay" target="_blank" rel="noopener">${icon('code')}Open GitHub<span aria-hidden="true">↗</span><span class="sr"> (opens in a new tab)</span></a>
  </div>
  <footer class="credit"><div>Made with <span aria-hidden="true">&lt;3</span><span class="sr">love</span></div>
    <div>by Vio and Astra</div></footer>`;
}

const menus = { shop: store, crew: roster, vault: hall, settings };
function menuTabs(page) {
  const tabs = htmlList(Object.keys(menus), id => {
    const selected = page === id;
    return `<button ${selected ? 'id="panel-title"' : ''} data-id="${id}" data-do="tab" aria-pressed="${selected}">${id[0].toUpperCase() + id.slice(1)}</button>`;
  });
  return `<nav class="tabs" aria-label="Village menus">${tabs}</nav>`;
}

export function panelMarkup(state, page, back, count = 1, removing = false, rules = {}) {
  const site = state.sites[page];
  const business = site && page !== 'vault';
  const header = business
    ? `${back && !removing ? tool('back', 'back', 'Back') : ''}<h2 id="panel-title">${removing ? 'Confirm demolition' : escape(site.name)}</h2>`
    : menuTabs(page);
  const balance = `<span class="budget" role="group" aria-label="Vault balance">${icon('vault')}<span class="money"></span></span>`;
  const body = removing ? demolition(state, page)
    : business ? management(state, page, count) : menus[page](state, rules);
  return `<div class="board ${removing ? 'warning' : business ? 'managing' : 'menu ' + page + '-menu'}">
    <header>
      ${header}${!business ? balance : ''}
      <button data-do="close" type="button" class="tool exit" aria-label="Close">${icon('x')}</button>
    </header>
    ${business && !removing ? div('tray', siteTools(page) + balance) : ''}
    ${div('pages', body)}
  </div>`;
}
