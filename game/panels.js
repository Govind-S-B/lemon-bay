import { catalog, ids, shops, investment, output, capacity, totals } from './economy.js';
import { icon } from './art.js';

const digits = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
export const amount = (value) => (Math.abs(value) >= 1e6 ? compact.format(value) : digits.format(value));
const quote = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const coin = icon('coin');
const cost = (value) => `<span class="cost">${amount(value)} ${coin}</span>`;
const picture = (id) => icon(id);
const button = (action, id, css, inside, price = 0) =>
  `<button type="button" class="key ${css}" data-do="${action}" data-id="${id}" ${price ? `data-price="${price}"` : ''}>${inside}</button>`;
const tool = (action, id, glyph, label) =>
  `<button type="button" class="tool" data-do="${action}" data-id="${id}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;

export function interfaceMarkup() {
  const controls = [
    ['map', 'map', 'Map overview (1)'],
    ['pan', 'hand', 'Pan tool'],
    ['out', 'minus', 'Zoom out'],
    ['in', 'plus', 'Zoom in'],
  ];
  const pins = ids.map((id) => {
    const full = id === 'vault';
    return `<button class="bubble ${full ? 'full' : ''}" data-do="open" data-id="${id}" hidden>
      <span class="balloon">${full ? coin : icon('goods-' + id)}
        <span class="pin-tag">${full ? icon('up') : coin}</span></span>
      </button>`;
  });
  return `
  <div id="bubbles">${pins.join('')}</div>
  <button class="identity corner" data-do="town" aria-label="Center on village" title="Center on village (H)">
    ${icon('lemon')}
    <span class="nameplate"><span class="headline">Lemon Bay</span>
      <span class="income">${icon('trend')}<span id="rate"></span> ${coin}</span>
    </span>
  </button>
  <button class="wallet corner" data-do="open" data-id="vault" aria-label="Open treasury">
    ${coin}
    <span class="balance"><span class="total"><b class="money"></b><span class="limit"></span></span>
    <span class="meter"><i></i></span></span>
  </button>
  <button id="crew" class="launch corner" data-do="open" data-id="crew" title="Meet your crew">
    <span class="medal">${icon('crew-drill')}${icon('crew-mine')}</span><span class="label">Crew</span>
  </button>
  <nav aria-label="Camera" class="toolbelt">${controls.map(([cmd, g, label]) => tool(cmd, '', g, label)).join('')}</nav>
  <button class="launch corner" id="shop" data-do="open" data-id="shop">
    <span class="medal">${icon('press')}</span><span class="label">Shop</span><b class="badge" aria-hidden="true" hidden></b>
  </button>
  <div id="placement" hidden>
    <div class="instructions"></div>
    <div class="drop-actions">${button('cancel', '', 'ivory', icon('x'))}
      <div><b></b><span class="hint"></span></div> ${button('confirm', '', 'green', icon('check'))}
    </div>
  </div>`;
}

function store(state) {
  const cards = ids.map((id) => {
    const site = state.sites[id],
      spec = catalog[id];
    const buy = !site.owned;
    const subtitle = buy ? 'New' : site.plot ? 'Level ' + site.level : 'In storage';
    const label = buy ? 'Build' : !site.plot ? 'Place' : 'Manage';
    const info =
      id === 'vault'
        ? `Holds ${cost(capacity(state))}`
        : `${cost(output(id, site.level))} every ${spec.cycle}s`;
    return `<article class="product ${spec.color}">
      <div class="artboard"><span class="tag ${buy ? 'new' : ''}">${subtitle}</span>${picture(id)}
        <span class="tiles">${spec.size}×${spec.size}</span></div>
      <h3>${quote(site.name)}</h3>
      <div class="card-value">${info}</div>
      ${button(site.plot ? 'open' : 'build', id, site.plot ? 'ivory' : 'green', buy ? `${label} ${cost(spec.price)}` : label, buy ? spec.price : 0)}
    </article>`;
  });
  return `<div class="storefront">${cards.join('')}</div>`;
}
function managerAction(state, id) {
  const site = state.sites[id],
    def = catalog[id];
  if (!site.plot) return button('open', 'shop', 'ivory', site.owned ? 'Place first' : 'Shop');
  if (!site.manager) return button('hire', id, 'green', `Hire ${cost(def.hire)}`, def.hire);
  return button('toggle', id, site.auto ? 'ivory' : 'green', site.auto ? 'Pause' : 'Resume');
}
function managerRow(state, id, small = false) {
  const site = state.sites[id],
    spec = catalog[id];
  const name = quote(site.name);
  const status = !site.plot ? 'Off map' : site.auto ? 'Auto-collecting' : site.manager ? 'Paused' : 'Available';
  return `<div class="employee ${spec.color}">
    <div class="portrait">${icon('crew-' + id)}</div>
    <div class="employee-name"><b>${spec.manager}</b>
      ${small ? `<small>${site.manager ? status : 'Auto-collect'}</small>` : `<small>${name}</small>`}
    </div>
    ${small ? '' : `<span class="status ${site.auto ? 'working' : ''}">${status}</span>`}
    ${site.manager && site.plot && !small ? tool('follow', id, 'focus', 'Follow ' + spec.manager) : ''}
    ${managerAction(state, id)}
  </div>`;
}
function roster(state) {
  return `<div class="roster">
     <div class="roster-caption"><span>Your crew delivers earnings to Town Hall while you’re away.</span>
      <b>${totals(state).managers} / ${shops.length} hired</b></div>
     ${shops.map((id) => managerRow(state, id)).join('')}
  </div>`;
}
function upgrade(state, id, count) {
  const vault = id === 'vault',
    { level } = state.sites[id];
  const { cost: price, levels } = investment(id, level, count);
  if (!levels) return `<footer><b>Maximum level reached</b></footer>`;
  const next = level + levels;
  const after = vault ? capacity(state) * 2 : output(id, next);
  const options = vault
    ? ''
    : `<div class="quantities">${[1, 5].map((n) => `<button type="button" data-do="count" data-n="${n}" aria-pressed="${n === count}">×${n}</button>`).join('')}</div>`;
  return `<footer>
    <div class="next-level"><b>Level ${level} ${icon('arrow')} ${next}</b>
     <small>${vault ? 'Holds ' : ''}${amount(after)} ${coin} ${vault ? '' : 'per batch'}</small></div>
    ${options}
    ${button('invest', id, 'green', `${vault ? 'Expand' : 'Upgrade'} ${cost(price)}`, price)}
  </footer>`;
}
function management(state, id, count) {
  const spec = catalog[id],
    site = state.sites[id],
    vault = id === 'vault';
  const detail = vault
    ? `
     <div class="item-name">Treasury</div>
     <div class="batch-value">${coin} <b id="stored"></b><small> / ${amount(capacity(state))}</small></div>
     <div class="progress amount"><i></i></div>
     <div class="auto-value"></div>`
    : `
     <div class="item-name">${icon('goods-' + id)}${spec.product}</div>
     <div class="batch-value">${coin} <b>+${amount(output(id, site.level))}</b><small>every ${spec.cycle}s</small></div>
     <div class="progress"><i></i><span></span></div>`;
  return `<div class="management ${spec.color} ${vault ? 'vault' : ''}">
    <div class="site-view">
      <div class="artboard"><span class="tag">Level ${site.level}</span>
      ${picture(id)}
      ${tool('locate', id, 'focus', 'Find on map')}</div>
      <div class="site-actions">${button('move', id, 'ivory', icon('move') + ' Move')}
        ${vault ? '' : button('pack', id, 'ivory', icon('pack') + ' Pack')}</div>
    </div>
    <div class="records">
       <div class="ledger">${detail}
         ${button('collect', id, 'golden', '')}
       </div>
       ${vault ? '' : managerRow(state, id, true)}
    </div>
  </div>${upgrade(state, id, count)}`;
}
export function panelMarkup(state, page, back, count) {
  const site = state.sites[page];
  const tabs = ['shop', 'crew', 'vault'];
  const inMenu = tabs.includes(page);
  const title = site ? quote(site.name) : page === 'shop' ? 'Building shop' : 'Your crew';
  const detail = inMenu
    ? ''
    : `<span class="kind">${icon('trend')} ${amount(output(page, site.level) / catalog[page].cycle)} coins / sec</span>`;
  return `<div class="board ${page === 'shop' ? 'wide' : page === 'crew' ? 'hiring' : 'managing'}">
    <header>
      ${back ? tool('back', '', 'back', 'Back') : ''}
      <div id="name-line"><h2 id="panel-title">${title}</h2>${site ? tool('edit', page, 'edit', 'Rename building') : ''}</div>
      ${
        site
          ? `<form id="rename" hidden>
        <input aria-label="Building name" name="name" autocomplete="off" spellcheck="false" value="${title}" maxlength="20" required>
        <button class="key green" type="submit" aria-label="Save name">${icon('check')}</button>
      </form>`
          : ''
      }
      <button data-do="close" type="button" class="tool exit" aria-label="Close">${icon('x')}</button>
    </header>
    <div class="tray">
     ${inMenu ? `<nav class="tabs" aria-label="Village menus">${tabs.map((id, i) => `<button data-id="${id}" data-do="tab" aria-pressed="${page === id}">${['Shop', 'Crew', 'Town Hall'][i]}</button>`).join('')}</nav>` : detail}
     <span class="budget">${coin}<span class="money"></span></span>
    </div>
    <div class="pages">${page === 'shop' ? store(state) : page === 'crew' ? roster(state) : management(state, page, count)}</div>
  </div>`;
}
