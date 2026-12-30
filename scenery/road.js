import { smooth } from './core.js';

// The woodland track opens into a long, grassy pull-off outside the
// west verge. Each stop has a straight section for both axles, a step
// on the village side, and a loop back onto the same approach.
export function coachRoad({ z, rise }) {
  const trailZ = (x) => z + 0.4 * Math.sin((x + 26) * 0.49) + 0.75 * Math.sin((x + 26) * 0.19);
  const grade = (x) =>
    rise * (1.5 * smooth(30.5, 37, -x) + 1.6 * smooth(38, 48, -x) + 1.25 * smooth(47, 60, -x));

  // The southern end flares around the trees. Round the two ends so
  // that long grass can grow up to the edges of the wheel tracks.
  function meadow(x, y) {
    const t = y - z;
    if (x < -32 || x > -24 || t < -13 || t > 7) return 0;
    const flare = smooth(-3, 2, t);
    const dx = Math.abs(x + 27.64 + 0.51 * flare) - 0.48 - 0.37 * flare;
    const dz = Math.abs(t + 2.76) - 6.82;
    return smooth(2.27, 1.39, Math.hypot(Math.max(0, dx), Math.max(0, dz)));
  }
  const lines = [];
  function approach(end) {
    const points = [];
    for (let k = -50; k < end; k += 0.25) points.push([k, trailZ(k)]);
    return points;
  }
  function loop(side) {
    const x = side > 0 ? -27.12 : -26.62;
    const start = side > 0 ? -31.5 : -32.75;
    const turn = [[start, trailZ(start)]];
    function add(u, v) {
      const [a, b] = turn.at(-1),
        dx = u - a,
        dz = v - b;
      lines.push({ a, b, dx, dz, inv: 1 / (dx * dx + dz * dz) });
      turn.push([u, v]);
    }
    function curve(ax, az, bx, bz, cx, cz) {
      const [u, v] = turn.at(-1);
      for (let i = 1; i <= 10; i++) {
        const t = i / 10,
          s = 1 - t;
        const cubic = (p, a, b, c) => s ** 3 * p + 3 * s * t * (s * a + t * b) + t ** 3 * c;
        add(cubic(u, ax, bx, cx), cubic(v, az, bz, cz));
      }
    }
    if (side > 0) curve(-29.47, z - 0.84, x, z - 0.62, x, z + 1.81);
    else {
      curve(-31.42, trailZ(start) - 0.2, -30.52, z - 0.11, -29.2, z + 0.1);
      curve(-27.7, z + 0.34, x, z - 0.4, x, z - 1.85);
    }
    add(x, z + side * 4.05);
    const first = turn.length - 1;
    // A northbound carriage must round the far end, even when it parked
    // in the middle. A tighter U-turn would cut through the stone wall.
    if (side < 0) add(x, z - 9.02);
    const tip = turn.at(-1)[1];
    const radius = 1.79,
      half = radius * 0.5523,
      top = tip + side * radius;
    const back = x - 2 * radius;
    curve(x, tip + side * half, x - radius + half, top, x - radius, top);
    curve(x - radius - half, top, back, tip + side * half, back, tip);
    const join = -34.5;
    if (side > 0) curve(back, z + 1.1, join + 2.44, trailZ(join) - 0.21, join, trailZ(join));
    else {
      curve(back, z - 7.02, -27.32, z - 5.81, -27.32, z - 3.55);
      curve(-27.32, z - 0.42, -30.66, trailZ(join) - 0.09, join, trailZ(join));
    }
    const inbound = approach(start),
      outbound = approach(join).reverse();
    return (name, offset = 0) => {
      const parked = first + offset;
      const stop = turn[parked];
      return {
        name,
        side,
        stop,
        gate: [-23.13, stop[1] - 2.03 * side],
        incoming: [...inbound, ...turn.slice(0, parked + 1)],
        outgoing: [...turn.slice(parked), ...outbound],
      };
    };
  }
  const north = loop(-1),
    south = loop(1);
  const bays = [north('middle'), south('near'), north('far', 1)];
  function distance(x, y) {
    if (x < -37 || x > -24 || y < z - 13 || y > z + 8) return Infinity;
    let best = Infinity;
    for (const { a, b, dx, dz, inv } of lines) {
      const s = x - a,
        t = y - b;
      const u = Math.max(0, Math.min(1, (s * dx + t * dz) * inv));
      best = Math.min(best, (s - dx * u) ** 2 + (t - dz * u) ** 2);
    }
    return Math.sqrt(best);
  }
  return { grade, trailZ, meadow, distance, bays, center: z - 2.76 };
}
