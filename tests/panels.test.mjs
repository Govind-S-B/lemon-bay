import { test, assert } from './fixtures.mjs';
import { act, newCompany, restore, shops, EARLY_LIMIT, serialize } from '../game/economy.js';
import { interfaceMarkup, panelMarkup } from '../game/panels.js';

function stand() {
  const state = newCompany(0);
  const id = act(state, 'build', 'press', [0.5, 0.5]);
  state.coins = 1000n;
  return { state, id };
}

test('the HUD has no settings gear, icon switch or developer controls', () => {
  const hud = interfaceMarkup();
  assert.match(hud, /id="rate"/);
  assert.doesNotMatch(hud, /rate-change/);
  assert.doesNotMatch(hud, /data-do="range"|Show range|Hide range|combo-hint/i);
  assert.doesNotMatch(hud, /settings|perk-icons|role="switch"/i);
  assert.doesNotMatch(hud, /scientific notation|data-do="saves"|replay|leaderboard/i);
});

test('village controls and panels omit native hover hints', () => {
  const { state, id } = stand();
  assert.doesNotMatch(interfaceMarkup(), /\stitle=/);
  for (const page of ['shop', 'vault', 'crew', id]) {
    assert.doesNotMatch(panelMarkup(state, page), /\stitle=/);
  }
});

test('the shop lines up every business with a sale, interval, capacity and price', () => {
  const state = newCompany(0);
  const shop = panelMarkup(state, 'shop');
  const rows = shop.match(/<article[\s\S]*?<\/article>/g);
  assert.equal(rows.length, shops.length);
  for (const [i, kind] of shops.entries()) {
    assert.ok(rows[i].includes(`data-do="build" data-id="${kind}"`));
    assert.ok(rows[i].includes('class="earnings"') && rows[i].includes('class="capacity"'));
  }
  assert.match(rows[0], /Build free/);
  assert.match(rows[1], /Newspaper Stall.*?\$9.*?5s.*?Capacity.*?\$45/s);
  assert.match(rows[1], /data-price="45"/);
  assert.doesNotMatch(rows[1], /holds/i);
});

test('the large shop tile follows the highest affordable repeat price', () => {
  const { state } = stand();
  for (const [coins, kind] of [[0, 'press'], [45, 'news'], [260, 'pizza'], [365000, 'tower']]) {
    state.coins = BigInt(coins);
    const cards = panelMarkup(state, 'shop').match(/<article[\s\S]*?<\/article>/g);
    assert.equal(cards.filter((card) => card.includes(' featured"')).length, 1);
    assert.ok(cards[0].includes(' featured"') && cards[0].includes(`data-id="${kind}"`));
    assert.equal(new Set(cards.map((card) => card.match(/data-id="([^"]+)"/)[1])).size, shops.length);
  }
  state.coins = 45n;
  assert.ok(act(state, 'build', 'news', [8.5, 8.5]));
  state.coins = 45n;
  assert.match(panelMarkup(state, 'shop').split('</article>')[0], /featured">[\s\S]*?<h3>Lemonade Stand<\/h3>/);
});

test('building tools have accessible names and demolition needs a separate confirmation', () => {
  const { state, id } = stand();
  const panel = panelMarkup(state, id);
  for (const [cmd, name] of [
    ['locate', 'Find on map'],
    ['move', 'Move building'],
    ['remove', 'Demolish building'],
  ]) {
    const tool = panel.match(new RegExp(`<button[^>]*data-do="${cmd}"[^>]*>[\\s\\S]*?<\\/button>`))?.[0];
    assert.ok(tool?.includes(`aria-label="${name}"`));
    assert.equal(tool.replace(/<[^>]*>/g, '').trim(), '');
  }
  assert.doesNotMatch(panel, /data-do="demolish"/);
  assert.ok(act(state, 'hire', id));
  assert.ok(act(state, 'toggle', id));
  const warning = panelMarkup(state, id, null, 1, true);
  assert.match(warning, /its employee and any uncollected cash/);
  assert.match(warning, /data-do="keep"/);
  assert.match(warning, /data-do="demolish"/);
  const vault = panelMarkup(state, 'vault');
  assert.match(vault, /Ready to collect/);
  assert.doesNotMatch(vault, /data-do="(remove|demolish)"/);
});

test('manual collection and hiring respond to the actual employee and pause state', () => {
  const { state, id } = stand();
  const manual = panelMarkup(state, id);
  assert.match(manual, /Ready.*?\$5.*?data-do="collect"/s);
  assert.match(manual, /data-do="hire"/);
  assert.doesNotMatch(panelMarkup(state, 'crew'), /data-do="visit-employee"/);
  assert.ok(act(state, 'hire', id));
  const hired = panelMarkup(state, id);
  assert.doesNotMatch(hired, /data-do="(collect|hire)"|class="capacity"/);
  assert.match(hired, /Auto-collecting.*?Pause/s);
  assert.match(panelMarkup(state, 'crew'), /data-do="visit-employee"/);
  assert.ok(act(state, 'toggle', id));
  const paused = panelMarkup(state, id);
  assert.match(paused, /data-do="collect"/);
  assert.match(paused, /Paused.*?Resume/s);
});

test('upgrade preview shows the remaining levels when a five-level purchase would exceed the cap', () => {
  const { state, id } = stand();
  state.sites.vault.level = 8;
  state.sites[id].level = EARLY_LIMIT - 2;
  const two = panelMarkup(state, id, null, 5);
  assert.ok(two.includes(`Level ${EARLY_LIMIT}`));
  assert.match(two, /aria-pressed="true">\+2</);
  assert.doesNotMatch(two, />\+5</);
  state.sites[id].level++;
  assert.doesNotMatch(panelMarkup(state, id), /data-do="count"/);
  state.sites[id].level++;
  const top = panelMarkup(state, id);
  assert.doesNotMatch(top, /data-do="invest"/);
  assert.match(top, /Upgrade the Vault/);
});

test('menus keep saved shop names as text and omit editing and cash-register jargon', () => {
  const { state, id } = stand();
  state.sites[id].name = 'A & B <Lemon>';
  const loaded = restore(serialize(state), 0);
  for (const page of ['crew', 'vault', id, 'shop']) {
    const html = panelMarkup(loaded, page);
    if (page !== 'shop') assert.match(html, /A &amp; B &lt;Lemon&gt;/);
    assert.doesNotMatch(html, /<Lemon>|<input|<form|data-do="(name|edit)"|rename|\btills?\b/i);
  }
});

test('Industrial Supply lets the player enter placement with just the discounted price', () => {
  const { state } = stand();
  state.coins = 10000n;
  const supplier = act(state, 'build', 'market', [8, 8], { random: () => 0.12 });
  assert.ok(state.sites[supplier].perks.industrialSupply);
  state.coins = 234n;
  const card = panelMarkup(state, 'shop').split('</article>')[0];
  assert.doesNotMatch(card, /near Industrial Supply|shop-discount|From /);
  assert.match(card, /Build <span class="cost" aria-label="\$260"/);
  assert.match(card, /data-id="pizza"[^>]*data-price="234"/);
  assert.equal(act(state, 'build', 'pizza', [-12, -12]), false);
  assert.ok(act(state, 'build', 'pizza', [12, 8]));
  assert.equal(state.coins, 0n);
});
