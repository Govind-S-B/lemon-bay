import { moneyParts, compactCash, escape, oddsText } from './format.js';
import { catalog, ids, buildingPerks, siteProduction, saleStats, timeToSale, tillFull, totals, projectedIncome, placementQuote, vaultInfo } from './economy.js';
import { impactFacts, placementLabels, rowHint, comboHint, comboPins, inspectionMarkup } from './combo-ui.js';
import { icon } from './art.js';
import { rushPins, clockText } from './rush-ui.js';
import { abandonRush, offer as rushOffer } from './rush.js';
import { interfaceMarkup, panelMarkup, cash, rateText } from './panels.js';

function signedRate(delta) {
  const amount = delta < 0 ? -delta : delta;
  return (delta < 0 ? '−' : '+') + (amount >= 1e6 ? compactCash(amount) + '/s' : rateText(amount));
}
function percentChange(link) {
  if (!link.tenths) return '';
  const n = link.tenths < 0n ? -link.tenths : link.tenths;
  const value = n > 999999n ? '99,999+' : Number(n) / 10;
  return (link.rateDelta < 0 ? '−' : '+') + value + '%';
}
function write(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
const fraction = (f) => `scaleX(${f.toFixed(4)})`;
function label(el, text) {
  el.setAttribute('aria-label', text);
}

// A single outline with its pointer resting on the roof. The canvas owns every tap.
function pin(id) {
  const el = document.createElement('span');
  el.className = 'bubble';
  el.dataset.id = id;
  el.hidden = true;
  el.innerHTML = `<svg viewBox="0 0 80 88">
    <path fill="#fffef1" fill-opacity=".9" stroke="#201910" stroke-width="3.2" stroke-linejoin="round"
      d="M19 2H61Q78 2 78 19V55Q78 72 61 72H54L40 86 26 72H19Q2 72 2 55V19Q2 2 19 2Z"/>
  </svg>${icon('coin')}`;
  return { id, el };
}

export function villageUI(company, sheet, actions) {
  const { state } = company;
  const getDoc = (sel) => document.querySelector(sel),
    create = (tag) => document.createElement(tag);
  const hud = getDoc('#hud'),
    panel = getDoc('#panel'),
    toast = getDoc('#notice');
  hud.innerHTML = interfaceMarkup();
  const rush = rushPins(hud, panel, state, company.comboLabels);
  let round, opening;
  // Dialog focus and Escape restore focus automatically. Only mark Tab navigation.
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') document.body.classList.add('tabbing');
    if (event.key === 'Escape') document.body.classList.remove('tabbing');
  }, true);
  document.addEventListener('pointerdown', () => document.body.classList.remove('tabbing'), true);
  if (company.preview) {
    hud.querySelector('.headline').textContent = 'Preview';
    const leave = create('a');
    leave.id = 'leave-preview';
    leave.href = './';
    leave.textContent = 'Play your village';
    if (company.boost > 1) {
      const luck = create('span');
      luck.className = 'preview-luck';
      luck.textContent = company.boost + '× luck';
      hud.querySelector('.headline').append(luck);
    }
    leave.setAttribute('aria-description', 'This preview is temporary. Return to your saved game.');
    hud.append(leave);
  }
  const ready = sheet.then((url) => {
    const style = create('style');
    style.textContent = `.sprite{background-image:url(${url});background-size:${100 * ids.length}% 200%}`;
    document.head.append(style);
  });
  const get = (selector) => hud.querySelector(selector);
  const find = (selector) => panel.querySelector(selector);
  const [wallet, money, rate, crew, pins, first, guide, hint] = [
    '.wallet',
    '.wallet .money',
    '#rate',
    '#crew',
    '#bubbles',
    '#first-stand',
    '#placement',
    '.hint',
  ].map(get);
  const [pan, map, confirm, cancel] = ['pan', 'map', 'confirm', 'cancel'].map((id) =>
    get(`[data-do="${id}"]`),
  );
  const bubbles = new Map();
  let page = null,
    back = null,
    count = 1,
    removing = false,
    noticeTimer,
    lastSync = -1,
    placing,
    zoomedOut = false;
  let best = moneyParts(company.peakBalance ?? state.coins).index;
  let oldBalance = state.coins,
    numbersDue = true;
  let lastView,
    fill,
    seconds,
    held,
    take,
    undo = null;
  function notify(message, reverse, duration = reverse ? 4500 : 2300) {
    clearTimeout(noticeTimer);
    undo = reverse;
    (panel.open ? panel : document.body).append(toast);
    toast.classList.toggle('discovery', false);
    toast.classList.toggle('move-summary', false);
    toast.textContent = message;
    if (reverse) {
      const b = create('button');
      b.dataset.do = 'undo';
      b.textContent = 'Undo';
      toast.append(b);
    }
    toast.hidden = false;
    toast.animate({ opacity: [0, 1], transform: ['translate(-50%, 5px)', 'translate(-50%, 0)'] }, 170);
    noticeTimer = setTimeout(hideToast, duration);
  }
  function moveNotice(link, reverse, built) {
    notify('', reverse, 5500);
    const siteFor = id => state.sites[id] ?? state.sites[built];
    if (!link || (!link.siteDeltas.size && !link.changes.length)) return;
    toast.classList.add('move-summary');
    const effects = new Map();
    for (const [id, delta] of link.siteDeltas) effects.set(id, { delta, perks: [] });
    const reasons = new Set();
    for (const { recipe, gained, lost } of link.changes) {
      for (const ids of [gained, lost]) {
        const verb = recipe.effect === 'sponsorship'
          ? (ids === gained ? 'Stronger' : 'Weaker')
          : (ids === gained ? 'Gained' : 'Lost');
        const reason = verb + ' ' + recipe.name;
        for (const id of ids) {
          if (!effects.has(id)) effects.set(id, { delta: 0, perks: [] });
          effects.get(id).perks.push(reason);
          reasons.add(reason);
        }
      }
    }
    const magnitude = (n) => n < 0 ? -n : n;
    const ordered = [...effects].sort(([, a], [, b]) => {
      const x = magnitude(a.delta), y = magnitude(b.delta);
      return x === y ? 0 : x > y ? -1 : 1;
    });
    let cheaper = false, pricier = false;
    function explain(id) {
      const site = siteFor(id), old = link.before.get(id), next = link.after.get(id);
      const lines = [];
      if (!old) {
        if (link.luck) lines.push(`<small>Legendary odds <b>${oddsText(link.baseOffer.chance)} → ${oddsText(link.offer.chance)}</b></small>`);
        if (link.construction) lines.push(`<small>Build cost <b>${compactCash(link.baseOffer.price)} → ${compactCash(link.offer.price)}</b></small>`);
        if (next.speed === 1 && !next.sale && !next.sponsorTypes) {
          const stats = saleStats(state, built);
          lines.push(`<small>Sales <b>${compactCash(stats.batch)} every ${stats.period / 1000}s</b></small>`);
        }
      }
      const facts = impactFacts(site, old ?? {speed: 1, sale: 0, sponsorTypes: 0, upgrade: 0}, next);
      for (const { title, from, to, tone } of facts) {
        if (title === 'Next upgrade') {
          cheaper ||= tone === 'gain';
          pricier ||= tone === 'loss';
        }
        const text = from === to ? from + ' (unchanged)' : from + ' → ' + to;
        lines.push(`<small>${title} <b class="${tone}">${text}</b></small>`);
      }
      if (facts.length && tillFull(site)) lines.push('<small>Till full. Collect to resume sales.</small>');
      return lines.join('');
    }
    if (built) {
      const entry = effects.get(state.sites[built].kind);
      if (entry && link.luck) entry.perks.push('Lucky Lemon');
      if (entry && state.sites[built].perks.legendary) entry.perks.unshift('Legendary ' + state.sites[built].perks.legendary + '×');
      if (entry && link.construction && !entry.perks.some(name => name.includes('Industrial Supply'))) entry.perks.push('Industrial Supply');
    }
    const rows = ordered.map(([id, { delta, perks }]) =>
      `<li><div><span>${escape(siteFor(id).name)}</span>
        ${delta ? `<b class="${delta < 0 ? 'loss' : 'gain'}">${signedRate(delta)}</b>` : ''}</div>
        ${perks.length ? `<small class="move-perks">${perks.map((perk) => `<span>${perk}</span>`).join('')}</small>` : ''}
        ${explain(id)}</li>`
    ).join('');
    const change = link.rateDelta ? signedRate(link.rateDelta) : '';
    const reason = reasons.size === 1 ? [...reasons][0] : effects.size + (effects.size === 1 ? ' shop affected' : ' shops affected');
    const costs = cheaper && pricier ? 'Upgrade costs changed' : cheaper ? 'Lower upgrade cost' : pricier ? 'Higher upgrade cost' : reason;
    const legendary = built && state.sites[built].perks.legendary;
    const summary = legendary ? 'Legendary ' + legendary + '×' : percentChange(link) || change || costs;
    const direction = link.rateDelta || Number(cheaper) - Number(pricier);
    toast.innerHTML = `<div class="move-actions">
      <b class="${direction < 0 ? 'loss' : direction ? 'gain' : ''}">${escape(summary)}</b>
      <button data-do="move-details" aria-expanded="false" aria-controls="move-effects">Show more</button>
      ${reverse ? '<button data-do="undo">Undo</button>' : '<button data-do="dismiss-notice" aria-label="Dismiss">×</button>'}</div>
      <div id="move-effects" hidden>${change ? `<div>Village <b>${change}</b></div>` : ''}<ul>${rows}</ul></div>`;
  }
  function discovery(id) {
    const site = state.sites[id];
    const sale = cash(saleStats(state, id).batch);
    notify(`${site.name} · ${sale} per sale`, null, 5500);
    toast.classList.add('discovery');
    const combo = buildingPerks(state, id)
      .map(({ recipe, owned, active }) => {
        if (recipe.factor) return recipe.name + ' ' + recipe.factor + '×';
        return recipe.name + (!owned ? ' (shared)' : active ? '' : ' (inactive)');
      })
      .join(' · ');
    if (combo) {
      const detail = create('span');
      detail.textContent = combo;
      toast.append(detail);
    }
  }
  function hideToast() {
    toast.hidden = true;
    undo = null;
  }

  // Deposit immediately. Only the coins travel to Town Hall (or the
  // balance when the hall is off screen). They never capture the next tap.
  function center(element) {
    const r = element.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  function fly(source, amount) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const [x, y] = page ? center(source) : [source.clientX, source.clientY];
    const hall = !page && actions.deposit();
    const [tx, ty] =
      hall && hall[0] > 20 && hall[0] < innerWidth - 20 && hall[1] > 15 && hall[1] < innerHeight - 15
        ? hall
        : center(page ? find('.budget') : wallet);
    const parent = page ? panel : hud;
    for (let i = 0; i < 4 && i < amount; i++) {
      const coin = create('span');
      coin.className = 'coin flying';
      coin.setAttribute('aria-hidden', 'true');
      coin.style.left = x + 'px';
      coin.style.top = y + 'px';
      parent.append(coin);
      const dx = tx - x,
        dy = ty - y;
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

  // Sample the clock on release as well as on frames. This also covers
  // a payout due between pointer-down and pointer-up on a sleeping view.
  function tapBuilding(id, event) {
    company.tick();
    const site = state.sites[id];
    if (!site) return;
    if (tillFull(site) && state.coins < vaultInfo(state).capacity) change('collect', id, null, event);
    else open(id);
  }

  let portraits;
  function refreshPanel() {
    if (!page) return;
    const scroll = find('.pages')?.scrollTop || 0;
    const focus = document.activeElement?.dataset;
    find('.board')?.remove();
    panel.insertAdjacentHTML('afterbegin', panelMarkup(state, page, back, count, removing, company));
    portraits = panel.querySelectorAll('canvas[data-employee]');
    find('.pages').scrollTop = scroll;
    fill = find('.progress i');
    seconds = find('.time-left');
    held = find('#held');
    take = find('[data-do="collect"]');
    if (focus?.do) {
      const matching = [...panel.querySelectorAll('button')].find(
        ({ dataset: d }) => d.do === focus.do && d.id === focus.id && d.n === focus.n,
      );
      matching?.focus({ preventScroll: true });
    }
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
    panel.replaceChildren();
    page = fill = seconds = held = take = null;
    removing = false;
    lastSync = -1;
  }
  function open(id, from = null) {
    if (round) return;
    actions.stop();
    page = state.sites[id] || id === 'crew' ? id : 'shop';
    back = from;
    removing = false;
    count = 1;
    hideToast();
    refreshPanel();
    if (!panel.open) {
      find('.board').classList.add('enter');
      panel.showModal();
    }
    find('.pages').scrollTop = 0;
    find('[data-do="close"]').focus({ preventScroll: true });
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
    hideToast();
    round = arcade.play(panel, state.sites[id], Date.now(), (score) => {
      if (!score) return abandonRush(state);
      const saved = company.purchase('rush-win', id, score);
      if (saved === null) return otherWindow();
      numbersDue = true;
      if (saved) checkSave();
      return saved;
    });
  }
  let previewRate;
  function showRate(value) {
    write(rate, value >= 1e6 ? compactCash(value) + '/s' : rateText(value));
    label(rate, rateText(value));
  }
  function updateNumbers(changed = true) {
    const site = state.sites[page];
    if (site?.perks?.rushHour) {
      const timer = find('[data-rush-time]');
      if (timer) write(timer, clockText(site.perks.rushHour.until - state.time));
    }
    if (seconds) {
      const { period } = siteProduction(site);
      const full = tillFull(site);
      fill.style.transform = fraction(full ? 1 : site.elapsed / period);
      write(seconds, full ? 'Full' : (Math.ceil(timeToSale(state, page) / 100) / 10).toFixed(1) + 's');
    }
    if (!changed) return;
    numbersDue = false;
    const total = totals(state), balance = cash(state.coins);
    const parts = moneyParts(state.coins), capacity = vaultInfo(state).capacity;
    const full = state.coins >= capacity;
    const unit = get('.wallet .unit');
    unit.hidden = !parts.name;
    write(unit, parts.name);
    write(money, parts.value);
    write(get('.wallet .limit'), 'Vault ' + state.sites.vault.level + (full ? ' · Full' : ''));
    wallet.classList.toggle('full', full);
    label(wallet, 'Open vault · ' + balance + (full ? ' · Full' : ''));
    if (parts.index > best) {
      best = parts.index;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        wallet.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)', filter: 'brightness(1.5)' },
          { transform: 'scale(1)' }], 620);
      }
    }
    showRate(previewRate ?? total.rate);
    crew.hidden = !bubbles.size;
    oldBalance = state.coins;
    if (!page || removing) return;
    if (page !== 'vault') {
      write(find('.money'), compactCash(state.coins));
      label(find('.money'), balance);
    }
    for (const el of panel.querySelectorAll('[data-price]')) {
      const short = BigInt(el.dataset.price) - state.coins;
      el.classList.toggle('short', short > 0);
      if (short > 0) el.setAttribute('aria-description', `Need ${cash(short)} more`);
      else el.removeAttribute('aria-description');
    }
    if (page === 'vault') {
      write(find('#stored'), balance);
      const room = capacity - state.coins;
      const auto = total.bankedRate;
      write(find('#automated'), rateText(auto));
      find('#vault-fill').style.transform = fraction(Number(10000n * state.coins / capacity) / 10000);
      let status = 'No automatic deposits';
      if (full) status = 'Full · Crew deposits paused';
      else if (auto) {
        const minutes = typeof auto === 'bigint' ? Number(room / auto) / 60 : Number(room) / auto / 60;
        status = 'Full in ' + (minutes < 1 ? '<1 min' : minutes < 120 ? Math.ceil(minutes) + ' min' :
          minutes < 2880 ? Math.ceil(minutes / 60) + ' hr' : minutes < 1440000 ? Math.ceil(minutes / 1440) + ' days' : '1,000+ days');
      }
      write(find('#full-in'), status);
      write(find('#pending'), cash(total.ready));
      for (const el of panel.querySelectorAll('[data-ready]')) {
        const s = state.sites[el.dataset.ready];
        el.classList.toggle('ready', s.till > 0);
        write(el, s.auto ? 'Auto' : compactCash(s.till));
      }
    } else if (take) {
      write(held, compactCash(site.till));
      write(take, full ? 'Vault full' : 'Collect');
      take.setAttribute('aria-label', site.till ? 'Collect ' + cash(site.till) : 'Collect');
      take.disabled = !site.till || full;
    }
  }
  function checkSave() {
    if (company.preview || company.canSave()) return;
    const message = 'Progress is temporary in this browser';
    if (toast.hidden || !toast.classList.contains('discovery')) return notify(message);
    const warning = create('span');
    warning.textContent = message;
    toast.append(warning);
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
      if (b) b.el.hidden = true;
      fly(source, result);
      updateNumbers();
    } else {
      if (action === 'invest' || action === 'upgrade-vault') actions.land(id);
      if (action === 'upgrade-vault') removing = false;
      // The level, portrait or collection state changes in place.
      hideToast();
      refreshPanel();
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

  function interact(event) {
    // A stray touch just beyond the board shouldn't spend the visit.
    if (event.target === panel && round && !find('.rush-result')) return;
    if (event.target === panel) return close();
    if (event.target.closest('.rolls')) return;
    const button =
      event.target.closest('button[data-do]') || event.target.closest('.product')?.querySelector('button');
    if (!button || button.disabled) return;
    const { do: cmd, id, n, price } = button.dataset;
    if (price && BigInt(price) > state.coins) return notify(`You need ${cash(BigInt(price) - state.coins)} more`);
    switch (cmd) {
      case 'rush':
        return play(id);
      case 'rush-locate':
        return actions.view(id);
      case 'tab':
        return open(id);
      case 'open':
        return open(
          id,
          page === 'vault' && state.sites[id] ? { page, scroll: find('.pages').scrollTop } : null,
        );
      case 'close':
        return close();
      case 'back': {
        const { page: previous, scroll } = back;
        const building = page;
        open(previous);
        find('.pages').scrollTop = scroll;
        find(`.holding[data-id="${building}"]`)?.focus({ preventScroll: true });
        return;
      }
      case 'count':
        hideToast();
        count = Number(n);
        return refreshPanel();
      case 'remove':
      case 'keep':
        removing = cmd === 'remove';
        hideToast();
        refreshPanel();
        find('.pages').scrollTop = 0;
        find(removing ? '[data-do="keep"]' : '[data-do="remove"]').focus({ preventScroll: true });
        return;
      case 'upgrade-vault':
      case 'invest':
      case 'collect':
      case 'hire':
      case 'toggle':
      case 'demolish':
        return change(cmd, id, cmd === 'invest' ? count : null, button);
      case 'inspect':
        close();
        hideToast();
        return actions.inspect(id, n === undefined ? undefined : Number(n));
      case 'move':
      case 'build':
        close();
        return actions.start(id);
      case 'visit-employee':
        if (!state.sites[id]?.manager) return;
        close();
        return actions.view('crew/' + id);
      case 'locate':
        close();
        return actions.view(id);
      case 'dismiss-notice':
        return hideToast();
      case 'move-details': {
        const details = toast.querySelector('#move-effects');
        details.hidden = !details.hidden;
        button.setAttribute('aria-expanded', String(!details.hidden));
        write(button, details.hidden ? 'Show more' : 'Show less');
        clearTimeout(noticeTimer);
        if (details.hidden) noticeTimer = setTimeout(hideToast, 4500);
        return;
      }
      case 'undo': {
        const reverse = undo;
        hideToast();
        return reverse?.();
      }
      default:
        actions[cmd]?.();
    }
  }
  document.addEventListener('click', interact);
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (removing) {
      removing = false;
      refreshPanel();
      return find('[data-do="remove"]').focus({ preventScroll: true });
    }
    close();
  });
  const comboLabel = get('.combo-hint');
  const markerLayer = get('#combo-pins');
  const markers = comboPins(markerLayer, state, company.comboLabels);
  const inspector = get('#combo-inspection');
  const range = get('[data-do="range"]');
  const showMarkers = (preview) => preview?.inspect || preview?.showRange;
  const rowTag = get('#row-hint');
  const changes = get('#income-changes');
  const labels = new Map();
  function updateDeltas(link, preview) {
    if (link || previewRate !== undefined) {
      previewRate = link?.rate;
      showRate(previewRate ?? totals(state).rate);
    }
    const rates = link?.siteDeltas;
    const impacts = link ? placementLabels(state, preview) : new Map();
    changes.hidden = !link || !!preview.showRange;
    for (const [id, tag] of labels) {
      if (rates?.has(id) || impacts.has(id)) continue;
      tag.remove();
      labels.delete(id);
    }
    if (!rates) return;
    for (const id of new Set([...rates.keys(), ...impacts.keys()])) {
      const delta = rates.get(id);
      const facts = impacts.get(id) ?? [];
      let tag = labels.get(id);
      if (!tag) {
        tag = create('span');
        tag.dataset.id = id;
        label(tag, state.sites[id]?.name ?? catalog[id].title);
        labels.set(id, tag);
        changes.append(tag);
      }
      tag.className = delta < 0 ? 'loss' : delta ? 'gain' : 'neutral';
      const value = delta ? signedRate(delta) : '';
      const text = [value, ...facts.map(fact => fact.text)].filter(Boolean);
      tag.lines = text.length;
      tag.half = Math.max(...text.map(line => line.length), 1) * 3.75 + 8;
      const key = text.join('\n') + facts.map(fact => fact.tone).join();
      if (tag.contentKey === key) continue;
      tag.contentKey = key;
      tag.textContent = value;
      for (const fact of facts) {
        const child = create('small');
        child.className = fact.tone;
        child.textContent = fact.text;
        tag.append(child);
      }
    }
  }
  function placement(preview, issue, direct) {
    if (preview && (undo || toast.classList.contains('move-summary'))) hideToast();
    get('.identity').inert = !!preview;
    const valid = preview?.combo && !preview.inspect && !issue;
    updateDeltas(valid ? preview.combo : null, preview);
    const rowText = !valid || preview.showRange ? '' : rowHint(preview);
    rowTag.hidden = !rowText;
    write(rowTag, rowText);
    rowTag.classList.toggle('active', !!rowText && preview.combo.speed > 1);
    lastView = undefined;
    if (showMarkers(preview)) markers.update(preview);
    hud.classList.toggle('placing', !!preview);
    wallet.inert = !!preview;
    guide.hidden = !preview || !!preview.inspect || !!direct;
    inspector.hidden = !preview?.inspect;
    markerLayer.setAttribute('aria-hidden', String(!!preview));
    if (preview?.inspect) {
      placing = preview;
      inspector.innerHTML = inspectionMarkup(state, preview, company.boost);
      inspector.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
      return;
    }
    if (inspector.firstChild) inspector.replaceChildren();
    if (placing !== preview) {
      placing = preview;
      if (preview) {
        const { id, kind } = preview,
          site = state.sites[id],
          spec = catalog[kind];

        guide.classList.toggle('direct', direct);
        write(guide.querySelector('b'), site?.name ?? spec.title);
        write(hint, `${spec.size} × ${spec.size} tiles`);
        if (site) confirm.innerHTML = `${icon('check')} Place`;
      }
    }
    if (!preview) return;
    const { combo, kind } = preview;
    if (!state.sites[preview.id]) {
      const { price } = placementQuote(state, kind, company.boost, combo);
      write(confirm, price ? 'Build ' + compactCash(price) : 'Place free');
      confirm.dataset.price = String(price);
    } else delete confirm.dataset.price;
    range.hidden = direct || !combo;
    range.setAttribute('aria-pressed', String(!!preview.showRange));
    write(range, preview.showRange ? 'Hide range' : 'Show range');
    const message = combo && preview.showRange ? comboHint(kind, combo, true) : '';
    comboLabel.hidden = !message;
    comboLabel.classList.toggle('active', !!combo?.active || !!combo?.luck);
    comboLabel.classList.toggle('losing', !!combo?.lost.length);
    write(comboLabel, message);
    guide.classList.toggle('blocked', !!issue);
    const tip = guide.querySelector('.plot-tip');
    tip.hidden = !issue;
    write(tip, issue || '');
    guide.querySelector('.instructions').hidden = !issue && range.hidden;
    confirm.disabled = !!issue;
  }
  cancel.setAttribute('aria-label', 'Cancel placement');

  function sync(t, project, zoom, hideBubbles, view = t, cameraView) {
    round?.update(Date.now());
    const hidden = hideBubbles || panel.open;
    let boostChanged = false;
    let changed = oldBalance !== state.coins;
    for (const id in state.sites) {
      if (id === 'vault' || bubbles.has(id)) continue;
      const b = pin(id);
      bubbles.set(id, b);
      pins.append(b.el);
      changed = true;
    }
    for (const [id, b] of bubbles) {
      const site = state.sites[id];
      if (!site) {
        b.el.remove();
        bubbles.delete(id);
        changed = true;
        continue;
      }
      if (b.boost !== site.perks.rushHour) {
        b.boost = site.perks.rushHour;
        boostChanged = true;
        changed = true;
      }
      if (b.plot !== site.plot || b.till !== site.till || b.level !== site.level || b.auto !== site.auto) {
        b.plot = site.plot;
        b.till = site.till;
        b.level = site.level;
        b.auto = site.auto;
        changed = true;
      }
    }
    // One tile occupies h / (2 * zoom) CSS pixels. Use the same projected
    // coin size for the hit area and the clock alongside it.
    const scale = Math.min(0.8, (1.12 * innerHeight) / (2 * zoom * 80));
    const rushChanged = rush.sync(project, !!placing, hideBubbles, view, zoom, changed, scale, false) || boostChanged;
    if (rushChanged && page && page !== 'shop' && page !== 'crew') refreshPanel();
    if (rushChanged && placing?.inspect && placing.group.recipe.effect === 'sale')
      inspector.innerHTML = inspectionMarkup(state, placing, company.boost);
    changed ||= rushChanged;
    if (changed && previewRate !== undefined && placing?.combo) {
      Object.assign(placing.combo, projectedIncome(state, placing.id, placing.combo));
      updateDeltas(placing.combo, placing);
    }
    if (changed) numbersDue = true;
    if (t - lastSync > 0.078) {
      updateNumbers(numbersDue);
      lastSync = t;
    }
    const overview = cameraView === 'map' || (!cameraView && zoom >= 23);
    if (zoomedOut !== overview) {
      zoomedOut = overview;
      map.dataset.do = zoomedOut ? 'town' : 'map';
      label(map, zoomedOut ? 'Center on village (H)' : 'Map overview (1)');
    }
    if (hidden && !placing) view = null;
    if (!changed && view === lastView) return;
    lastView = view;
    markerLayer.hidden = !showMarkers(placing);
    if (!markerLayer.hidden) markers.position(project, zoom);
    const w = innerWidth,
      h = innerHeight,
      narrow = w <= 620 || h <= 540;
    if (placing && !changes.hidden && (labels.size || !rowTag.hidden)) {
      // Keep numbers apart without measuring DOM nodes during a drag.
      const occupied = [];
      const active = labels.get(placing.id);
      const ordered = active ? [[placing.id, active], ...[...labels].filter(([id]) => id !== placing.id)] : [...labels];
      if (!active && !rowTag.hidden) ordered.unshift([placing.id, null]);
      for (const [id, tag] of ordered) {
        const moving = id === placing.id;
        const [x, roof] = project(id, moving ? placing : undefined);
        if (tag) {
          tag.hidden = !moving && (x < 0 || x > w || roof < 0 || roof > h);
          if (tag.hidden) continue;
        }
        const hasRow = moving && !rowTag.hidden;
        const half = Math.min(w / 2, Math.max(tag?.half || 0, hasRow ? rowTag.textContent.length * 3.5 + 12 : 0));
        const height = (tag ? tag.lines * 15 + 4 : 0) + (hasRow ? 24 : 0);
        const cx = Math.max(half, Math.min(w - half, x));
        const edge = narrow ? 76 : 96;
        const controls = h <= 480 && w >= 560 ? 95 : 145;
        const limit = h - height - (placing.direct ? 10 : controls);
        const base = Math.max(edge, Math.min(limit, roof - height - 7));
        // Fit against the actual edges of nearby labels, including multi-line ones.
        const nearby = occupied.filter(box => Math.abs(cx - box.x) < half + box.half + 4);
        const free = y => y >= edge && y <= limit && !nearby.some(box =>
          y < box.bottom + 5 && y + height > box.top - 5);
        let top = base;
        if (!free(base)) {
          let distance = Infinity;
          for (const box of nearby) {
            for (const y of [box.top - height - 5, box.bottom + 5]) {
              if (Math.abs(y - base) >= distance || !free(y)) continue;
              distance = Math.abs(y - base);
              top = y;
            }
          }
        }
        occupied.push({ x: cx, top, bottom: top + height, half });
        const at = y => `translate(${Math.round(cx)}px, ${Math.round(y)}px) translateX(-50%)`;
        if (hasRow) rowTag.style.transform = at(top);
        if (tag) tag.style.transform = at(top + (hasRow ? 24 : 0));
      }
    }
    first.hidden = true;
    if (!hidden && !bubbles.size) {
      const [x, y] = project('lot');
      if (x > 0 && x < w && y > (narrow ? 125 : 144) && y < h - 56) {
        const edge = narrow ? 95 : 110;
        first.style.left = Math.min(w - edge, Math.max(edge, x)) + 'px';
        first.style.top = y + 'px';
        first.hidden = false;
      }
    }
    for (const b of bubbles.values()) {
      let show = !hidden && tillFull(state.sites[b.id]);
      if (show) {
        const [x, y] = rush.anchor(project, b.id);
        show = x >= 0 && x <= w && y >= 0 && y <= h;
        if (show) {
          b.x = x;
          b.y = y;
          b.scale = scale;
          b.el.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
        }
      }
      b.el.hidden = !show;
    }
  }
  // Ignore release on the white body and pointer, even over a neighbouring
  // shop. This is a canvas exclusion, so no marker can ever take focus.
  function overCoin(x, y) {
    if (hud.hidden) return false;
    for (const b of bubbles.values()) {
      if (b.el.hidden) continue;
      const dx = Math.abs(x - b.x) / b.scale,
        dy = (y - b.y) / b.scale;
      if (dy >= -74 && dy <= 14 && dx <= (dy < 0 ? 40 : 14 - dy)) return true;
    }
    return false;
  }
  function panState(enabled) {
    pan.setAttribute('aria-pressed', String(enabled));
  }
  panState(true);
  checkSave();
  function quiet() {
    return !numbersDue && !panel.open;
  }
  return {
    ready,
    open,
    play,
    close,
    overCoin,
    tapBuilding,
    notify,
    moveNotice,
    discovery,
    otherWindow,
    checkSave,
    sync,
    placement,
    rangeBounds: () => (inspector.hidden ? guide : inspector).getBoundingClientRect(),
    panState,
    quiet,
    fillPortraits(draw) {
      if (portraits?.length && panel.open) draw(portraits);
      portraits = null;
    },
    busy: () => panel.open,
    inRush: () => !!round,
  };
}
