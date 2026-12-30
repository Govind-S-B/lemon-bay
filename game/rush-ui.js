import { icon } from './art.js';
import { combos, tillFull } from './economy.js';
import { offer, visitAge, OPEN, LAST_CALL, RUSH_TIME, RUSH_FACTOR } from './rush.js';

// Reuse the cream collection pointer, but give the clock a red enamel
// case and a raised alarm mark to distinguish it from a speed combo.
export const alarm = `<svg class="alarm" aria-hidden="true" viewBox="0 0 64 64" stroke="#482529" stroke-width="3" stroke-linejoin="round">
  <path fill="#e8522b" d="M6 25C-3 14 10 1 22 8Zm31-18c7-8 21 4 16 12Z"/>
  <path stroke-width="5" stroke-linecap="round" d="m14 50-4 6m29-5 5 5"/>
  <circle cx="27" cy="33" r="23" fill="#ec582c"/>
  <circle cx="27" cy="33" r="18" fill="#fff3c6"/>
  <path d="M27 21v12l-8 6" stroke-linecap="round" stroke-width="4" fill="none"/>
  <circle cx="27" cy="33" r="2" fill="#40232a"/>
  <path d="M45 36 44 17q0-6 6-6h6q6 0 5 6l-5 20q-1 4-6 3t-5-4Z" fill="#ffd139"/>
  <circle fill="#ffcf21" cx="49" cy="50" r="7"/>
  <path stroke="#fff8bc" d="m49 23 .2-6h5" stroke-linecap="round" fill="none"/>
</svg>`;
export const bolt = `<svg class="bolt" aria-hidden="true" viewBox="0 0 28 38"><path d="M12 2h14L16 15h9L6 36l5-15H2Z" fill="#ffe446" stroke="#543125" stroke-width="2" stroke-linejoin="round"/></svg>`;
export const clockText = (ms) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};

export function rushCard(state, id) {
  if (offer(state) !== id) return '';
  return `<button class="rush-card" data-do="rush" data-id="${id}">${alarm}
    <span><b>Play Rush Hour</b><small>Win at least ${RUSH_FACTOR}× sales for ${RUSH_TIME / 60000} minutes</small></span>
    <time data-rush-offer>${clockText(LAST_CALL - visitAge(state))}</time>${icon('arrow')}</button>`;
}

// Centre the two markers on the roof, keeping six pixels between their
// edges. Move the pair as one to fit a clock or a wider reward badge.
export function clockPosition({ width, height, buttons }, x, y, size, side, boost) {
  const half = (boost ? 32 : 25) * size;
  const spread = side ? side + 3 : 0;
  const margin = half + spread + 7;
  const middle = Math.max(margin, Math.min(width - margin, x));
  const center = middle + spread;
  if (Math.abs(middle - x) >= 35) return null;

  let top = 8,
    bottom = height - 8;
  for (const button of buttons) {
    if (button.right + 6 < center - half || button.left - 6 > center + half) continue;
    if (button.top < height / 2) top = Math.max(top, button.bottom + 8);
    else bottom = Math.min(bottom, button.top - 8);
  }
  const pinY = Math.max(y, top + (boost ? 49 : 62) * size);
  // On narrow screens a focused tower can extend behind the wallet.
  const focused = Math.abs(x - width / 2) < width * 0.12 && y > height * 0.14;
  if (pinY >= bottom || (pinY - y >= 26 && !focused)) return null;
  return { x: center, y: pinY, shift: side ? middle - x - half - 3 : 0 };
}

