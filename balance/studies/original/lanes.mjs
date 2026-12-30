// Keep 64 Towers and pack supporting businesses into 20-tile arms, varying which types
// meet near the junction. Focus on cheap shops when the next price tier favours those.
export function extraLanes() {
  const plans = [];
  for (const focus of ['news', 'press', 'pizza', 'coffee', 'market', 'mixed'])
    for (const order of ['spread', 'centre']) {
      const sites = [];
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          const p = (x) => -19.5 + 5 * x + (x >= 4 ? 4 : 0);
          sites.push({ kind: 'tower', plot: [p(i), p(j)] });
        }
      for (let arm = 0; arm < 4; arm++) {
        const sign = arm % 2 ? 1 : -1;
        const axes = arm < 2;
        const second = ['coffee', 'pizza', 'market'].filter((k) => k !== focus);
        let types;
        if (focus === 'mixed') types = ['news', 'press', 'coffee', 'pizza', 'market'];
        else if (focus === 'news' || focus === 'press') {
          types = [focus, focus, focus, focus, second[arm % 3], ['press', 'news'].find((k) => k !== focus)];
          if (order === 'spread')
            types = [focus, second[arm % 3], focus, focus, ['press', 'news'].find((k) => k !== focus), focus];
          else types.reverse();
        } else types = [focus, second[arm % 2], focus, focus, focus];
        if (focus === 'mixed') types = types.slice(arm).concat(types.slice(0, arm));
        if (order === 'centre' && focus !== 'news' && focus !== 'press') {
          if (focus === 'mixed') types.reverse();
          else types = [focus, 'press', 'news', second[arm % 2], focus];
        }
        let offset = 2;
        for (const kind of types) {
          const d = kind === 'press' || kind === 'news' ? 3 : 4;
          const x = sign * (offset + d / 2);
          const z = d === 4 ? 0 : sign * 0.5;
          sites.push({ kind, plot: axes ? [x, z] : [z, x] });
          offset += d;
        }
      }
      plans.push({ id: 'stress-' + focus + '-' + order, hall: [0, 0], sites });
    }
  return plans;
}
