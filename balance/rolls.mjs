// Three uniforms per site. Unused slots are discarded, so replaying a seed under
// another policy preserves every original drop. The first press receives no roll.
export function randomStream(seed) {
  let h = seed | 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function sampler(board, seed, trace = false) {
  const random = randomStream(seed),
    nodes = board.nodes,
    N = nodes.length;
  const vec = () => new Float64Array(N);
  const primary = vec(),
    extra = vec(),
    legendary = vec(),
    rate = vec(),
    build = vec(),
    discount = vec(),
    base = vec(),
    sponsors = vec(),
    active = vec();
  const state = {
    draw,
    rate,
    discount,
    build,
    legendary,
    primary,
    extra,
    base,
    sponsors,
    active,
    total: 0,
    current: 0,
    construction: 0,
    tower: 0,
    covered: 0,
  };
  if (trace) Object.assign(state, { u1: vec(), u2: vec(), u3: vec() });
  function any(ids, flags, before = N) {
    for (let j = 0; j < ids.length; j++) if (ids[j] < before && flags[ids[j]]) return true;
    return false;
  }
  function draw(q = 0.4, b = 1.5, live = false, lunch = true) {
    let total = 0,
      current = 0,
      tower = 0,
      construction = 0,
      covered = 0;
    for (let i = 0; i < N; i++) {
      const n = nodes[i],
        u = random(),
        v = random(),
        w = random();
      if (trace) {
        state.u1[i] = u;
        state.u2[i] = v;
        state.u3[i] = w;
      }
      legendary[i] = u >= n.chance ? 1 : u < n.chance * 0.01 ? 100 : u < n.chance * 0.1 ? 25 : 10;
      primary[i] = v < n.primary;
      const p = live ? n.secondary : n.kind === 'factory' ? 0.3 : n.kind === 'tower' ? q : n.secondary;
      extra[i] = w < p;
    }
    for (let i = 0; i < N; i++) {
      const n = nodes[i],
        k = n.kind,
        pair = n.pair.length > 0 && (primary[i] || any(n.pair, primary));
      const speed =
        k === 'press' && any(n.rows, primary) ? 1.5 : (k === 'pizza' || k === 'coffee') && pair ? 1.25 : 1;
      const sale = (k === 'market' || k === 'factory') && pair ? 1.2 : 1;
      const normal = n.rate * legendary[i] * speed * sale;
      current += normal;
      const hot = !live && lunch && (k === 'tower' || k === 'factory') && any(n.food, primary);
      const value = normal * (hot ? 1.25 : 1);
      const sponsor = !live && k === 'tower' && extra[i];
      base[i] = value;
      sponsors[i] = sponsor;
      active[i] = hot;
      rate[i] = value * (sponsor ? b ** n.types.length : 1);
      if (k === 'tower') {
        tower += rate[i];
        if (!live && any(n.cafe, extra)) covered += rate[i];
      }
      const morning = (k === 'news' || k === 'tower') && pair;
      const industrial = !live && any(n.supply, extra);
      const shared = live && n.shared.length && (extra[i] || any(n.shared, extra));
      discount[i] = (morning ? 15 : 0) + (shared || industrial ? 10 : 0);
      build[i] = !live && any(n.supply, extra, i) ? Math.ceil((n.price * 90) / 100) : n.price;
      construction += build[i] + n.hire;
      total += rate[i];
    }
    state.total = total;
    state.current = current;
    state.tower = tower;
    state.construction = construction;
    state.covered = covered;
    return total;
  }
  return state;
}
