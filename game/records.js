import { newCompany, restore, serialize, totals, VERSION, vaultInfo } from './economy.js';
import { newJournal } from './journal.js';

// randomUUID is absent when a phone opens a local development server over HTTP.
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (n, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0'),
  ).join('');
}

const high = (a, b) => (a > b ? a : b);
function counters(state, active = 0) {
  return {
    start: state.time,
    startActive: active,
    startEarned: state.earned,
    startOverflow: state.overflow,
    startBalance: state.coins,
    peakBalance: state.coins,
    peakRate: 0,
    peakAutoRate: 0,
    peakBuildings: 0,
    peakLevel: 0,
    peakEmployees: 0,
    actions: 0,
    builds: 0,
    demolitions: 0,
    upgrades: 0,
    moves: 0,
    hires: 0,
    collections: 0,
    rushAttempts: 0,
  };
}

export function createRun(now, name = '') {
  const state = newCompany(now);
  return {
    id: uuid(),
    version: VERSION,
    name: String(name).trim().slice(0, 48) || 'Lemon Bay',
    created: now,
    paused: 0,
    archivedAt: null,
    activeMs: 0,
    snapshot: serialize(state),
    log: newJournal(),
    lifetime: counters(state),
    stage: counters(state),
  };
}

export function currentState(run) {
  if (run.version !== VERSION) throw Error('Incompatible save version');
  const data = JSON.parse(run.snapshot);
  if (data?.version !== VERSION || !data.sites?.vault || !Number.isSafeInteger(data.time))
    throw Error('Invalid village snapshot');
  return restore(run.snapshot, data.time);
}

function village(state) {
  const { rate, bankedRate, ready, managers } = totals(state);
  const counts = {};
  let buildings = 0,
    topLevel = 0;
  for (const [id, site] of Object.entries(state.sites)) {
    if (id === 'vault') continue;
    counts[site.kind] = (counts[site.kind] || 0) + 1;
    topLevel = Math.max(topLevel, site.level);
    buildings++;
  }
  return {
    balance: state.coins,
    rate,
    autoRate: bankedRate,
    ready,
    employees: managers,
    buildings,
    topLevel,
    counts,
  };
}

function peaks(stats, view) {
  stats.peakBalance = high(stats.peakBalance, view.balance);
  stats.peakRate = high(stats.peakRate, view.rate);
  stats.peakAutoRate = high(stats.peakAutoRate, view.autoRate);
  stats.peakBuildings = Math.max(stats.peakBuildings, view.buildings);
  stats.peakLevel = Math.max(stats.peakLevel, view.topLevel);
  stats.peakEmployees = Math.max(stats.peakEmployees, view.employees);
}

// Rates can increase only on a decision. Cash can peak immediately before
// a purchase, including a purchase made on returning from a long absence.
export function afterAction(run, state, action, previousCash, levels) {
  const view = village(state);
  const step = {
    build: 'builds',
    demolish: 'demolitions',
    invest: 'upgrades',
    place: 'moves',
    hire: 'hires',
    collect: 'collections',
    rush: 'rushAttempts',
  }[action];
  for (const stats of [run.lifetime, run.stage]) {
    stats.actions++;
    if (step) stats[step] += action === 'invest' ? levels : 1;
    stats.peakBalance = high(stats.peakBalance, previousCash);
    peaks(stats, view);
  }
  if (action !== 'upgrade-vault') return;
  const vault = state.sites.vault.level - 1;
  const completed = {
    vault,
    ...report(run.stage, state, run.activeMs, view),
    completed: true,
    exitBalance: previousCash,
    fee: previousCash - state.coins,
  };
  run.stage = counters(state, run.activeMs);
  peaks(run.stage, view);
  return completed;
}

// Only deposits that actually fit contribute to realised throughput. Keep
// the integer part exact even when the dividend is beyond Number range.
function averageIncome(earned, elapsedMs) {
  if (!elapsedMs) return 0;
  const dollars = earned * 1000n,
    duration = BigInt(elapsedMs);
  const whole = dollars / duration;
  return whole > 1_000_000_000_000n ? whole : Number(whole) + Number(dollars % duration) / elapsedMs;
}

function report(stats, state, active, view) {
  const { start, startActive, startEarned, startOverflow, startBalance, ...measures } = stats;
  peaks(measures, view);
  const elapsedMs = state.time - start;
  const activeMs = active - startActive;
  const earned = state.earned - startEarned;
  return {
    ...measures,
    ...view,
    enteredAtMs: start,
    elapsedMs,
    activeMs,
    passiveMs: elapsedMs - activeMs,
    startBalance,
    earned,
    averageBankedRate: averageIncome(earned, elapsedMs),
    spent: earned + startBalance - state.coins,
    overflow: state.overflow - startOverflow,
  };
}

export function stageReport(run, state) {
  return {
    vault: state.sites.vault.level,
    ...report(run.stage, state, run.activeMs, village(state)),
    completed: false,
  };
}

export function summary(run, state) {
  const { id, version, name, created, archivedAt, log } = run;
  return {
    id,
    version,
    name,
    created,
    archivedAt,
    asOf: state.time + run.paused,
    vault: state.sites.vault.level,
    capacity: vaultInfo(state).capacity,
    historyBytes: log.bytes,
    ...report(run.lifetime, state, run.activeMs, village(state)),
  };
}