export function rushPins(hud, panel, state, numeric) {
  hud.insertAdjacentHTML(
    'beforeend',
    `
    <button id="rush-pin" class="rush-pin" hidden>
      <span class="rush-clock">${alarm}</span><span class="rush-win">${bolt}<span></span></span>
      <time></time>
    </button>
    <button id="rush-guide" hidden>${alarm}<span><b></b><small></small></span>${icon('focus')}</button>
    <span class="sr" role="status" id="rush-note"></span>`,
  );
  const pin = hud.querySelector('#rush-pin'),
    guide = hud.querySelector('#rush-guide');
  const markers = new Map();
  let phase, id, name, revision, wasHidden, wasFollowing, hadIcons, lastSites;
  let loaded, bounds;
  const load = () =>
    (loaded ??= import('./arcade/play.js').catch((e) => {
      loaded = null;
      throw e;
    }));
  function sync(project, blocked, following, view, zoom, dirty, coinScale, showIcons = true) {
    const r = state.rush;
    if (!r && !phase && !markers.size) return false;
    const age = visitAge(state);
    const live = offer(state);
    const shop = state.sites[r?.shop];
    const arriving = age < OPEN;
    const mode = live ? 'play' : arriving ? 'arrive' : '';
    let change = phase !== mode || id !== r?.shop || name !== shop?.name || lastSites !== state.sites;
    if (change) {
      phase = mode;
      id = r?.shop;
      name = shop?.name;
      lastSites = state.sites;
      const note = hud.querySelector('#rush-note');
      note.textContent = live
        ? 'Rush Hour at ' + name + '. Tap the clock to play.'
        : arriving
          ? 'Visitors arriving. Follow the coach.'
          : '';
      if (phase) {
        guide.querySelector('b').textContent = arriving ? 'Visitors arriving' : 'Rush Hour';
        guide.querySelector('small').textContent = arriving ? 'Follow the coach' : name;
        guide.dataset.do = 'rush-locate';
        guide.dataset.id = arriving ? 'coach' : id;
        guide.setAttribute('aria-label', arriving ? note.textContent : 'Find ' + name + ' · Rush Hour');
        load().catch(() => {});
      }
    }

    // A new offer takes priority over a boost on the same roof. Other
    // shops keep their own badges and independent countdowns.
    for (const [key, marker] of markers) {
      const boost = key === live ? null : state.sites[key]?.perks.rushHour;
      if (marker.boost !== boost || (marker.el === pin) !== (key === id)) {
        if (marker.el === pin) pin.hidden = true;
        else marker.el.remove();
        markers.delete(key);
        change = true;
      }
    }
    if (change || dirty) {
      for (const key in state.sites) {
        const site = state.sites[key];
        const boost = key === live ? null : site.perks?.rushHour;
        if ((!boost && key !== live) || markers.has(key)) continue;
        const el = key === id ? pin : pin.cloneNode(true);
        if (el !== pin) {
          el.removeAttribute('id');
          hud.append(el);
        }
        el.dataset.do = boost ? 'open' : 'rush';
        el.dataset.id = key;
        el.classList.toggle('serving', !!boost);
        if (boost) el.querySelector('.rush-win span').textContent = boost.factor + '×';
        el.setAttribute(
          'aria-label',
          boost ? site.name + ' · ' + boost.factor + '× sales' : 'Play Rush Hour at ' + site.name,
        );
        markers.set(key, { el, boost, timer: el.querySelector('time'), shift: 0 });
        change = true;
      }
    }
    for (const marker of markers.values()) {
      const left = marker.boost ? marker.boost.until - state.time : LAST_CALL - age;
      const second = Math.ceil(left / 1000);
      if (marker.second !== second) {
        marker.second = second;
        marker.timer.textContent = clockText(left);
        if (panel.open && !marker.boost) {
          const detail = panel.querySelector('[data-rush-offer]');
          if (detail) detail.textContent = marker.timer.textContent;
        }
      }
    }
    const hidden = blocked || panel.open;
    if (
      !change &&
      !dirty &&
      revision === view &&
      hidden === wasHidden &&
      following === wasFollowing &&
      showIcons === hadIcons
    )
      return false;
    hadIcons = showIcons;
    wasHidden = hidden;
    wasFollowing = following;
    revision = view;
    if (
      !hidden &&
      markers.size &&
      (change || !bounds || bounds.width !== innerWidth || bounds.height !== innerHeight)
    ) {
      bounds = {
        width: innerWidth,
        height: innerHeight,
        buttons: Array.from(hud.querySelectorAll('.corner, #leave-preview, .toolbelt'), (el) =>
          el.getBoundingClientRect(),
        ).filter((box) => box.width),
      };
    }
    for (const [key, marker] of markers) {
      const { el, boost } = marker;
      const site = state.sites[key];
      marker.shift = 0;
      let visible = false;
      if (!hidden && !following) {
        const [x, y] = project(key);
        const size = Math.min(1.1, Math.max(0.88, innerHeight / (zoom * 61)));
        const badges = Math.max(0.55, Math.min(1, innerHeight / (zoom * 44)));
        const side = tillFull(site)
          ? 40 * coinScale
          : showIcons && (site.perks.legendary || combos(state).get(key)?.active)
            ? (numeric ? 50 : 22) * badges
            : 0;
        const position = clockPosition(bounds, x, y, size, side, boost);
        if (position) {
          marker.shift = position.shift;
          visible = true;
          el.style.transform = `translate3d(${position.x}px,${position.y}px,0) translate(-50%,-100%) scale(${size})`;
        }
      }
      if (el.hidden === visible) el.hidden = !visible;
    }
    const showGuide = !hidden && (arriving || (live && pin.hidden));
    if (guide.hidden === !!showGuide) guide.hidden = !showGuide;
    return change;
  }
  function anchor(project, key) {
    const p = project(key);
    p[0] += markers.get(key)?.shift ?? 0;
    return p;
  }
  return { sync, load, anchor };
}
