import { catalog, ids, capacity, output, totals } from './economy.js';
import { icon } from './art.js';
import { interfaceMarkup, panelMarkup, amount } from './panels.js';

function write(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
const fraction = (f) => `scaleX(${f.toFixed(4)})`;
const coin = icon('coin');
function label(el, text) {
  el.title = text;
  el.setAttribute('aria-label', text);
}

export function villageUI(company, sheet, actions) {
  const { state } = company;
  const getDoc = (sel) => document.querySelector(sel),
    create = (tag) => document.createElement(tag);
  const hud = getDoc('#hud'),
    panel = getDoc('#panel');
  const toast = getDoc('#notice');
  hud.innerHTML = interfaceMarkup();
  const ready = sheet.then((url) => {
    const style = create('style');
    style.textContent = `.sprite{background-image:url(${url});background-size:${100 * ids.length}% 300%}`;
    document.head.append(style);
  });
  const get = (selector) => hud.querySelector(selector);
  const find = (selector) => panel.querySelector(selector);
  const [wallet, rate, money, limit, bar, shopBadge, guide, hint] = [
    '.wallet',
    '#rate',
    '.money',
    '.limit',
    '.meter i',
    '.badge',
    '#placement',
    '.hint',
  ].map(get);
  const [pan, map, confirm, cancel] = ['pan', 'map', 'confirm', 'cancel'].map((id) =>
    get(`[data-do="${id}"]`),
  );
  const bubbles = ids.map((id) => ({ id, el: get(`.bubble[data-id="${id}"]`), shown: false }));
  const amountText = get('.wallet .money span');
  const columns = Array.from({ length: 7 }, () => {
    const col = create('i');
    col.setAttribute('aria-hidden', 'true');
    money.append(col);
    return col;
  });
  function showBalance(value, ceiling) {
    const title = `${value} of ${ceiling} coins · Open Town Hall`;
    if (wallet.title === title) return;
    wallet.title = title;
    wallet.setAttribute('aria-label', `Open treasury, ${value} of ${ceiling} coins`);
    write(amountText, value);
    // Bay Display advances in thousandths of an em, in the same order as the CSS strip.
    const glyphs = '0123456789.,MB';
    const widths = [639, 406, 525, 528, 598, 524, 575, 500, 570, 565, 229, 305, 907, 594];
    let x = 0;
    for (const [i, col] of columns.entries()) {
      const j = glyphs.indexOf(value[i]);
      col.style.transform = j < 0 ? 'scale(0)' : `translate(${x / 1000}em,${-2 * j}em)`;
      if (j >= 0) x += widths[j];
    }
    // The desktop counter has 122 px for both labels after padding and gap.
    // When the rail needs to expand, use the regular typeset amount.
    let y = 761; // slash and space
    for (const c of ceiling) y += widths[glyphs.indexOf(c)];
    // Keep the real label if a saved balance includes a sign or an unfamiliar suffix.
    money.classList.toggle('compact', value.length <= columns.length && /^[0-9.,MB]+$/.test(value) && 23 * x + 15 * y <= 122000);
  }
  let page = null,
    back = null,
    count = 1,
    noticeTimer,
    lastSync = -1,
    placing,
    zoomedOut = false;
  let oldBalance = state.coins;
  let lastBank = oldBalance,
    lastTick = state.time,
    numbersDue = true,
    lastView,
    fill,
    seconds;
  // After browser suspension only a visible phase wrap signals a receipt.
  document.addEventListener('visibilitychange', () => {
    lastTick = null;
  });
  let undo = null;
  function notify(message, reverse) {
    clearTimeout(noticeTimer);
    undo = reverse;
    (panel.open ? panel : document.body).append(toast);
    toast.textContent = message;
    if (reverse) {
      const b = create('button');
      b.dataset.do = 'undo';
      b.textContent = 'Undo';
      toast.append(b);
    }
    toast.hidden = false;
    toast.animate({ opacity: [0, 1], transform: ['translate(-50%, 5px)', 'translate(-50%, 0)'] }, 170);
    noticeTimer = setTimeout(hideToast, reverse ? 4500 : 2300);
  }
  function hideToast() {
    toast.hidden = true;
    undo = null;
  }
  function span(parent, css, html) {
    const el = create('span');
    el.className = css;
    el.innerHTML = html;
    parent.append(el);
    return el;
  }
  // Keep one real, noninteractive label per automated site. Its usual
  // payment stays typeset between cycles, including while offscreen.
  function receipt(b, value) {
    if (b.value === value) return;
    const text = '+' + amount(value) + ' ' + coin;
    if (b.tag) b.tag.innerHTML = text;
    else {
      b.tag = span(hud, 'receipt', text);
      b.tag.setAttribute('aria-hidden', 'true');
    }
    b.value = value;
  }
  function fly(button) {
    const source = button.getBoundingClientRect(),
      to = find('.budget').getBoundingClientRect();
    const x = source.left + source.width / 2 - 15,
      y = source.top + source.height / 2 - 15;
    for (let i = 0; i < 4; i++) {
      const e = span(panel, 'flying', coin);
      e.style.left = x + 'px';
      e.style.top = y + 'px';
      e.animate(
        {
          offset: [0, 0.36, 1],
          opacity: [0, 1, 1],
          transform: [
            'scale(.35)',
            `translate(${Math.sin(i * 7) * 43}px,${-38 - 14 * (i % 3)}px) scale(1.2)`,
            `translate(${to.x + to.width * 0.5 - x - 14}px,${to.y + to.height * 0.5 - y - 14}px) scale(.54)`,
          ],
        },
        { delay: i * 59, duration: 640, easing: 'ease-in', fill: 'both' },
      ).onfinish = () => e.remove();
    }
  }
  function refreshPanel() {
    if (!page) return;
    const scroll = find('.pages')?.scrollTop || 0;
    const focus = document.activeElement?.dataset;
    find('.board')?.remove();
    panel.insertAdjacentHTML('afterbegin', panelMarkup(state, page, back, count));
    find('.pages').scrollTop = scroll;
    fill = find('.progress i');
    seconds = find('.progress span');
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
    page = fill = seconds = null;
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
      find('.board').classList.add('enter');
      panel.showModal();
    }
    find('.pages').scrollTop = 0;
    find('[data-do="close"]').focus({ preventScroll: true });
  }

  function updateNumbers(changed = true) {
    const site = state.sites[page];
    if (seconds) {
      const period = catalog[page].cycle * 1000;
      fill.style.transform = fraction(site.elapsed / period);
      write(seconds, ((period - site.elapsed) / 1000).toFixed(1) + 's');
    }
    if (!changed) return;
    numbersDue = false;
    const total = totals(state),
      max = capacity(state),
      cash = state.coins,
      balance = amount(cash),
      ceiling = amount(max),
      full = cash >= max;
    showBalance(balance, ceiling);
    write(limit, full ? 'Full' : '/ ' + ceiling);
    write(rate, '+' + amount(total.rate) + '/s');
    bar.style.transform = fraction(cash / max);
    wallet.classList.toggle('full', full);
    if (cash > oldBalance) {
      wallet
        .querySelector('.coin')
        .animate({ transform: ['scale(1)', 'scale(1.18) rotate(-14deg)', 'scale(1)'] }, 360);
    }
    oldBalance = cash;
    const available = ids.filter((id) => !state.sites[id].plot).length;
    shopBadge.hidden = available === 0;
    write(shopBadge, String(available));
    if (!page) return;
    write(find('.money'), balance);
    for (const el of panel.querySelectorAll('[data-price]')) {
      const short = el.dataset.price - cash;
      el.classList.toggle('short', short > 0);
      el.title = short > 0 ? `Need ${amount(short)} more coins` : '';
    }
    if (!site) return;
    const isVault = page === 'vault';
    if (isVault) {
      write(find('#stored'), balance);
      fill.style.transform = fraction(cash / max);
      const line = find('.auto-value');
      const stateText = full
        ? `${amount(total.ready)} coins waiting`
        : `${amount(total.bankedRate)} / sec auto-collected`;
      if (line.textContent !== stateText) line.innerHTML = icon(full ? 'clock' : 'trend') + stateText;
    }
    const pending = isVault ? total.ready : site.till;
    const take = find('[data-do="collect"]');
    take.innerHTML = full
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
    take.disabled = full ? isVault : !pending;
    take.title = pending ? `${amount(pending)} coins waiting` : '';
  }
  function change(action, id, data, source) {
    const site = state.sites[id],
      spec = catalog[id];
    const result = company.purchase(action, id, data);
    if (result === null) return otherWindow();
    if (!result) {
      if (action === 'name') return notify('Give your building a name');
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
      fly(source);
      updateNumbers();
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
    checkSave();
  }
  function otherWindow() {
    close();
    actions.cancel();
    notify('Village updated in another tab');
  }
  company.onUpdate(otherWindow);

  function interact(event) {
    if (event.target === panel) return close();
    const button =
      event.target.closest('button[data-do]') || event.target.closest('.product')?.querySelector('button');
    if (!button) return;
    const { do: cmd, id, n } = button.dataset;
    const price = button.dataset.price;
    if (price > state.coins)
      return notify(
        price > capacity(state)
          ? 'Expand your treasury first'
          : `You need ${amount(price - state.coins)} more coins`,
      );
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
        find('#name-line').hidden = true;
        find('form').hidden = false;
        find('input').select();
        return;
      }
      case 'count':
        count = Number(n);
        return refreshPanel();
      case 'invest':
      case 'collect':
      case 'hire':
      case 'toggle':
      case 'pack':
        if (cmd === 'collect' && state.coins === capacity(state)) return open('vault', page);
        return change(cmd, id, cmd === 'invest' ? count : null, button);
      case 'move':
      case 'build':
        close();
        return actions.start(id);
      case 'follow':
      case 'locate':
        close();
        return actions.view(cmd === 'follow' ? catalog[id].manager.toLowerCase() : id);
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
    change('name', page, find('input').value);
  });
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (find('form:not([hidden])')) return refreshPanel();
    close();
  });
  function placement(preview, issue, direct) {
    if (placing !== preview) {
      placing = preview;
      hud.classList.toggle('placing', !!preview);
      guide.hidden = !preview;
      if (preview) {
        const { id } = preview,
          site = state.sites[id],
          { size, price } = catalog[id];
        guide.classList.toggle('direct', direct);
        write(guide.querySelector('b'), site.name);
        write(hint, `${size} × ${size} tiles`);
        confirm.innerHTML = site.owned ? `${icon('check')} Place` : `Build ${amount(price)} ${coin}`;
      }
    }
    if (!preview) return;
    guide.classList.toggle('blocked', !!issue);
    write(
      guide.querySelector('.instructions'),
      issue || (direct ? 'Release to place' : 'Tap a plot or drag the building'),
    );
    confirm.disabled = !!issue;
  }
  cancel.setAttribute('aria-label', 'Cancel placement');
  // Plot arrays are replaced on moves and on a save arriving from another tab.
  // Only receipts and the open production meter advance between payouts.
  function sync(t, project, zoom, hideBubbles, view = t) {
    const hidden = hideBubbles || !!page,
      hideReceipts = hidden || zoom > 19;
    let paid = state.coins - lastBank,
      changed = paid !== 0;
    lastBank = state.coins;
    for (const b of bubbles) {
      const { id } = b,
        site = state.sites[id];
      if (site.auto && site.plot && b.level !== site.level) {
        b.level = site.level;
        receipt(b, output(id, site.level));
      }
      const moved = b.plot !== site.plot;
      if (moved || b.till !== site.till || b.name !== site.name) {
        b.plot = site.plot;
        b.till = site.till;
        b.name = site.name;
        changed = true;
        if (b.till || id === 'vault')
          label(
            b.el,
            b.till ? `${b.name} · Collect ${amount(b.till)} coins` : 'Treasury full · Open Town Hall',
          );
      }
      // A dry view can skip a whole batch. For a moved or restored plot
      // the previous clock no longer measures this site's production.
      if (
        !hideReceipts &&
        paid > 0 &&
        site.plot &&
        site.auto &&
        site.elapsed < b.elapsed + (moved || lastTick == null ? 0 : state.time - lastTick)
      ) {
        const value = Math.min(paid, output(id, site.level));
        paid -= value;
        receipt(b, value);
        if (b.start != null)
          for (const animation of b.tag.getAnimations()) animation.currentTime = 0;
        b.tag.dataset.live = '';
        b.start = t;
      }
      b.elapsed = site.elapsed;
      if (b.start != null) {
        const age = t - b.start;
        if (age > 1.24 || hideReceipts || !site.plot) {
          delete b.tag.dataset.live;
          b.start = null;
        } else {
          if (changed || lastView !== view) {
            const [x, y] = project(id);
            // A quick pan can reveal a receipt before its fade finishes.
            b.away = x < -120 || y < -100 || x > innerWidth + 120 || y > innerHeight + 135;
            b.left = Math.round(x);
            b.top = y;
            b.row = null;
          }
          const row = Math.round(b.top - 22 * age);
          if (row !== b.row) {
            b.tag.style.transform = `translate(${b.left}px,${row}px)`;
            b.row = row;
          }
        }
      }
    }
    lastTick = state.time;
    if (changed) numbersDue = true;
    if (t - lastSync > 0.078) {
      updateNumbers(numbersDue);
      lastSync = t;
    }
    if (zoomedOut !== zoom >= 23) {
      zoomedOut = zoom >= 23;
      map.dataset.do = zoomedOut ? 'town' : 'map';
      label(map, zoomedOut ? 'Center on village (H)' : 'Map overview (1)');
    }
    if (hidden) view = null;
    if (!changed && view === lastView) return;
    lastView = view;
    const w = innerWidth,
      h = innerHeight,
      narrow = w <= 620 || h <= 540,
      scale = Math.min(1, Math.max(0.63, 12 / zoom)),
      full = state.coins === capacity(state);
    for (const b of bubbles) {
      const { id, el } = b,
        vault = id === 'vault';
      let show = !hidden && !!b.plot && (vault ? full : b.till > 0 && !full);
      if (show) {
        const [x, y] = project(id);
        show =
          x >= 31 * scale &&
          x <= w - 31 * scale &&
          y > 60 * scale &&
          y < h - 6 &&
          (y > (narrow ? 62 : 87) + 56 * scale ||
            (x > (narrow ? 168 : 218) && x < w - (narrow ? 176 : 224))) &&
          (y < h - (narrow ? 92 : 119) || (x > (narrow ? 95 : 126) && x < w - (narrow ? 95 : 126))) &&
          (y < h - 77 || Math.abs(x - w / 2) > 122);
        for (const other of bubbles) {
          if (other === b || !show) break;
          if (other.shown && Math.abs(x - other.x) < 59 * scale && Math.abs(y - other.y) < 63 * scale)
            show = false;
        }
        if (show) {
          const px = Math.round(x),
            py = Math.round(y);
          if (px !== Math.round(b.x) || py !== Math.round(b.y) || b.scale !== scale) {
            el.style.transform = `translate3d(${px}px,${py}px,0) scale(${scale})`;
            b.scale = scale;
          }
          b.x = x;
          b.y = y;
        }
      }
      if (b.shown !== show) el.hidden = !(b.shown = show);
    }
  }
  function panState(enabled) {
    pan.setAttribute('aria-pressed', String(enabled));
    pan.title = enabled ? 'Lock camera panning' : 'Enable camera panning';
  }
  panState(true);
  function checkSave() {
    if (!company.canSave()) notify('Progress is temporary in this browser');
  }
  checkSave();
  const quiet = () => !numbersDue && !panel.open && !bubbles.some((b) => b.start != null && !b.away);
  return { ready, open, close, notify, sync, placement, panState, quiet, busy: () => panel.open };
}
