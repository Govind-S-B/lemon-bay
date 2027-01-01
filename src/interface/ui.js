// Keep these shared utilities in the main entry. Lazy minigames only
// import the sound dispatcher and must not pull in the terrain worker.
import { hash, random } from '../scenery/noise.js';
import { scanTills } from './tills.js';
import { enableSound, score, sound } from '../runtime/sound.js';
import { moneyParts, fullCash, cash, rateText, signedRate, compactCash, escape, htmlList, write } from './format.js';
import { catalog, combos, revision, cyclePeriod, saleStats, timeToSale, tillFull, totals, villageRate, projectedIncome, placementQuote, vaultInfo } from '../mechanics/economy.js';
import { impactFacts, placementLabels, rowHint, comboPins, inspectionMarkup, priceChange, perkNames } from './combo-ui.js';
import { icon, spriteSheet } from './art.js';
import { rushPins, clockText, show } from './rush-ui.js';
import { abandonRush, offer as rushOffer } from '../mechanics/rush.js';
import { interfaceMarkup, panelMarkup, employee } from './panels.js';

const magnitude = n => n < 0 ? -n : n;
const tone = n => n < 0 ? 'loss' : n ? 'gain' : '';
const focus = el => el?.focus({ preventScroll: true });
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function percentChange({ tenths, rateDelta }) {
  if (!tenths) return '';
  const n = magnitude(tenths);
  const value = n > 999999n ? '99,999+' : Number(n) / 10;
  return (rateDelta < 0 ? '−' : '+') + value + '%';
}
const create = tag => document.createElement(tag);
function appendText(parent, text, tag = 'span') {
  const el = create(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}
function label(el, text, key = 'aria-label') {
  if (el.getAttribute?.(key) === text) return false;
  if (text === null) el.removeAttribute(key);
  else el.setAttribute(key, text);
  return true;
}

export function musicControl() {
  const music = create('input');
  music.type = 'checkbox';
  music.setAttribute('role', 'switch');
  music.disabled = true;
  // Load in parallel with the scene. The first phrase needs the real town,
  // which becomes available on the first pass through refreshTills.
  let start;
  enableSound(new Promise(resolve => { start = resolve; }), random, hash);
  return { music, start };
}

export function villageUI(company, sheet, actions, { music, start: startMusic } = musicControl()) {
  const { state } = company;
  const select = root => selector => root.querySelector(selector);
  const [hud, panel, toast] = ['#hud', '#panel', '#notice'].map(select(document));
  hud.innerHTML = interfaceMarkup();
  const rush = rushPins(hud, panel, state);
  let round, opening;
  // Dialog focus and Escape restore focus automatically. Only mark Tab navigation.
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Tab' || key === 'Escape') document.body.classList.toggle('tabbing', key === 'Tab');
  }, true);
  document.addEventListener('pointerdown', () => document.body.classList.remove('tabbing'), true);
  const ready = sheet.then(url => { appendText(document.head, spriteSheet(url), 'style'); });
  const get = select(hud), find = select(panel);
  const all = selector => panel.querySelectorAll(selector);
  const field = selector => fields[selector] ??= find(selector);
  const control = action => `[data-do="${action}"]`;
  const [
    wallet, money, unit, limit, rate, crew, pins,
    first, guide, hint, markerLayer, inspector, rowTag, changes,
    tip, instructions, placementName, identity,
  ] = [
    '.wallet', '.wallet .money', '.wallet .unit', '.wallet .limit', '#rate', '#crew', '#bubbles',
    '#first-stand', '#placement', '.hint', '#combo-pins', '#combo-inspection', '#row-hint', '#income-changes',
    '.plot-tip', '.instructions', '#placement b', '.identity',
  ].map(get);
  const [map, confirm, cancel] = ['map', 'confirm', 'cancel'].map(id => get(control(id)));
  label(cancel, 'Cancel placement');
  const bubbles = new Map();
  let page = null,
    vaultScroll,
    count = 1,
    removing = false,
    noticeTimer,
    lastSync = -1,
    placing,
    zoomedOut = false;
  let best = moneyParts(company.peakBalance ?? state.coins).index;
  let oldBalance = state.coins,
    numbersDue = true;
  let lastView, lastRevision, sites, hasShops, total;
  let fields, portraits, undo;
  function notify(message, reverse, duration = reverse ? 4500 : 2300, summary = false) {
    clearTimeout(noticeTimer);
    undo = reverse;
    (panel.open ? panel : document.body).append(toast);
    write(toast, summary ? 'move-summary' : '', 'className');
    if (!summary) {
      toast.textContent = message;
      if (reverse) appendText(toast, 'Undo', 'button').dataset.do = 'undo';
    }
    toast.hidden = false;
    toast.animate({ opacity: [0, 1], transform: ['translate(-50%, 5px)', 'translate(-50%, 0)'] }, 170);
    noticeTimer = setTimeout(hideToast, duration);
  }
  function moveNotice(siteId, link, reverse) {
    const site = state.sites[siteId];
    const title = reverse ? 'Moved ' + site.name : site.name + ' is open!';
    if (!link || (!link.siteDeltas.size && !link.changes.length)) return notify(title, reverse, 5500);
    notify(title, reverse, 5500, true);
    const { newBuild: built, construction } = link;
    const income = built ? projectedIncome(state, site.kind, link, site) : link;
    const effects = new Map(), reasons = new Set();
    function add(id, delta = 0) {
      const item = { id, delta, size: magnitude(delta), perks: [] };
      effects.set(id, item);
      return item;
    }
    for (const [id, delta] of income.siteDeltas) add(id, delta);
    for (const { recipe, gained, lost } of link.changes) {
      const sponsored = recipe.effect === 'sponsorship';
      for (const ids of [gained, lost]) {
        if (!ids.length) continue;
        const verb = ids === gained ? (sponsored ? 'Stronger' : 'Gained') : (sponsored ? 'Weaker' : 'Lost');
        const reason = verb + ' ' + recipe.name;
        reasons.add(reason);
        for (const id of ids) (effects.get(id) ?? add(id)).perks.push(reason);
      }
    }
    const legendary = built && site.perks.legendary;
    const prize = legendary && 'Legendary ' + legendary + '×';
    const extras = built && effects.get(site.kind)?.perks;
    if (extras) {
      if (link.luck) extras.push('Lucky Lemon');
      if (prize) extras.unshift(prize);
      if (construction && !extras.some(name => name.includes('Industrial Supply'))) extras.push('Industrial Supply');
    }
    const ordered = [...effects.values()].sort((a, b) => a.size === b.size ? 0 : a.size > b.size ? -1 : 1);
    let cheaper = false, pricier = false;
    const rows = htmlList(ordered, ({ id, delta, perks }) => {
      const target = state.sites[id] ?? site;
      const old = link.before.get(id), next = link.after.get(id);
      let lines = '';
      if (!old) {
        if (construction) lines += `<small>Build cost <b>${priceChange(link.baseOffer.price, link.offer.price)}</b></small>`;
        if (next.speed === 1 && !next.sale && !next.sponsorTypes) {
          const stats = saleStats(state, siteId);
          lines += `<small>Sales <b>${compactCash(stats.batch)} every ${stats.period / 1000}s</b></small>`;
        }
      }
      const start = lines.length;
      impactFacts(target, old, next, (title, from, to, tone) => {
        if (title === 'Next upgrade') {
          cheaper ||= tone === 'gain';
          pricier ||= tone === 'loss';
        }
        const text = from === to ? from + ' (unchanged)' : from + ' → ' + to;
        lines += `<small>${title} <b class="${tone}">${text}</b></small>`;
      });
      if (lines.length > start && tillFull(target)) lines += '<small>Till full. Collect to resume sales.</small>';
      return `<li><div><span>${escape(target.name)}</span>
        ${delta ? `<b class="${tone(delta)}">${signedRate(delta)}</b>` : ''}</div>
        ${perks.length ? `<small class="move-perks">${htmlList(perks, perk => `<span>${perk}</span>`)}</small>` : ''}
        ${lines}</li>`;
    });
    const { rateDelta } = income;
    const change = rateDelta ? signedRate(rateDelta) : '';
    const reason = reasons.size === 1 ? [...reasons][0] : `${effects.size} shop${effects.size === 1 ? '' : 's'} affected`;
    const summary = prize || percentChange(income) || change ||
      (cheaper && pricier ? 'Upgrade costs changed' : cheaper ? 'Lower upgrade cost' : pricier ? 'Higher upgrade cost' : reason);
    const direction = rateDelta || Number(cheaper) - Number(pricier);
    toast.innerHTML = `<div class="move-actions">
      <div class="move-caption">${reverse ? `<strong>${escape(title)}</strong>` : ''}
      <b class="${tone(direction)}">${reverse && change ? 'Village income ' : ''}${escape(summary)}</b></div>
      <button data-do="move-details" aria-expanded="false" aria-controls="move-effects">Show more</button>
      ${reverse ? '<button data-do="undo">Undo</button>' : '<button data-do="dismiss-notice" aria-label="Dismiss">×</button>'}</div>
      <div id="move-effects" hidden>${change ? `<div>Village <b>${change}</b></div>` : ''}<ul>${rows}</ul></div>`;
  }
  function buildNotice(id, link) {
    const { perks, name } = state.sites[id];
    if (link && (perks.legendary || link.luck || link.construction || link.changes.length))
      return moveNotice(id, link);
    if (!Object.keys(perks).length) return notify(`${name} is open!`);
    const sale = cash(saleStats(state, id).batch);
    notify(`${name} · ${sale} per sale`, null, 5500);
    toast.className = 'discovery';
    const combo = perkNames(state, id, true);
    if (combo) appendText(toast, combo);
  }
  function hideToast() {
    toast.hidden = true;
    undo = null;
  }

  // Deposits are immediate. Only the coins travel to the Vault or wallet.
  function center(element) {
    const r = element.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  function fly(source, amount) {
    if (reducedMotion()) return;
    const [x, y] = page ? center(source) : [source.clientX, source.clientY];
    const hall = !page && actions.deposit();
    const [tx, ty] =
      hall && hall[0] > 20 && hall[0] < innerWidth - 20 && hall[1] > 15 && hall[1] < innerHeight - 15
        ? hall
        : center(page ? field('.budget') : wallet);
    const parent = page ? panel : hud;
    const dx = tx - x, dy = ty - y;
    for (let i = 0; i < 4 && i < amount; i++) {
      const coin = create('span');
      coin.className = 'coin flying';
      coin.setAttribute('aria-hidden', 'true');
      coin.style.left = x + 'px';
      coin.style.top = y + 'px';
      parent.append(coin);
      coin.animate(
        {
          offset: [0, 0.42, 1],
          opacity: [0.9, 1, 0.75],
          transform: [
            'scale(.7)',
            `translate(${dx * 0.41 + 15 * Math.sin(5 * i)}px,${dy * 0.45 - 51 - i * 6}px) rotate(${i * 12 - 18}deg)`,
            `translate(${dx}px,${dy}px) scale(.31) rotate(20deg)`,
          ],
        },
        { delay: i * 55, duration: 500, easing: 'ease-in', fill: 'both' },
      ).onfinish = () => coin.remove();
    }
  }

  // A payout can fall between pointer-down and release in a sleeping view.
  function tapBuilding(id, event) {
    company.tick();
    const site = state.sites[id];
    if (!site) return;
    if (tillFull(site) && state.coins < vaultInfo(state).capacity) change('collect', id, null, event);
    else open(id);
  }

  // Detach cached portraits so they cannot retain the previous roster.
  function detachPortraits() {
    for (const slot of fields?.portraits || []) slot.firstChild?.remove();
  }
  function refreshRoster() {
    if (page === 'crew') portraits = fields?.portraits;
  }
  function updatePager(rail) {
    const pager = rail.parentElement.querySelector('.pager');
    const width = rail.clientWidth, end = rail.scrollWidth - width;
    pager.hidden = !width || end < 2;
    if (pager.hidden) return;
    pager.firstElementChild.disabled = rail.scrollLeft < 1;
    pager.lastElementChild.disabled = rail.scrollLeft >= end - 1;
    // The shop has two stops, at the start and end of the shelf.
    const dots = pager.querySelector('.dots');
    if (dots) {
      dots.firstElementChild.classList.toggle('current', rail.scrollLeft < end / 2);
      dots.lastElementChild.classList.toggle('current', rail.scrollLeft >= end / 2);
    }
  }
  function updateShelves() {
    fields?.rails.forEach(updatePager);
  }
  panel.addEventListener('scroll', ({ target }) => {
    if (target.classList.contains('rail')) updatePager(target);
    refreshRoster();
  }, true);
  window.addEventListener('resize', updateShelves);
  window.addEventListener('resize', refreshRoster);
  function refreshPanel(button) {
    if (!page) return;
    const scroll = fields?.pages.scrollTop || 0;
    const active = document.activeElement?.dataset;
    let scope = panel;
    // A shift change leaves the rest of a long roster in place. Keep
    // the original refresh for price styling or ongoing transitions.
    const row = page === 'crew' && button?.dataset.do === 'toggle' && button.parentElement;
    if (row && fields.portraits.length > 12 &&
        fields.prices.every(([, price]) => price <= oldBalance && price <= state.coins) &&
        panel.getAnimations?.({ subtree: true }).every(a => a.playState === 'finished' || row.contains(a.effect?.target))) {
      fields.board.classList.remove('enter');
      // Keep this portrait's slot in the ordered list.
      const slot = row.firstElementChild, { id } = button.dataset;
      slot.firstChild?.remove();
      row.replaceChildren(slot);
      row.insertAdjacentHTML('beforeend', employee(state, id, false, true));
      if (active?.id === id) scope = row;
    } else {
      const positions = new Map(Array.from(fields?.rails || [], el => [el.id, el.scrollLeft]));
      detachPortraits();
      fields?.board.remove();
      panel.insertAdjacentHTML('afterbegin', panelMarkup(state, page, vaultScroll != null, count, removing, company));
      // Keep only this board's counters and prices across ticks and shift changes.
      fields = {
        pages: find('.pages'), board: find('.board'), rails: all('.rail'), portraits: all('[data-employee]'),
        prices: Array.from(all('[data-price]'), el => [el, BigInt(el.dataset.price)]),
      };
      for (const rail of fields.rails) rail.scrollLeft = positions.get(rail.id) || 0;
      if (panel.open) updateShelves();
      if (page === 'settings') find('.preferences label').append(music);
      else if (page === 'vault') fields.holdings = all('[data-ready]');
      else if (!removing && state.sites[page]) fields.seconds = find('.time-left');
    }
    portraits = fields.portraits;
    fields.pages.scrollTop = scroll;
    if (active?.do) focus([...scope.querySelectorAll('button')].find(
      ({ dataset: d }) => d.do === active.do && d.id === active.id && d.n === active.n,
    ));
    updateNumbers();
  }
  function close() {
    opening = null;
    hideToast();
    if (!page && !round) return;
    if (round) {
      abandonRush(state);
      round.dispose();
      round = null;
    }
    panel.close();
    document.body.append(toast);
    detachPortraits();
    panel.replaceChildren();
    page = fields = portraits = null;
    removing = false;
    lastSync = -1;
  }
  function open(id) {
    if (round) return;
    actions.stop();
    vaultScroll = page === 'vault' && state.sites[id] ? fields.pages.scrollTop : null;
    page = state.sites[id] || id === 'crew' || id === 'settings' ? id : 'shop';
    removing = false;
    count = 1;
    hideToast();
    refreshPanel();
    if (!panel.open) {
      fields.board.classList.add('enter');
      panel.showModal();
      updateShelves();
    }
    fields.pages.scrollTop = 0;
    focus(find(control('close')));
  }
  async function play(id) {
    if (round || opening || placing) return;
    const token = opening = {};
    let arcade;
    try {
      arcade = await rush.load();
    } catch {
      opening = null;
      return notify('Couldn’t load the game. Tap the clock to try again.');
    }
    if (opening !== token || placing) return;
    opening = null;
    company.tick();
    if (rushOffer(state) !== id) return notify('The visitors have moved on');
    const ok = company.purchase('rush', id);
    if (ok === null) return otherWindow();
    if (!ok) return notify('That rush has ended');
    close();
    actions.stop();
    round = arcade.play(panel, state.sites[id], Date.now(), (score) => {
      if (!score) return abandonRush(state);
      const saved = company.purchase('rush-win', id, score);
      if (saved === null) return otherWindow();
      numbersDue = true;
      if (saved) checkSave();
      return saved;
    });
  }
  let previewRate, shownRate;
  function showRate(value) {
    if (value === shownRate) return;
    shownRate = value;
    const text = rateText(value);
    write(rate, value >= 1e6 ? compactCash(value) + '/s' : text);
    label(rate, text);
  }
  function fill(ratio) {
    const value = ratio.toFixed(4);
    if (write(fields, value, 'fraction')) field('.progress i').style.transform = `scaleX(${value})`;
  }
  function updateNumbers(force = true) {
    const site = state.sites[page];
    if (fields?.seconds) {
      const until = site.perks.rushHour?.until;
      if (until) write(field('[data-rush-time]'), clockText(until - state.time));
      const full = tillFull(site);
      fill(full ? 1 : site.elapsed / cyclePeriod(site));
      write(fields.seconds, full ? 'Full' : (Math.ceil(timeToSale(state, page) / 100) / 10).toFixed(1) + 's');
    }
    if (!force && !numbersDue) return;
    numbersDue = false;
    // Automatic deposits affect spendable cash, not rates or manual tills.
    const refresh = force || !total;
    if (refresh) total = totals(state);
    const { coins } = state;
    const parts = moneyParts(coins), capacity = vaultInfo(state).capacity;
    const balance = fullCash(parts);
    const full = coins >= capacity;
    const suffix = full ? ' · Full' : '';
    if (write(unit, parts.name)) unit.hidden = !parts.name;
    write(money, parts.value);
    if (write(limit, 'Vault ' + state.sites.vault.level + suffix)) wallet.classList.toggle('full', full);
    label(wallet, 'Open vault · ' + balance + suffix);
    if (parts.index > best) {
      best = parts.index;
      if (!reducedMotion()) {
        wallet.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)', filter: 'brightness(1.5)' },
          { transform: 'scale(1)' }], 620);
      }
    }
    showRate(previewRate ?? total.rate);
    const previous = oldBalance;
    oldBalance = coins;
    if (!page || removing) return;
    const { holdings, prices } = fields;
    const budget = field('.money');
    write(budget, compactCash(coins));
    label(budget, balance);
    for (const [el, price] of prices) {
      if (price <= previous && price <= coins) continue;
      const short = price - coins;
      const need = short > 0 ? `Need ${cash(short)} more` : null;
      if (label(el, need, 'aria-description')) el.classList.toggle('short', !!need);
    }
    if (holdings) {
      write(field('#stored'), balance);
      const room = capacity - coins;
      const auto = total.bankedRate;
      fill(Number(10000n * coins / capacity) / 10000);
      let status = 'No automatic deposits';
      if (full) status = 'Full · Crew deposits paused';
      else if (auto) {
        const minutes = (typeof auto === 'bigint' ? Number(room / auto) : Number(room) / auto) / 60;
        status = 'Full in ' + (minutes < 1 ? '<1 min' : minutes < 120 ? Math.ceil(minutes) + ' min' :
          minutes < 2880 ? Math.ceil(minutes / 60) + ' hr' : minutes < 1440000 ? Math.ceil(minutes / 1440) + ' days' : '1,000+ days');
      }
      write(field('#full-in'), status);
      if (!refresh) return;
      write(field('#automated'), rateText(auto));
      write(field('#pending'), cash(total.ready));
      for (const el of holdings) {
        const { till, auto } = state.sites[el.shop ??= el.dataset.ready];
        if (write(el, !!till, 'ready')) el.classList.toggle('ready', !!till);
        if (write(el, auto ? null : till, 'held')) write(el, auto ? 'Auto' : compactCash(till));
      }
    } else if (site && !site.auto) {
      const take = field(control('collect'));
      write(field('#held'), compactCash(site.till));
      write(take, full ? 'Vault full' : 'Collect');
      label(take, site.till ? 'Collect ' + cash(site.till) : 'Collect');
      take.disabled = !site.till || full;
    }
  }
  function checkSave() {
    if (company.canSave()) return;
    const message = 'Progress is temporary in this browser';
    if (toast.hidden || !toast.className) return notify(message);
    appendText(toast, message);
  }
  function change(action, id, data, source) {
    const site = state.sites[id];
    const result = company.purchase(action, id, data);
    if (result === null) return otherWindow();
    if (!result) {
      if (action === 'collect') return;
      return notify('That action is unavailable');
    }
    if (action === 'demolish') {
      close();
      actions.removed(id);
      notify(`${site.name} demolished`);
    } else if (action === 'collect') {
      if (!undo) hideToast();
      const b = bubbles.get(id);
      if (b?.visible) {
        b.el.hidden = true;
        b.visible = false;
      }
      sound(0);
      fly(source, result);
      updateNumbers();
    } else {
      if (action === 'invest' || action === 'upgrade-vault') {
        sound(2);
        actions.land(id);
      }
      // The level, portrait or collection state changes in place.
      hideToast();
      refreshPanel(source);
    }
    checkSave();
  }
  function otherWindow(reason) {
    close();
    actions.cancel();
    actions.updated(reason);
    lastView = undefined;
    numbersDue = true;
    best = moneyParts(state.coins).index;
    notify(reason === 'switched' ? 'Village loaded' : 'Village updated in another tab');
  }
  company.onUpdate(otherWindow);
  company.onError?.(checkSave);

  function removal(confirm, resetScroll = true) {
    removing = confirm;
    if (resetScroll) hideToast();
    refreshPanel();
    if (resetScroll) fields.pages.scrollTop = 0;
    focus(find(control(removing ? 'keep' : 'remove')));
  }
  function start(id) {
    close();
    actions.start(id);
  }
  function locate(id) {
    close();
    actions.view(id);
  }
  const commands = {
    rush: play,
    'rush-locate': id => actions.view(id),
    slide(id, n) {
      const rail = find('#' + id);
      const step = id === 'storefront' ? rail.scrollWidth
        : rail.clientWidth + parseFloat(getComputedStyle(rail).columnGap);
      rail.scrollBy({ left: Number(n) * step, behavior: reducedMotion() ? 'instant' : 'smooth' });
    },
    tab: open,
    open,
    close,
    back() {
      const scroll = vaultScroll, building = page;
      open('vault');
      fields.pages.scrollTop = scroll;
      const card = find(`.holding[data-id="${building}"]`);
      card?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      focus(card);
    },
    count(id, n) {
      hideToast();
      count = Number(n);
      refreshPanel();
    },
    remove: () => removal(true),
    keep: () => removal(false),
    inspect(id, n) {
      close();
      actions.inspect(id, n === undefined ? undefined : Number(n));
    },
    move: start,
    build: start,
    'visit-employee'(id) {
      if (state.sites[id]?.manager) locate('crew/' + id);
    },
    locate,
    'dismiss-notice': hideToast,
    'move-details'(id, n, button) {
      const details = toast.querySelector('#move-effects');
      details.hidden = !details.hidden;
      button.setAttribute('aria-expanded', String(!details.hidden));
      write(button, details.hidden ? 'Show more' : 'Show less');
      clearTimeout(noticeTimer);
      if (details.hidden) noticeTimer = setTimeout(hideToast, 4500);
    },
    undo() {
      const reverse = undo;
      hideToast();
      reverse?.();
    },
  };
  const purchases = ['upgrade-vault', 'invest', 'collect', 'hire', 'toggle', 'demolish'];
  document.addEventListener('click', ({ target }) => {
    // A stray touch just beyond the board shouldn't spend the visit.
    if (target === panel) {
      if (!round || find('.rush-result')) close();
      return;
    }
    if (target.closest('.rolls')) return;
    const button = target.closest('button[data-do]') || target.closest('.product')?.querySelector('button');
    if (!button || button.disabled) return;
    const { do: cmd, id, n, price } = button.dataset;
    if (price) {
      const short = BigInt(price) - state.coins;
      if (short > 0) return notify(`You need ${cash(short)} more`);
    }
    if (purchases.includes(cmd)) return change(cmd, id, cmd === 'invest' ? count : null, button);
    if (commands[cmd]) return commands[cmd](id, n, button);
    actions[cmd]?.();
  });
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (removing) removal(false, false);
    else close();
  });
  markerLayer.hidden = true;
  const markers = comboPins(markerLayer, state);
  const labels = new Map();
  function updateDeltas(link, preview) {
    if (link || previewRate !== undefined) {
      previewRate = link?.rate;
      showRate(previewRate ?? villageRate(state));
    }
    const impacts = link && new Map();
    if (link) {
      // Income changes take priority when affected buildings overlap.
      for (const id of link.siteDeltas.keys()) impacts.set(id, []);
      placementLabels(state, preview, impacts);
    }
    show(changes, link);
    for (const [id, tag] of labels) {
      if (impacts?.has(id)) continue;
      tag.remove();
      labels.delete(id);
    }
    if (!impacts) return;
    for (const [id, facts] of impacts) {
      const delta = link.siteDeltas.get(id);
      let tag = labels.get(id);
      if (!tag) {
        tag = create('span');
        tag.dataset.id = id;
        label(tag, state.sites[id]?.name ?? catalog[id].title);
        labels.set(id, tag);
        changes.append(tag);
      }
      const lucky = link.newBuild && id === preview.id && !!link.luck;
      const value = delta ? signedRate(delta) : '';
      let key = value + lucky, width = value.length;
      for (const { tone, text } of facts) {
        key += '\n' + tone + text;
        width = Math.max(width, text.length);
      }
      if (!write(tag, key, 'contentKey')) continue;
      tag.className = tone(delta);
      tag.lines = facts.length + (value ? 1 : 0);
      tag.half = Math.max(width, 1) * 3.75 + (lucky ? 17 : 8);
      tag.textContent = value;
      if (lucky) tag.insertAdjacentHTML('beforeend', '<i role="img" aria-label="Lucky Lemon">' + icon('sparkle') + '</i>');
      for (const { tone, text } of facts) appendText(tag, text, 'small').className = tone;
    }
  }
  function placement(preview, issue, direct) {
    if (preview && !toast.hidden && (undo || toast.className === 'move-summary')) hideToast();
    const moving = preview && !preview.inspect;
    const showGuide = moving && !direct;
    const link = moving && !issue ? preview.combo : null;
    updateDeltas(link, preview);
    const rowText = link ? rowHint(preview) : '';
    if (write(rowTag, rowText)) {
      rowTag.hidden = !rowText;
      rowTag.classList.toggle('active', !!rowText && link.speed > 1);
    }
    lastView = undefined;
    if (placing !== preview) {
      placing = preview;
      identity.inert = wallet.inert = !!preview;
      hud.classList.toggle('placing', !!preview);
      guide.hidden = !showGuide;
      inspector.hidden = markerLayer.hidden = !preview?.inspect;
      if (preview?.inspect) {
        markers.update(preview);
        inspector.innerHTML = inspectionMarkup(state, preview);
        focus(inspector.querySelector('[aria-pressed=true]'));
      } else if (inspector.firstChild) inspector.replaceChildren();
      if (showGuide) {
        const site = state.sites[preview.id], spec = catalog[preview.kind];
        write(placementName, site?.name ?? spec.title);
        write(hint, `${spec.size} × ${spec.size} tiles`);
        if (site) {
          confirm.innerHTML = `${icon('check')} Place`;
          delete confirm.dataset.price;
        }
      }
    }
    if (!showGuide) return;
    const { combo, kind } = preview;
    if (!state.sites[preview.id]) {
      const { price } = combo?.offer ?? placementQuote(state, kind);
      if (write(confirm.dataset, String(price), 'price'))
        write(confirm, price ? 'Build ' + compactCash(price) : 'Place free');
    }
    show(tip, issue);
    show(instructions, issue);
    write(tip, issue || '');
    write(confirm, !!issue, 'disabled');
  }

  // Place the moving label first and avoid DOM reads for collision checks.
  function positionLabels(project, w, h, narrow) {
    const occupied = [];
    const edge = narrow ? 76 : 96;
    const controls = h <= 480 && w >= 560 ? 95 : 145;
    const active = labels.get(placing.id);
    if (active || !rowTag.hidden) position(placing.id, active, true);
    for (const [id, tag] of labels) if (id !== placing.id) position(id, tag, false);
    function position(id, tag, moving) {
      const [x, roof] = project(id, moving ? placing : undefined);
      if (tag) {
        show(tag, moving || (x >= 0 && x <= w && roof >= 0 && roof <= h));
        if (tag.hidden) return;
      }
      const hasRow = moving && !rowTag.hidden;
      const half = Math.min(w / 2, Math.max(tag?.half || 0, hasRow ? rowTag.textContent.length * 3.5 + 12 : 0));
      const height = (tag ? tag.lines * 15 + 4 : 0) + (hasRow ? 24 : 0);
      const cx = Math.max(half, Math.min(w - half, x));
      const limit = h - height - (placing.direct ? 10 : controls);
      const base = Math.max(edge, Math.min(limit, roof - height - 7));
      // Fit against the actual edges of nearby labels, including multi-line ones.
      const nearby = occupied.filter(box => Math.abs(cx - box.x) < half + box.half + 4);
      let top = base, distance = Infinity;
      function tryTop(y) {
        const gap = Math.abs(y - base);
        if (gap >= distance || y < edge || y > limit) return;
        if (nearby.some(box => y < box.bottom + 5 && y + height > box.top - 5)) return;
        distance = gap;
        top = y;
      }
      tryTop(base);
      if (distance) for (const box of nearby) {
        tryTop(box.top - height - 5);
        tryTop(box.bottom + 5);
      }
      occupied.push({ x: cx, top, bottom: top + height, half });
      const place = (el, y) => write(el.style, `translate(${Math.round(cx)}px, ${Math.round(y)}px) translateX(-50%)`, 'transform');
      if (hasRow) place(rowTag, top);
      if (tag) place(tag, top + (hasRow ? 24 : 0));
    }
  }

  // A restore replaces sites. Actions, manual sales and perk changes
  // invalidate their display revision.
  function refreshTills() {
    const version = revision(state);
    if (sites === state.sites && lastRevision === version) return false;
    sites = state.sites;
    lastRevision = version;
    total = null;
    const shops = combos(state);
    if (hasShops !== !!shops.size) {
      hasShops = !!shops.size;
      crew.hidden = !hasShops;
      first.hidden = true;
    }
    for (const [id, b] of bubbles) {
      if (shops.has(id) && tillFull(sites[id])) continue;
      b.el?.remove();
      bubbles.delete(id);
    }
    score[0] = scanTills(shops, sites, bubbles);
    score[1] = company.rollSeed;
    if (startMusic) {
      startMusic(music);
      startMusic = null;
    }
    return true;
  }

  // Parse the outline once, when a full till first comes into view.
  let coin;
  function pin(id) {
    if (!coin) {
      coin = create('span');
      coin.className = 'bubble';
      coin.innerHTML = '<svg viewBox="0 0 80 88"><path d="M19 2H61Q78 2 78 19V55Q78 72 61 72H54L40 86 26 72H19Q2 72 2 55V19Q2 2 19 2Z"/></svg>';
    }
    const el = coin.cloneNode(true);
    el.dataset.id = id;
    // Stack overlapping coins by build order, even if one entered view later.
    el.style.zIndex = id.split('-')[1];
    pins.append(el);
    return el;
  }

  let anchor, scale, panX = 0, panY = 0;
  function sync(t, project, zoom, hideBubbles, view = t, cameraView) {
    round?.update(Date.now());
    const hidden = hideBubbles || panel.open;
    const dirty = refreshTills();
    // One tile occupies h / (2 * zoom) CSS pixels. Use the same projected
    // coin size for the hit area and the clock alongside it.
    scale = bubbles.size ? Math.min(0.8, (1.12 * innerHeight) / (2 * zoom * 80)) : 0;
    const rushChanged = rush.sync(project, !!placing, hideBubbles, view, zoom, dirty, scale);
    const changed = dirty || rushChanged;
    if (changed || state.coins !== oldBalance) numbersDue = true;
    if (rushChanged && state.sites[page]) refreshPanel();
    if (rushChanged && placing?.inspect && ['sale', 'sponsorship'].includes(placing.group.recipe.effect))
      inspector.innerHTML = inspectionMarkup(state, placing);
    if (changed && previewRate !== undefined && placing?.combo) {
      Object.assign(placing.combo, projectedIncome(state, placing.id, placing.combo));
      updateDeltas(placing.combo, placing);
    }
    if ((numbersDue || fields?.seconds) && t - lastSync > 0.078) {
      updateNumbers(false);
      lastSync = t;
    }
    const overview = cameraView === 'map' || (!cameraView && zoom >= 23);
    if (zoomedOut !== overview) {
      zoomedOut = overview;
      map.dataset.do = zoomedOut ? 'town' : 'map';
      label(map, zoomedOut ? 'Center on village (H)' : 'Map overview (1)');
    }
    if (hidden && !placing) view = null;
    const stationary = view === lastView;
    if (!changed && stationary) return;
    lastView = view;
    if (!placing && hasShops && !bubbles.size) return;
    if (placing?.inspect) markers.position(project, zoom);
    const w = innerWidth,
      h = innerHeight,
      narrow = w <= 620 || h <= 540;
    if (placing && (labels.size || !rowTag.hidden)) positionLabels(project, w, h, narrow);
    if (!hasShops) {
      const [x, y] = hidden ? [0, 0] : project('lot');
      const visible = x > 0 && x < w && y > (narrow ? 125 : 144) && y < h - 56;
      show(first, visible);
      if (visible) {
        const edge = narrow ? 95 : 110;
        first.style.left = Math.min(w - edge, Math.max(edge, x)) + 'px';
        first.style.top = y + 'px';
      }
      return;
    }
    if (!bubbles.size) return;
    show(pins, !hidden);
    if (hidden) {
      anchor = null;
      return;
    }

    // Every roof in the orthographic view moves by the same amount on a
    // pan. Reproject one anchor and adjust only clocks and clipped coins.
    const pan = !changed && anchor?.zoom === zoom && anchor.height === h;
    const fixed = stationary && !panX && !panY;
    if (pan) {
      const [x, y] = project(anchor.id);
      panX = x - anchor.x;
      panY = y - anchor.y;
      pins.style.transform = `translate(${panX}px,${panY}px)`;
    } else {
      anchor = null;
      if (panX || panY) pins.style.transform = '';
      panX = panY = 0;
    }
    for (const b of bubbles.values()) {
      // Sales elsewhere leave this roof in place.
      const moved = !pan && (!fixed || b.plot !== sites[b.id].plot);
      if (moved) {
        [b.x, b.y] = project(b.id);
        b.plot = sites[b.id].plot;
      }
      if (bubbles.size > 1) anchor ??= { id: b.id, x: b.x, y: b.y, zoom, height: h };
      const shift = rush.shift(b.id);
      const x = b.x + panX + shift, y = b.y + panY;
      const visible = x >= 0 && x <= w && y >= 0 && y <= h;
      if (visible && (moved || !b.visible || b.shift !== shift)) {
        b.el ??= pin(b.id);
        b.shift = shift;
        b.el.style.transform = `translate3d(${b.x + shift}px,${b.y}px,0) scale(${scale})`;
      }
      if (b.visible !== visible) {
        b.visible = visible;
        b.el.hidden = !visible;
      }
    }
  }
  // Ignore release on the white body and pointer, even over a neighbouring
  // shop. This is a canvas exclusion, so no marker can ever take focus.
  function overCoin(x, y) {
    if (hud.hidden || pins.hidden) return false;
    x -= panX;
    y -= panY;
    for (const b of bubbles.values()) {
      if (!b.visible) continue;
      const dy = (y - b.y) / scale;
      if (dy >= -74 && dy <= 14 && Math.abs(x - b.x - b.shift) / scale <= (dy < 0 ? 40 : 14 - dy)) return true;
    }
    return false;
  }
  checkSave();
  return {
    ready,
    close,
    overCoin,
    tapBuilding,
    notify,
    moveNotice,
    buildNotice,
    otherWindow,
    checkSave,
    sync,
    placement,
    rangeBounds: () => inspector.getBoundingClientRect(),
    quiet: () => !numbersDue && !panel.open,
    fillPortraits(draw) {
      if (portraits?.length && panel.open) draw(portraits, page === 'crew');
      portraits = null;
    },
    busy: () => panel.open,
    inRush: () => !!round,
  };
}
