import { RUSH_TIME, RUSH_FACTOR } from './perks.js';
export { RUSH_TIME, RUSH_FACTOR };

// One coach, one shop, one attempt. All times on the company clock are ms.
const minute = 60000;
export const spacing = 5 * minute;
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
const invalid = (n, min, max = Infinity) => !Number.isSafeInteger(n) || n < min || n > max;
const trip = (first, now) => Math.floor((now - first) / spacing);
const firstVisit = (time) => time + Math.floor((3 + 2 * draw(time)) * minute);
export function schedule(state, first = firstVisit(state.time)) {
  state.rush = { first, at: 0, next: first, shop: null, spent: false, bay: 0 };
}

// Skip directly to the current service, even after years away. Draws
// never depend on frame rate, visibility or the legendary shop lottery.
export function visitClock(state) {
  const r = state.rush;
  if (!r || state.time < r.next) return;
  const n = trip(r.first, state.time);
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
export function restoreBoost(r, id, saved, time) {
  if (invalid(r?.first, 1, time) || r.at !== r.first + trip(r.first, time) * spacing) return;
  let head, tail;
  // Successive boosts take over only as earlier, stronger wins expire.
  for (let entry = saved; entry; entry = entry.next) {
    const { until, factor = RUSH_FACTOR, at = r.at, shop = r.shop } = entry;
    const won = until - RUSH_TIME - at;
    if (!Number.isSafeInteger(until) || until <= time || until > time + RUSH_TIME ||
        invalid(at, r.first, r.at) || (r.at - at) % spacing ||
        shop !== id || (at === r.at && (r.spent !== true || r.shop !== id)) ||
        won < OPEN || won >= LAST_CALL + ROUND_LIMIT ||
        invalid(factor, RUSH_FACTOR, MAX_RUSH) ||
        (tail && (at <= tail.at || factor >= tail.factor))) break;
    const item = { until, at, shop, factor };
    if (tail) tail.next = item;
    else head = item;
    tail = item;
  }
  return head;
}

export function restoreVisits(state, saved, now) {
  if (Object.keys(state.sites).length < 2) return;
  if (invalid(saved?.first, 1) || saved.first > state.time + spacing) {
    // Recover a missing or malformed timetable without granting a reward.
    schedule(state, firstVisit(now));
    return;
  }
  schedule(state, saved.first);
  visitClock(state);
  const r = state.rush;
  if (!r.at || r.at !== saved.at) return;
  // A new shop cannot redirect a coach already on its way.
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
function activeTicket({ sites, time }) {
  const ticket = tickets.get(sites);
  if (ticket && time >= ticket.opened && time - ticket.opened < ROUND_LIMIT) return ticket;
}
export const roundActive = (state) => !!activeTicket(state);
export function winRush(state, id, score = RUSH_GOAL) {
  const ticket = activeTicket(state);
  const factor = rushFactor(score);
  const { rush, sites } = state;
  if (!ticket || factor <= ticket.factor || id !== rush?.shop || !rush.spent || !sites[id]) return false;
  // Higher scores improve this same award without restarting its timer.
  ticket.factor = factor;
  ticket.start ??= state.time;
  // Newer wins end later. Only retain older wins while stronger.
  let owner = sites[id].perks, key = 'rushHour';
  while (owner[key]?.factor > factor) {
    owner = owner[key];
    key = 'next';
  }
  owner[key] = { until: ticket.start + RUSH_TIME, at: rush.at, shop: id, factor };
  return true;
}
