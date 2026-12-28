import { catalog, ids, capacity, shops, output, totals } from './economy.js';
import { icon } from './art.js';
import { interfaceMarkup, panelMarkup, amount } from './panels.js';

function write(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
const fraction = (f) => `scaleX(${f.toFixed(4)})`;
const coin = icon('coin');

export function villageUI(company, sheet, actions) {
  const { state } = company;
  const hud = document.querySelector('#hud'),
    panel = document.querySelector('#panel');
  const toast = document.querySelector('#notice');
  hud.innerHTML = interfaceMarkup();
  const style = document.createElement('style');
  style.textContent = `.sprite{background-image:url(${sheet});background-size:${100 * ids.length}% 300%}`;
  document.head.append(style);
  const get = (selector) => hud.querySelector(selector);
  const wallet = get('.wallet'),
    rate = get('#rate'),
    money = get('.money'),
    limit = get('.limit'),
    bar = get('.meter i');
  const shopBadge = get('.badge'),
    pan = get('[data-do="pan"]'),
    map = get('[data-do="map"]');
  const guide = get('#placement'),
    hint = get('.hint');
  const confirm = get('[data-do="confirm"]'),
    cancel = get('[data-do="cancel"]');
  const bubbles = new Map(ids.map((id) => [id, get(`.bubble[data-id="${id}"]`)]));
  let page = null,
    back = null,
    count = 1,
    noticeTimer,
    lastSync = -1,
    shownCost = -1,
    zoomedOut = false;
  let shownEarnings = null,
    oldBalance = state.coins;
  let lastBank = state.coins;
  const cycle = new Map();
  const incomeTags = new Map();
  let undo = null;
  function notify(message, reverse) {
    clearTimeout(noticeTimer);
    undo = reverse;
    (panel.open ? panel : document.body).append(toast);
    toast.textContent = message;
    if (reverse) {
      const b = document.createElement('button');
      b.dataset.do = 'undo';
      b.textContent = 'Undo';
      toast.append(b);
    }
    toast.hidden = false;
    toast.animate(
      [
        { opacity: 0, transform: 'translate(-50%, 5px)' },
        { opacity: 1, transform: 'translate(-50%, 0)' },
      ],
      { duration: 170 },
    );
    noticeTimer = setTimeout(
      () => {
        toast.hidden = true;
        undo = null;
      },
      reverse ? 4500 : 2300,
    );
  }
  function hideToast() {
    toast.hidden = true;
    undo = null;
  }
  function fly(source) {
    const to = (panel.open ? panel.querySelector('.budget') : wallet).getBoundingClientRect();
    for (let i = 0; i < 4; i++) {
      const e = document.createElement('span');
      e.className = 'flying';
      e.innerHTML = coin;
      const x = source.left + source.width / 2 - 15,
        y = source.top + source.height / 2 - 15;
      e.style.left = x + 'px';
      e.style.top = y + 'px';
      (panel.open ? panel : document.body).append(e);
      e.animate(
        [
          { opacity: 0, transform: 'scale(.35)' },
          {
            opacity: 1,
            transform: `translate(${Math.sin(i * 7) * 43}px,${-38 - 14 * (i % 3)}px) scale(1.2)`,
            offset: 0.36,
          },
          {
            opacity: 1,
            transform: `translate(${to.x + to.width * 0.5 - x - 14}px,${to.y + to.height * 0.5 - y - 14}px) scale(.54)`,
          },
        ],
        { delay: i * 59, duration: 640, easing: 'ease-in', fill: 'both' },
      ).onfinish = () => e.remove();
    }
  }
  function refreshPanel() {
    if (!page) return;
    const scroll = panel.querySelector('.pages')?.scrollTop || 0;
    const focus = document.activeElement?.dataset;
    const previous = panel.querySelector('.board');
    if (previous) previous.remove();
    panel.insertAdjacentHTML('afterbegin', panelMarkup(state, page, back, count));
    panel.querySelector('.pages').scrollTop = scroll;
    shownEarnings = null;
    if (focus?.do) {
      const matching = [...panel.querySelectorAll('button')].find(
        ({ dataset: d }) => d.do === focus.do && d.id === focus.id && d.n === focus.n,
      );
      matching?.focus({ preventScroll: true });
    }
    updateNumbers();
  }
  function close() {
    if (!page) return;
    hideToast();
    panel.close();
    document.body.append(toast);
    panel.replaceChildren();
    page = null;
    lastSync = -1;
  }
  function open(id, from = null) {
    actions.stop();
    if (!id || (state.sites[id] && !state.sites[id].plot)) id = 'shop';
    page = id;
    back = from;
    count = 1;
    hideToast();
    refreshPanel();
    if (!panel.open) {
      panel.querySelector('.board').classList.add('enter');
      panel.showModal();
    }
    panel.querySelector('.pages').scrollTop = 0;
    panel.querySelector('[data-do="close"]').focus({ preventScroll: true });
  }

  function updateNumbers() {
    const total = totals(state),
      max = capacity(state),
      cash = state.coins,
      full = cash >= max;
    write(money, amount(cash));
    write(limit, full ? 'Full' : '/ ' + amount(max));
    write(rate, '+' + amount(total.rate) + '/s');
    const description = `${amount(cash)} of ${amount(max)} coins · Open Town Hall`;
    if (wallet.title !== description) wallet.title = description;
    bar.style.transform = fraction(cash / max);
    wallet.classList.toggle('full', full);
    if (cash > oldBalance) {
      wallet
        .querySelector('.coin')
        .animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.18) rotate(-14deg)' }, { transform: 'scale(1)' }],
          { duration: 360 },
        );
    }
    oldBalance = cash;
    const available = ids.filter((id) => !state.sites[id].plot).length;
    shopBadge.hidden = available === 0;
    write(shopBadge, String(available));
    if (!page) return;
    write(panel.querySelector('.money'), amount(cash));
    for (const el of panel.querySelectorAll('[data-price]')) {
      el.classList.toggle('short', Number(el.dataset.price) > cash);
      el.title = Number(el.dataset.price) > cash ? `Need ${amount(el.dataset.price - cash)} more coins` : '';
    }
    const site = state.sites[page];
    if (!site) return;
    const isVault = page === 'vault';
    const meter = panel.querySelector('.progress');
    if (isVault) {
      write(panel.querySelector('#stored'), amount(cash));
      meter.querySelector('i').style.transform = fraction(cash / max);
      const line = panel.querySelector('.auto-value');
      const stateText = full
        ? `${amount(total.ready)} coins waiting`
        : `${amount(total.bankedRate)} / sec auto-collected`;
      if (line.dataset.value !== stateText) {
        line.dataset.value = stateText;
        line.innerHTML = icon(full ? 'clock' : 'trend') + stateText;
      }
    } else {
      const period = catalog[page].cycle * 1000;
      meter.querySelector('i').style.transform = fraction(site.elapsed / period);
      write(meter.querySelector('span'), ((period - site.elapsed) / 1000).toFixed(1) + 's');
    }
    const pending = isVault ? total.ready : site.till;
    const take = panel.querySelector('[data-do="collect"]');
    const text = full
      ? isVault
        ? 'Treasury full'
        : 'Expand treasury'
      : pending
        ? `Collect${isVault ? ' all' : ''} ${amount(Math.min(pending, max - cash))} ${coin}`
        : site.auto
          ? 'Auto-collecting'
          : isVault
            ? 'All collected'
            : 'Producing…';
    if (shownEarnings !== text) {
      take.innerHTML = text;
      take.disabled = full ? isVault : !pending;
      shownEarnings = text;
    }
    take.title = pending ? `${amount(pending)} coins waiting` : '';
  }
  function change(action, id, data, source) {
    const site = state.sites[id],
      spec = catalog[id];
    const box = source?.getBoundingClientRect();
    const result = company.purchase(action, id, data);
    if (result === null) {
      otherWindow();
      return;
    }
    if (!result) {
      if (action === 'name') return notify('Give your building a name');
      const price = Number(source?.dataset.price);
      if (price > state.coins) {
        if (price > capacity(state)) return notify('Expand your treasury first');
        return notify(`You need ${amount(price - state.coins)} more coins`);
      }
      if (action === 'collect') return notify('Check your treasury capacity');
      return notify('That action is unavailable');
    }
    if (action === 'pack') {
      close();
      notify(`${site.name} packed. Place it again in the shop.`);
      return;
    }
    if (action === 'invest') actions.land(id);
    if (action === 'collect') {
      fly(box);
      notify(`+${amount(result)} coins`);
    } else {
      refreshPanel();
      const success = {
        name: 'Name saved',
        invest: `${site.name} reached level ${site.level}`,
        hire: `${spec.manager} is collecting for you`,
        toggle: site.auto ? 'Auto-collection resumed' : 'Auto-collection paused',
      };
      notify(success[action]);
    }
    updateNumbers();
    if (!company.canSave()) notify('Progress is temporary in this browser');
  }
  function otherWindow() {
    close();
    actions.cancel();
    notify('Village updated in another tab');
  }
  company.onUpdate(otherWindow);

  function interact(event) {
    if (event.target === panel) {
      close();
      return;
    }
    const button =
      event.target.closest('button[data-do]') || event.target.closest('.product')?.querySelector('button');
    if (!button) return;
    const { do: cmd, id, n } = button.dataset;
    const price = Number(button.dataset.price);
    if (price > state.coins) {
      if (price > capacity(state)) return notify('Expand your treasury first');
      return notify(`You need ${amount(price - state.coins)} more coins`);
    }
    switch (cmd) {
      case 'tab':
        return open(id);
      case 'open':
        return open(id, page === 'shop' && id !== 'vault' ? 'shop' : null);
      case 'close':
        return close();
      case 'back':
        return open(back);
      case 'edit': {
        panel.querySelector('#name-line').hidden = true;
        panel.querySelector('form').hidden = false;
        panel.querySelector('input').select();
        return;
      }
      case 'count':
        count = Number(n);
        return refreshPanel();
      case 'invest':
        return change(cmd, id, count, button);
      case 'collect':
        if (state.coins === capacity(state)) return open('vault', page);
        return change(cmd, id, null, button);
      case 'hire':
      case 'toggle':
      case 'pack':
        return change(cmd, id, null, button);
      case 'move':
      case 'build':
        close();
        return actions.start(id);
      case 'follow':
        close();
        return actions.view(catalog[id].manager.toLowerCase());
      case 'locate':
        close();
        return actions.view(id);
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
  panel.addEventListener('submit', (e) => {
    e.preventDefault();
    change('name', page, panel.querySelector('input').value);
  });
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (panel.querySelector('form:not([hidden])')) return refreshPanel();
    close();
  });
  function placement(preview, issue, direct) {
    const active = !!preview;
    hud.classList.toggle('placing', active);
    guide.hidden = !active;
    if (!active) {
      shownCost = -1;
      return;
    }
    const { id } = preview,
      site = state.sites[id],
      spec = catalog[id];
    const cost = site.owned ? 0 : spec.price;
    guide.classList.toggle('direct', direct);
    guide.classList.toggle('blocked', !!issue);
    write(
      guide.querySelector('.instructions'),
      issue || (direct ? 'Release to place' : 'Tap a plot or drag the building'),
    );
    write(guide.querySelector('b'), site.name);
    write(hint, `${spec.size} × ${spec.size} tiles`);
    confirm.disabled = !!issue;
    if (cost !== shownCost)
      confirm.innerHTML = cost ? `Build ${amount(cost)} ${coin}` : `${icon('check')} Place`;
    shownCost = cost;
    cancel.setAttribute('aria-label', 'Cancel placement');
  }
  // A short receipt follows the producing building even as the camera moves.
  function receipts(t, project, hidden) {
    let paid = state.coins - lastBank;
    lastBank = state.coins;
    for (const id of shops) {
      const site = state.sites[id];
      if (!hidden && paid > 0 && site.plot && site.auto && site.elapsed < cycle.get(id)) {
        const value = Math.min(paid, output(id, site.level));
        paid -= value;
        const el = document.createElement('span');
        el.className = 'receipt';
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML = '+' + amount(value) + ' ' + coin;
        hud.append(el);
        incomeTags.set(id, { el, t });
      }
      cycle.set(id, site.elapsed);
    }
    for (const [id, tag] of incomeTags) {
      const elapsed = t - tag.t;
      if (elapsed > 1.24 || hidden || !state.sites[id].plot) {
        tag.el.remove();
        incomeTags.delete(id);
        continue;
      }
      const [x, y] = project(id);
      tag.el.style.transform = `translate(${Math.round(x)}px,${Math.round(y - 22 * elapsed)}px)`;
    }
  }
  function sync(t, project, zoom, hideBubbles) {
    receipts(t, project, hideBubbles || page || zoom > 19);
    if (t - lastSync > 0.078) {
      updateNumbers();
      lastSync = t;
    }
    if (zoomedOut !== zoom >= 23) {
      zoomedOut = zoom >= 23;
      map.innerHTML = icon(zoomedOut ? 'home' : 'map');
      map.dataset.do = zoomedOut ? 'town' : 'map';
      map.title = zoomedOut ? 'Center on village (H)' : 'Map overview (1)';
      map.setAttribute('aria-label', map.title);
    }
    const used = [];
    const narrow = innerWidth <= 620 || innerHeight <= 540;
    const topSafe = narrow ? 62 : 87;
    const bottomSafe = narrow ? 92 : 119;
    for (const [id, el] of bubbles) {
      const site = state.sites[id],
        vault = id === 'vault',
        full = state.coins === capacity(state);
      let show = !hideBubbles && !page && site.plot && (vault ? full : site.till > 0 && !full);
      if (show) {
        const [x, y] = project(id);
        const scale = Math.min(1, Math.max(0.63, 12 / zoom));
        show =
          x >= 31 * scale &&
          x <= innerWidth - 31 * scale &&
          y > 60 * scale &&
          y < innerHeight - 6 &&
          (y > topSafe + 56 * scale || (x > (narrow ? 168 : 218) && x < innerWidth - (narrow ? 176 : 224))) &&
          (y < innerHeight - bottomSafe || (x > (narrow ? 95 : 126) && x < innerWidth - (narrow ? 95 : 126))) &&
          (y < innerHeight - 77 || Math.abs(x - innerWidth / 2) > 122) &&
          !used.some(([u, v]) => Math.abs(x - u) < 59 * scale && Math.abs(y - v) < 63 * scale);
        if (show) {
          used.push([x, y]);
          const transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0) scale(${scale})`;
          if (el.dataset.position !== transform) {
            el.dataset.position = transform;
            el.style.transform = transform;
          }
          const title = vault
            ? 'Treasury full · Open Town Hall'
            : `${site.name} · Collect ${amount(site.till)} coins`;
          if (el.title !== title) {
            el.title = title;
            el.setAttribute('aria-label', title);
          }
        }
      }
      if (el.hidden === !!show) el.hidden = !show;
    }
  }
  function panState(enabled) {
    pan.setAttribute('aria-pressed', String(enabled));
    pan.title = enabled ? 'Lock camera panning' : 'Enable camera panning';
  }
  panState(true);
  if (!company.canSave()) notify('Progress is temporary in this browser');
  return { open, close, notify, sync, placement, panState, busy: () => panel.open };
}
