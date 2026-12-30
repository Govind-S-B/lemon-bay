import { grantTimed, perks, RUSH_TIME, RUSH_FACTOR } from './perks.js';
export { RUSH_TIME, RUSH_FACTOR } from './perks.js';

// One coach, one shop, one attempt. All times on the company clock are ms.
const minute = 60000;
const spacing = 5 * minute;
export const RUSH_GOAL = 2000;
export const RUSH_STEP = 200;
export const MAX_RUSH = 100;
export function rushFactor(score) {
  if (!Number.isSafeInteger(score) || score < RUSH_GOAL) return 0;
  return Math.min(MAX_RUSH, RUSH_FACTOR + Math.floor((score - RUSH_GOAL) / RUSH_STEP));
}
export const PARK = 12000;
export const OPEN = PARK + 6000;
export const LAST_CALL = OPEN + 110000;
export const DEPART = LAST_CALL + 26000;
export const GONE = DEPART + 17000;
export const BAYS = ['middle', 'near', 'far'];
export const ROUND_LIMIT = 75000;

function draw(n) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function schedule(state, first = state.time + Math.floor((3 + 2 * draw(state.time)) * minute)) {
  state.rush = { first, at: 0, next: first, shop: null, spent: false, bay: 0 };
}

// Old saves used a jittered 22-minute route. Keep the most recent
// visit (and its spent ticket) as the anchor when changing timetables.
export function migrateVisits(r, time) {
  if (!Number.isSafeInteger(r?.first) || r.first <= 0 || !r.at || r.at > time) return;
  const n = Math.round((r.at - r.first) / (22 * minute));
  const oldArrival = (i) =>
    r.first + i * 22 * minute + (i ? Math.floor((2 * draw(r.first + i) - 1) * 2 * minute) : 0);
  if (n >= 0 && oldArrival(n) === r.at && oldArrival(n + 1) === r.next && time < r.next) {
    r.first = r.at;
    return true;
  }
}

// Skip directly to the current service, even after years away. Draws
// never depend on frame rate, visibility or the legendary shop lottery.
export function visitClock(state) {
  const r = state.rush;
  if (!r || state.time < r.next) return;
  const n = Math.floor((state.time - r.first) / spacing);
  r.at = r.first + n * spacing;
  r.next = r.at + spacing;
  r.bay = n % BAYS.length;
  const ids = Object.keys(state.sites).filter((id) => id !== 'vault');
  // Rotate through individual sites, including duplicate businesses.
  r.shop = ids[(Math.floor(draw(r.first) * ids.length) + n) % ids.length];
  r.spent = false;
}

// A bonus must belong to a real visit on the saved clock and have
// started during its play window, before the snapshot was taken.
export function restoreBoost(r, id, saved, time, legacy = false) {
  if (
    !Number.isSafeInteger(r?.first) ||
    r.first <= 0 ||
    r.first > time ||
    (!legacy && r.at !== r.first + Math.floor((time - r.first) / spacing) * spacing)
  )
    return;
  let head, tail;
  // A ten-minute boost can span two subsequent arrivals. Keep the
  // decreasing sequence of factors that take over as stronger wins expire.
  for (let entry = saved; entry; entry = entry.next) {
    const { until, factor = RUSH_FACTOR, at = r.at, shop = r.shop } = entry;
    const won = until - RUSH_TIME - at;
    if (
      !Number.isSafeInteger(until) ||
      until <= time ||
      until > time + RUSH_TIME ||
      !Number.isSafeInteger(at) ||
      at < r.first ||
      at > r.at ||
      (r.at - at) % spacing ||
      shop !== id ||
      (at === r.at && (r.spent !== true || r.shop !== id)) ||
      won < OPEN ||
      won >= LAST_CALL + ROUND_LIMIT ||
      !Number.isSafeInteger(factor) ||
      factor < RUSH_FACTOR ||
      factor > MAX_RUSH ||
      (tail && (at <= tail.at || factor >= tail.factor))
    )
      break;
    const item = { until, at, shop, factor };
    if (tail) tail.next = item;
    else head = item;
    tail = item;
  }
  return head;
}

export function restoreVisits(state, saved, now) {
  if (Object.keys(state.sites).length < 2) return;
  if (!Number.isSafeInteger(saved?.first) || saved.first <= 0 || saved.first > state.time + 5 * minute) {
    // Recover a missing or malformed timetable without granting a reward.
    schedule(state, now + Math.floor((3 + 2 * draw(now)) * minute));
    return;
  }
  schedule(state, saved.first);
  visitClock(state);
  const r = state.rush;
  if (!r.at || r.at !== saved.at) return;
  // A newly opened shop must not redirect a coach already on its way.
  const id = saved.shop;
  r.shop = typeof id === 'string' && id !== 'vault' && Object.hasOwn(state.sites, id) ? id : null;
  r.spent = !r.shop || saved.spent === true;
}

export function visitAge(state) {
  return state.rush?.at ? state.time - state.rush.at : Infinity;
}

// When the whole town is out of view, sample an active trip once per
// second. The visibility margin exceeds a second of travel at full trot.
export function visitWait(state) {
  const r = state.rush;
  if (!r) return Infinity;
  const age = visitAge(state);
  if (age < GONE) return 1000 - (age % 1000);
  let next = r.next;
  for (const id in state.sites) next = Math.min(next, state.sites[id].perks?.rushHour?.until ?? Infinity);
  return next - state.time;
}
export function offer(state) {
  const age = visitAge(state);
  const r = state.rush;
  return age >= OPEN && age < LAST_CALL && !r.spent && r.shop && state.sites[r.shop] ? r.shop : null;
}

// Save spent on entry. Only the tab that actually opened the game can
// complete it. A restore replaces sites and cannot recreate the ticket.
const tickets = new WeakMap();
export function enterRush(state, id) {
  if (!id || offer(state) !== id) return false;
  state.rush.spent = true;
  tickets.set(state.sites, { opened: state.time, factor: 0 });
  return true;
}
export function abandonRush(state) {
  tickets.delete(state.sites);
}
export function winRush(state, id, score = RUSH_GOAL) {
  const ticket = tickets.get(state.sites);
  const factor = rushFactor(score);
  if (
    !ticket ||
    factor <= ticket.factor ||
    id !== state.rush?.shop ||
    !state.rush.spent ||
    !state.sites[id] ||
    state.time < ticket.opened ||
    state.time - ticket.opened >= ROUND_LIMIT
  )
    return false;
  // Higher scores improve this same award without restarting its timer.
  ticket.factor = factor;
  ticket.start ??= state.time;
  grantTimed(state.sites[id], perks.rushHour, ticket.start, { at: state.rush.at, shop: id, factor });
  return true;
}
