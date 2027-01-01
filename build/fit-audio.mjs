// Search the legal one-character local names of this small module. Deflate
// is cheap enough to rank alternatives. Final packing still uses Zopfli.
// This never runs on the game bundle or on a player's device.
import { deflateSync } from 'node:zlib';

export function fitAudio({ chars, letters, rows, assign }) {
  const candidates = [...new Set([...letters, ...Buffer.from('aeiomsntgfrdlpucv')])];
  const size = () => deflateSync(chars, { level: 9 }).length;
  let seed = 8265;
  const pick = (n) => (seed = (seed * 16807) % 2147483647) % n;
  let cost = size(),
    best = cost,
    winning = rows.map((row) => row.c);
  const trials = 108000;
  for (let turn = 0; turn < trials; turn++) {
    const row = rows[pick(rows.length)],
      name = candidates[pick(candidates.length)],
      old = row.c;
    if (name === old || row.used[name] > 1) continue;
    const swap = row.used[name] && row.peers.find((peer) => peer.c === name && peer.used[old] === 1);
    if (!swap && row.used[name]) continue;
    if (swap) assign(swap, old);
    assign(row, name);
    const next = size(),
      heat = 0.38 * (1 - turn / trials);
    if (next <= cost || pick(1e5) < 1e5 * Math.exp((cost - next) / heat)) {
      cost = next;
      if (cost < best) {
        best = cost;
        winning = rows.map((item) => item.c);
      }
    } else {
      assign(row, old);
      if (swap) assign(swap, name);
    }
  }
  rows.forEach((row, i) => assign(row, winning[i]));
}
