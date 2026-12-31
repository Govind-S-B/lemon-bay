// Village SFX · Blend, preset B. Keep oscillator order and RNG consumption stable.
// 0 coins, 1 construction, 2 upgrade, 3 Legendary, 4 coach, 5 match, 6 penalty.
export function effect(ctx, id, random) {
  const h = () => random() - 0.5,
    g = Math.sin,
    M = Math.exp,
    T = Math.min,
    m = 12000;
  const buffer = ctx.createBuffer(1, id >= 5 ? 4900 : 36000, id >= 5 ? m : 24000),
    x = buffer.getChannelData(0);
  function tone(at, f, v, d, spray = 0, rise = 1, bend = 0) {
    if (f > 11100) return;
    let phase = spray ? h() * 6 : 0,
      w = 1,
      y = 0;
    for (let j = 0; j < 120 * d; j++) {
      let z = j / 24;
      phase += 0.0002618 * f * (1 + (bend * z) / d);
      if (spray) {
        let b = h() * spray * M((-2 * z) / d);
        w += b * g(phase);
        y += b * Math.cos(phase);
      }
      x[Math.round(at * 24) + j] += 0.001 * v * T(z / rise, 1) * M(-z / d) * (w * g(phase) + y * Math.cos(phase));
    }
  }
  function air(at, v, d, k) {
    let y = 0;
    for (let j = 0; j < 96 * d; j++) {
      y += k * (h() - y);
      x[Math.round(at * 24) + j] += v * y * M(-j / (24 * d));
    }
  }
  function knock(at, f, v) {
    air(at, v * 0.00125, 10, 0.72);
    tone(at, 115, v * 0.73, 37, 0.14, 2, -0.24);
    for (let j = 1; j < 35; j++)
      tone(at + 3 * h() + 2, f * (1 + 0.89 * h()) * (1 + j * 0.51), (v * 0.53) / j ** 0.42, 12 / j ** 0.26, 0.96);
  }
  function bell(at, f, v) {
    for (let j of [1, 1.004, 2.01, 3.02, 4.16]) tone(at, f * j, v / j, 185 / j, 0, 4);
  }
  if (!id) {
    for (let j = 0; j < 29; j++) {
      let at = j * 11 + j * j * 0.24 + 6 + 11 * h(),
        f = 5150 + 3530 * h();
      tone(at, f, 17, 32, 0.26);
      tone(at, f * 1.37, 11, 42);
    }
    for (let j = 0; j < 3; j++) bell(41 + j * 63, [1175, 1480, 1760][j], 12);
  }
  if (id >= 1 && id <= 3) {
    knock(0, 212, 66);
    for (let j of [33, 167, 255, 457]) {
      air(j + 13, 0.24, 62, 0.118);
      knock(j, 270 + 140 * h(), 47);
      knock(j + 26 + 20 * h(), 220, 34);
    }
    if (id >= 2) {
      bell(458, 1175, 19);
      bell(538, 1760, 13);
    }
    if (id == 3) {
      for (let j = 0; j < 19; j++) tone(520 + j * 17, 4500 + 4400 * h(), 9, 64, 0.08, 8);
      bell(632, 2349, 12);
    }
  }
  if (id == 4) {
    for (let at of [0, 222])
      for (let f of [393, 785, 792, 939, 1178, 1570, 2128, 3251, 4708])
        tone(at, f, at ? 16 : 21, 2940 / f ** 0.4, 0.023);
  }
  // Original Match and Miss from the main board (v27), at 12 kHz.
  if (id >= 5) {
    function hit(at, f, v, d, bend, noise = 0, rise = 0.0005) {
      let phase = 6 * h(),
        w = 0;
      for (let j = 0; j < d * m; j++) {
        let z = j / m,
          q = z / d;
        w += 0.62 * (h() - w);
        phase += 0.0005236 * (f + bend * q) * (1 + w * (0.017 + 0.14 * noise));
        x[Math.round(at * m) + j] += v * T(z / rise, 1) * (1 - q) ** 3 * (g(phase) + noise * w * M(-94 * z));
      }
    }
    if (id == 5) {
      const f = 340 + 21 * h();
      hit(0, f, 0.083, 0.106, 995, 0.09, 0.035);
      hit(0.151, 3.55 * f, 0.006, 0.058, 617, 0.19, 0.015);
    } else {
      hit(0, 257, 0.043, 0.176, -186, 4, 0.018);
      hit(0.043, 518, 0.031, 0.156, -270, 2, 0.011);
      for (let j = 193; j < x.length; j++)
        x[j] += 0.15 * x[j - 193] - 0.12 * (x[j - 327] || 0) + 0.14 * (x[j - 586] || 0);
    }
  } else {
    for (let j = 457; j < x.length; j++)
      x[j] += 0.25 * x[j - 457] - 0.18 * (x[j - 859] || 0) + 0.14 * (x[j - 1553] || 0);
  }
  return buffer;
}
