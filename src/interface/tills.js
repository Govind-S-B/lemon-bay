import { catalog, tillFull } from '../mechanics/economy.js';

// The existing revision pass can count the town while it discovers new
// full tills. The music never walks the map on a frame or an audio tick.
export function scanTills(shops, sites, bubbles) {
  const n = shops.size,
    vault = sites.vault.level;
  let auto = 0,
    links = 0,
    year = vault - 1;
  for (const [id, link] of shops) {
    const site = sites[id],
      l = site.level;
    if (!bubbles.has(id) && tillFull(site)) bubbles.set(id, { id, visible: false });
    auto += site.auto;
    links += link.groups.some((g) => g.active && g.partners.length);
    year += Math.floor(l < 40 ? l / 5 : 8 + (l - 40) / (9 - catalog[site.kind].size));
  }
  // How many of the next four phrases can support a second bass note?
  // How extensively can the two players trade places?
  return [n, n && (4 * auto) / n, links && 1 + (2 * links >= n), year, vault > 8];
}
