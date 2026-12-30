'use strict';
const $ = (id) => document.getElementById(id);
const money = (x) =>
  '$' + new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(x);
const mult = (x) => x.toFixed(2) + '×';
const pct = (x) => (x > 0 && x < 0.001 ? '<0.1' : x < 1 && x > 0.999 ? '>99.9' : (x * 100).toFixed(1)) + '%';
const option = (v, t) => '<option value="' + v + '">' + t + '</option>';
const table = (labels, rows) =>
  '<table><thead><tr>' +
  labels.map((s) => '<th>' + s + '</th>').join('') +
  '</tr></thead><tbody>' +
  rows.map((c) => '<tr>' + c.map((s) => '<td>' + s + '</td>').join('') + '</tr>').join('') +
  '</tbody></table>';
const symbols = {
  press: 'L',
  news: 'N',
  pizza: 'P',
  coffee: 'C',
  market: 'M',
  factory: 'F',
  tower: 'T',
  vault: 'H',
};
const colors = {
  press: '#ffda62',
  news: '#a9dae4',
  pizza: '#f69978',
  coffee: '#d2b396',
  market: '#afcc86',
  factory: '#c4abd8',
  tower: '#b8d0e8',
  vault: '#859a90',
};
const { plans, named } = study;
const choices = Object.keys(named).filter((id) => !['missing-news', 'outside'].includes(id));
$('plan').innerHTML = choices.map((id) => option(id, named[id])).join('');
$('legend').innerHTML =
  Object.keys(symbols)
    .map(
      (k) =>
        '<span><i class="dot" style="background:' +
        colors[k] +
        '"></i>' +
        symbols[k] +
        ' ' +
        ({ press: 'Lemonade', news: 'News', market: 'Market', vault: 'Hall' }[k] ||
          catalog[k].title.split(' ')[0].replace('Corporate', 'Tower')) +
        '</span>',
    )
    .join('') + '<span>★ Sponsor</span><span>◆ Legendary</span>';
const N = 5000;
let drawNo = 1,
  focusIndex = -1,
  inside = true,
  schedule,
  activeBoard,
  activeRoll,
  zoomed = false;
const factoryMove = (id) => id === 'starter' || id === 'outside';
const example = (id) => id === 'alt-core4' || id === 'missing-news' || factoryMove(id);
function fieldId() {
  if ($('plan').value === 'starter' && !inside) return 'outside';
  return $('plan').value === 'alt-core4' && !inside ? 'missing-news' : $('plan').value;
}
function setBoard() {
  inside = true;
  drawNo = 1;
  focusIndex = -1;
  zoomed = false;
  const id = fieldId();
  const refs =
    id === 'four' || id === 'starter'
      ? ['four', 'starter']
      : id === 'pattern-first' || id === 'pattern-two'
        ? ['pattern-two', 'pattern-first']
        : ['alt-core4', 'pattern-court', 'pattern-nine'].includes(id)
          ? ['pattern-nine', 'pattern-court', 'alt-core4']
          : [
              ...(id.startsWith('cross-') || id.startsWith('grocer-') ? ['cross-64-5'] : []),
              'frontier-64',
              'pure-64',
              'frontier-47',
              'alt-core36',
              'pattern-rows',
              'adaptive-59',
              'suggested',
              'district-22-repeat-4-3',
              'district-14-repeat-6-2',
              'red-split-all-40-spread-16',
              ...(!id.startsWith('cross-') && !id.startsWith('grocer-') ? ['cross-64-5'] : []),
            ];
  $('opponent').innerHTML = refs
    .filter((k) => k !== id)
    .map((k) => option(k, named[k]))
    .join('');
  const recipe = $('recipe');
  const smaller = id === 'district-14-repeat-6-2';
  recipe.hidden = !(smaller || ['district-22-repeat-4-3', 'district-22-repeat-1-6'].includes(id));
  recipe.innerHTML = recipe.hidden
    ? ''
    : '<details><summary>Build this neighbourhood</summary><p class="note">' +
      (smaller
        ? 'Repeat nine times without rotating. Start at columns and rows 2, 16 and 30, counted from zero. Skip the first Market to leave room for Town Hall.'
        : 'Repeat four times without rotating. Start at columns and rows 0 and 22. Put Town Hall in place of the top-left Tower in the first block.') +
      ' Numbers give each shop’s left and top offsets in tiles.</p><img src="studies/districts/' +
      id +
      '.svg" alt="Exact placement pattern for ' +
      named[id] +
      '"></details>';
  render();
}
function rules() {
  const mode = $('mode').value;
  return {
    q: +$('q').value / 100,
    b: +$('b').value / 100,
    live: mode === 'live',
    literal: mode === 'small' || mode === 'all',
    factories: mode === 'all',
    share: ['shared', 'guaranteed'].includes(mode),
  };
}
function draw(board, m, sequence) {
  const s = sampler(board, hash('lab:sample:' + sequence));
  return run(board, s, prepare(board), m);
}
function distribution(board, m, seed) {
  const s = sampler(board, seed),
    offers = prepare(board),
    v = new Float64Array(N);
  for (let i = 0; i < N; i++) v[i] = run(board, s, offers, m).total;
  return v;
}
function bar(text, value, rel, color) {
  return (
    '<div class="row"><span>' +
    text +
    '</span><b>' +
    value +
    '</b></div><div class="track"><i style="width:' +
    100 * rel +
    '%;background:' +
    color +
    '"></i></div>'
  );
}
function inspect(i, highlight) {
  focusIndex = i;
  zoomed = highlight;
  const n = activeBoard.nodes[i],
    s = activeRoll;

  const perks = [];
  const m = rules();
  if (s.sponsors[i])
    perks.push(
      m.literal ? 'Shares ' + mult(m.b) + ' with neighbours' : mult(m.b ** n.types.length) + ' Sponsorship',
    );
  if (s.legendary[i] > 1) perks.push(s.legendary[i] + '× Legendary');
  if (n.kind === 'press' && !n.price) perks.push('Lucky Lemon');
  if (s.active[i]) perks.push(m.literal ? 'Employee Catering' : 'Lunch Rush');
  if (n.kind === 'press' && s.base[i] > n.rate * s.legendary[i] && !s.primary[i])
    perks.push('Lemonade Row received');
  if (n.kind === 'coffee' || n.kind === 'pizza') {
    if (!s.primary[i] && s.base[i] > n.rate * s.legendary[i]) perks.push('Lunch Rush received');
  }
  if (n.kind === 'factory' || n.kind === 'market') {
    if (
      !s.primary[i] &&
      s.base[i] > n.rate * s.legendary[i] * (s.active[i] ? (m.literal ? 1.15 : 1.25) : 1) * 1.000001
    )
      perks.push('Local Supply received');
  }
  if (s.discount[i]) perks.push(s.discount[i] + '% off upgrades');
  if (s.primary[i])
    perks.push(
      {
        press: 'Lemonade Row',
        pizza: 'Lunch Rush',
        coffee: 'Lunch Rush',
        market: 'Local Supply',
        factory: 'Local Supply',
        news: 'Morning Edition',
        tower: 'Morning Edition',
      }[n.kind] + ' owner',
    );
  if (n.kind !== 'tower' && s.extra[i] && !(m.literal && n.kind === 'market'))
    perks.push(rules().live ? 'Shared Space' : n.kind === 'coffee' ? 'Overtime' : 'Industrial Supply');
  if ((m.share || m.literal) && n.kind !== 'tower' && s.rate[i] > s.base[i] * 1.000001)
    perks.push(mult(s.rate[i] / s.base[i]) + ' shared bonus');
  const sponsors = activeBoard.nodes.filter((t) => t.kind === 'tower' && near(t, n) && s.sponsors[t.i]).length;
  $('detail').innerHTML =
    '<label class="sr" for="site">Inspect a shop</label><select id="site">' +
    activeBoard.nodes.map((t) => option(t.i, catalog[t.kind].title + ' · (' + t.plot.join(', ') + ')')).join('') +
    '</select><strong>' +
    money(s.rate[i]) +
    '/s</strong> · ' +
    (n.kind === 'tower'
      ? n.types.length + ' of 6 other types nearby'
      : rules().live
        ? 'current game'
        : sponsors + ' sponsored Towers nearby') +
    '<br>' +
    (perks.join(' · ') || 'No owned perk or special multiplier shown') +
    (n.kind === 'tower' && !m.literal && !m.live && n.types.length < 6
      ? '<br>Missing ' +
        Object.keys(symbols)
          .slice(0, 6)
          .filter((k) => !n.types.includes(k))
          .map((k) => catalog[k].title)
          .join(', ')
      : '') +
    '<br><small>' +
    (highlight
      ? 'Highlighted plots are within five tiles. Select this shop again to clear.'
      : 'Select a shop to inspect its neighbours.') +
    '</small>';
  $('site').value = i;
  $('site').onchange = (e) => {
    inspect(+e.target.value, true);
    $('site').focus();
  };
  for (const el of $('board').querySelectorAll('[data-site]')) {
    const j = +el.dataset.site;
    el.style.opacity = highlight && j !== i && !near(n, activeBoard.nodes[j]) ? 0.28 : 1;
    el.querySelector('rect').setAttribute('stroke', highlight && j === i ? '#142e24' : 'none');
  }
}
function sample() {
  const board = (activeBoard = plans[fieldId()]),
    m = rules();
  const s = (activeRoll = draw(board, m, drawNo));
  const mini = board.nodes.length <= 10 || factoryMove(board.id);
  const source = factoryMove(board.id)
    ? [...plans.starter.nodes, ...plans.outside.nodes]
    : mini
      ? example(board.id)
        ? [...plans['alt-core4'].nodes, ...plans['missing-news'].nodes]
        : board.nodes
      : board.nodes;
  const bounds = [0, 1].map((axis) =>
    mini
      ? [
          Math.min(...source.map((n) => n.plot[axis] - n.size / 2)),
          Math.max(...source.map((n) => n.plot[axis] + n.size / 2)),
        ]
      : [-22, 22],
  );
  const [[x0, x1], [y0, y1]] = bounds;
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Shop plots. A star marks a sponsored Tower. Inspect with the shop list below." viewBox="' +
      [x0, y0, x1 - x0, y1 - y0].join(' ') +
      '">',
  ];
  const tick = mini ? 0.045 : 0.088;
  for (const n of [...board.nodes, ...(mini ? [] : [{ kind: 'vault', size: 4, plot: board.hall, i: -1 }])]) {
    const i = n.i,
      [x, z] = n.plot,
      size = n.size;
    const starred = s.sponsors[i],
      tint = starred ? '#275d93' : colors[n.kind],
      ink = starred ? '#fffbea' : '#14372f';
    const symbol = (starred ? '★' : symbols[n.kind]) + (s.legendary[i] > 1 ? '◆' : '');
    svg.push(
      '<g ' +
        (i >= 0 ? 'data-site="' + i + '"' : '') +
        ' transform="translate(' +
        x +
        ' ' +
        z +
        ')"><rect stroke-width=".24" x="' +
        (-size / 2 + tick) +
        '" y="' +
        (-size / 2 + tick) +
        '" width="' +
        (size - 2 * tick) +
        '" height="' +
        (size - 2 * tick) +
        '" rx=".36" fill="' +
        tint +
        '"/><text text-anchor="middle" dominant-baseline="central" y=".04" font-size="' +
        (starred ? 1.89 : mini ? 1.05 : 1.4) +
        '" fill="' +
        ink +
        '">' +
        symbol +
        '</text></g>',
    );
  }
  $('board').innerHTML = svg.join('') + '</svg>';
  $('board').onclick = (e) => {
    const g = e.target.closest('[data-site]');
    if (!g) return;
    const i = +g.dataset.site;
    inspect(i, !(i === focusIndex && zoomed));
  };
  if (focusIndex < 0 || focusIndex >= board.nodes.length)
    focusIndex = board.nodes.reduce((best, n) => (s.rate[n.i] > s.rate[best] ? n.i : best), 0);
  inspect(focusIndex, zoomed);
  $('mapHead').innerHTML =
    '<span>' +
    (mini ? 'Neighbourhood' : '44 × 44 field') +
    ' · ' +
    board.counts.tower +
    ' Towers + ' +
    (board.nodes.length - board.counts.tower) +
    ' shops</span><span>' +
    s.sponsors.reduce((a, b) => a + b, 0) +
    ' sponsors</span>';
  $('sample').textContent = 'Draw ' + drawNo + ' · ' + money(s.total) + '/s';
  $('move').hidden = !example(board.id);
  $('move').textContent = 'Move ' + (factoryMove(board.id) ? 'Factory' : 'Newspaper') + (inside ? ' out' : ' in');
  if (example(board.id)) {
    const other = draw(
      plans[factoryMove(board.id) ? (inside ? 'outside' : 'starter') : inside ? 'missing-news' : 'alt-core4'],
      m,
      drawNo,
    );
    $('sample').textContent =
      money(s.total) +
      '/s · ' +
      (inside ? 'inside' : 'outside') +
      ' · ' +
      mult(inside ? s.total / other.total : other.total / s.total) +
      ' when inside';
  }
}
function render() {
  clearTimeout(schedule);
  sample();
  const a = activeBoard,
    r = plans[$('opponent').value],
    m = rules();
  $('tune').hidden = m.live;
  $('bonusLabel').textContent = m.literal ? 'Per nearby shop' : 'Per distinct type';
  $('variant').hidden = !m.literal;
  $('variant').textContent =
    'Pizza owners speed up large businesses by 15%. Each sponsored Tower pays the flat bonus to nearby ' +
    (m.factories ? 'shops including Factories.' : 'shops up to 4×4.') +
    ' Each recipient gets it once. The Tower gets no direct bonus.';
  $('qOut').textContent = Math.round(m.q * 100) + '%';
  $('bOut').textContent = mult(m.b);
  const x = distribution(a, m, 20261229),
    y = distribution(r, m, 31971321);
  const p = compare(x, y),
    left = stats(x),
    right = stats(y),
    largest = Math.max(left.median, right.median);
  $('score').innerHTML =
    '<div class="row"><div><small>Median income ratio</small><b>' +
    mult(p.median) +
    '</b></div><div><small>Village wins</small><b>' +
    pct(p.win) +
    '</b></div></div><p>Middle 80% &nbsp; ' +
    mult(p.p10) +
    ' – ' +
    mult(p.p90) +
    ' &nbsp; · &nbsp; Wins by over 2× &nbsp; ' +
    pct(p.over2) +
    '</p>';
  $('bars').innerHTML =
    bar('Village · ' + a.counts.tower + ' Towers', money(left.median) + '/s', left.median / largest, '#20755f') +
    bar('Rival · ' + r.counts.tower + ' Towers', money(right.median) + '/s', right.median / largest, '#587da0');
  $('precision').textContent =
    'Bars show median income. The ratio compares each pair first, then takes the median. Ties count separately (' +
    pct(p.tie) +
    ').';
  $('coverage').innerHTML = a.hist
    .map((count, k) =>
      count
        ? bar(
            k + ' distinct ' + (k === 1 ? 'type' : 'types'),
            count + ' of ' + a.counts.tower,
            count / a.counts.tower,
            '#497da7',
          )
        : '',
    )
    .reverse()
    .join('');
  $('context').textContent = m.live
    ? 'Towers in the current game can roll Morning Edition and Legendary. Neighbour diversity adds no direct earnings.'
    : m.literal
      ? 'Here, additional types do not raise the payout. A shop in range of several sponsors receives the same bonus once.'
      : 'A sponsored Tower with all six types earns ' +
        mult(m.b ** 6) +
        ' before Lunch Rush or Legendary. ' +
        (m.share
          ? 'Nearby non-Towers take the strongest local multiplier once.'
          : 'Each Tower needs its own perk. Other shops keep their own earnings.');
}
$('startBlock').onclick = () => {
  $('mode').value = 'guaranteed';
  $('b').max = 160;
  $('b').step = 1;
  $('b').value = 131;
  $('q').value = 100;
  $('plan').value = 'starter';
  setBoard();
  inside = false;
  render();
};
$('example').onclick = () => {
  $('mode').value = 'proposal';
  $('b').max = 160;
  $('b').step = 1;
  $('b').value = 150;
  $('q').value = 40;
  $('plan').value = 'alt-core4';
  setBoard();
  inside = false;
  render();
};
$('move').onclick = () => {
  inside = !inside;
  focusIndex = activeBoard.nodes.find((n) => n.kind === (factoryMove(activeBoard.id) ? 'factory' : 'news')).i;
  zoomed = true;
  render();
};
$('roll').onclick = () => {
  drawNo++;
  sample();
};
$('plan').onchange = setBoard;
$('opponent').onchange = render;
$('mode').onchange = () => {
  const full = $('mode').value === 'guaranteed';
  const literal = rules().literal;
  $('b').max = literal ? 2500 : 160;
  $('b').step = literal ? 50 : 1;
  $('q').value = full ? 100 : 40;
  $('b').value = literal ? 1000 : full ? 131 : 150;
  render();
};
for (const id of ['q', 'b'])
  $(id).oninput = () => {
    if ($('mode').value === 'guaranteed') $('mode').value = 'shared';
    $('qOut').textContent = $('q').value + '%';
    $('bOut').textContent = mult(+$('b').value / 100);
    clearTimeout(schedule);
    schedule = setTimeout(render, 80);
  };
function spending() {
  const choice = study.rows[+$('capital').value],
    key = +$('benefit').value;
  const rank = choice.businesses.slice().sort((a, b) => b[key] - a[key]),
    win = rank[0];
  $('spendSummary').innerHTML =
    '<strong>' +
    win[1] +
    ' Towers and ' +
    win[2] +
    ' Factories</strong> lead this screen of ' +
    rank.length +
    ' affordable plans. The highest median is ' +
    mult(win[key] / choice.ref) +
    ' the income of the best pure-Tower purchase plan (' +
    money(choice.ref) +
    '/s). ' +
    rank.filter((p) => p[key] >= win[key] * 0.95).length +
    ' plans finish within 5% of the leader.';
  $('budget').innerHTML = table(
    ['Plan', 'Towers', 'Factories', 'Other shops', 'Median/s', 'Non-Tower share'],
    rank.slice(0, 7).map((r) => [nickname(r[0]), r[1], r[2], r[3], money(r[key]), pct(r[key + 1])]),
  );
}
function nickname(id) {
  if (id.startsWith('convert-')) return (id.includes('market') ? 'Market' : 'Factory') + ' mix ' + id.split('-')[1];
  if (named[id]) return named[id].split(' · ').pop();
  if (id.startsWith('frontier-')) return 'Six-type districts ' + id.split('-')[1];
  if (/^f\d/.test(id)) return 'Industrial blocks ' + id.slice(1).replace('-', ' / ');
  if (id.startsWith('blend-')) return 'Lemonade rows ' + id.slice(-1);
  if (id.startsWith('block-')) return 'Shared blocks ' + id.split('-')[1];
  return id.replaceAll('-', ' ');
}
function growth() {
  const i = +$('time').value;
  $('mins').textContent = study.times[i] + ' min';
  const titles = [
    '64 Towers only',
    '64 + 22 support',
    '47 + 42 support',
    '64 + 18 grouped',
    '59 + 25 grouped',
    '57 + 27 grouped',
    '59 + 25 · current rules',
  ];
  const rows = study.clock.map((v, n) => [titles[n], v.at[i][1], v.at[i][0], v.billion]);
  rows.sort((a, b) => b[2] - a[2]);
  $('progress').innerHTML = table(
    ['Target layout', 'Towers so far', 'Median/s', 'Median to $1B/s'],
    rows.map((r) => [r[0], r[1], money(r[2]), r[3] === null ? 'Over 6h' : r[3].toFixed(1) + ' min']),
  );
}
function career() {
  const sel = study.path.find((r) => r.id === $('path').value),
    i = +$('tier').value;
  $('stepVal').textContent = i + 41;
  const best = study.path.slice().sort((a, b) => b.metrics[i][0] - a.metrics[i][0])[0];
  const m = sel.metrics[i];
  $('stepSummary').innerHTML =
    '<strong>' +
    money(m[0]) +
    '/s at tier ' +
    (i + 41) +
    '</strong> · Lemonade earns ' +
    pct(m[1]) +
    ' of income and gets ' +
    pct(m[3]) +
    ' of new upgrade spending. Towers earn ' +
    pct(m[2]) +
    ' and get ' +
    pct(m[4]) +
    '.<br>Top median this tier among 28 fields is ' +
    money(best.metrics[i][0]) +
    '/s with ' +
    best.towers +
    ' Towers and ' +
    best.stands +
    ' stands.';
  $('mix').innerHTML = sel.metrics
    .map(
      ([income, p, t], j) =>
        '<div class="mixrow ' +
        (i === j ? 'selected' : '') +
        '"><span>L' +
        (41 + j) +
        '</span><div role="img" aria-label="Lemonade ' +
        pct(p) +
        ', Towers ' +
        pct(t) +
        ', other ' +
        pct(1 - p - t) +
        '" class="track"><i style="background:#e6b42e;width:' +
        p * 100 +
        '%"></i><i style="background:#3772ad;width:' +
        t * 100 +
        '%"></i><i style="background:#9aaea4;flex:1"></i></div><span>' +
        money(income) +
        '/s</span></div>',
    )
    .join('');
}
function idle() {
  const cap = +$('capacity').value,
    hours = +$('hours').value;
  $('storeVal').textContent = cap + '×';
  $('hoursVal').textContent = hours + 'h';
  const base = (study.unit * cap) / 200;
  const rows = ['frontier-47', 'alt-core36', 'frontier-64', 'pure-64'].map((id) => {
    const v = study.rate[id],
      fill = (v.fillHours200.p50 * cap) / 200;
    return [
      named[id],
      fill.toFixed(1) + 'h',
      mult(Math.min(1, hours / fill) / Math.min(1, hours / base)),
      pct(Math.max(0, 1 - fill / hours)),
      (v.fastestPrefixHours.p50 * 60).toFixed(1) + ' min',
    ];
  });
  $('idle').innerHTML = table(['Plan', 'Median to fill', 'Stored vs bare', 'Lost to cap', '5 levels'], rows);
}
function notes() {
  $('rules').innerHTML = table(
    ['Perk', 'Where it comes from', 'Effect tested'],
    [
      ['Legendary', 'Every paid shop · odds below', '10×, 25× or 100× income and storage'],
      ['Rush Hour', 'Visitor win', '10× for 10 minutes. Tested separately.'],
      ['Lucky Lemon', 'Free stand only', 'Nearby new builds have 50% better Legendary odds.'],
      ['Lemonade Row', 'Paid stands 40%', 'Three connected stands sell 50% faster. One must reach both others.'],
      [
        'Lunch Rush',
        'Pizza 35% · Coffee 25%',
        'Pairs sell 25% faster. Any owner also boosts nearby Towers and Factories by 25%.',
      ],
      ['Morning Edition', 'News 40% · Tower 15%', 'Paired shops save 15% on upgrades.'],
      ['Local Supply', 'Factory 20% · Market 30%', 'Paired shops earn 20% more per sale.'],
      [
        'Industrial Supply',
        'Factory 30% · Market 20%',
        'Other nearby buildings cost 10% less to build and upgrade. Replaces Shared Space.',
      ],
      ['Overtime', 'Coffee 30%', 'Nearby Towers get 12-minute Rush Hours. Tested separately.'],
      [
        'Corporate Sponsorship',
        'Tower 40% by default',
        'Multiply by 1.5 for each different non-Tower type within five tiles. No duplicate types.',
      ],
    ],
  );
  $('odds').innerHTML = table(
    ['Shop', '1–10', '11–20', '21–30', '31–40', '41+'],
    [5, 4.5, 4, 3.5, 1.5, 0.5, 0.1].map((p, i) => [
      catalog[Object.keys(symbols)[i]].title,
      ...[1, 2, 4, 8, 16].map(
        (n) => +((p / n) * ($('lucky').getAttribute('aria-pressed') === 'true' ? 1.5 : 1)).toFixed(7) + '%',
      ),
    ]),
  );
}
$('lucky').onclick = () => {
  const on = $('lucky').getAttribute('aria-pressed') !== 'true';
  $('lucky').setAttribute('aria-pressed', String(on));
  $('lucky').textContent = on ? 'Near Lucky Lemon · on' : 'Near Lucky Lemon';
  notes();
};
$('capital').innerHTML = study.rows.map(({ b }, i) => option(i, b >= 1e15 ? '$1 quadrillion' : money(b))).join('');
$('capital').value = 2;
$('path').innerHTML = ['blend-2', 'blend-3', 'blend-1', 'frontier-46', 'alt-core36', 'pure-64']
  .map((id) => {
    const b = study.path.find((x) => x.id === id);
    return option(id, b.towers + ' Towers · ' + b.stands + ' Lemonade Stands');
  })
  .join('');
$('path').onchange = career;
$('tier').oninput = career;
$('hours').oninput = $('capacity').oninput = idle;
$('time').oninput = growth;
$('capital').onchange = $('benefit').onchange = spending;
function go(page) {
  if (page === 'starter') $('startBlock').click();
  const valid = ['field', 'growth', 'vault', 'notes'];
  if (!valid.includes(page)) page = 'field';
  for (const id of valid) $(id).hidden = id !== page;
  for (const button of document.querySelectorAll('nav button'))
    button.setAttribute('aria-pressed', button.dataset.page === page);
}
for (const button of document.querySelectorAll('nav button'))
  button.onclick = () => {
    location.hash = button.dataset.page;
    go(button.dataset.page);
  };
window.addEventListener('hashchange', () => go(location.hash.slice(1)));
setBoard();
spending();
growth();
career();
idle();
notes();
go(location.hash.slice(1));

function inspectWinner(id) {
  $('plan').value = id;
  $('mode').value = 'guaranteed';
  $('b').max = 160;
  $('b').step = 1;
  $('q').value = 100;
  $('b').value = 131;
  setBoard();
  location.hash = 'field';
  go('field');
  window.scrollTo(0, 0);
}
function longDollar(value) {
  if (value < 1e15) return money(value);
  return logDollar(Math.log10(value));
}
function logDollar(x) {
  let exponent = Math.floor(x);
  let mantissa = +(10 ** (x - exponent)).toFixed(2);
  if (mantissa === 10) {
    mantissa = 1;
    exponent++;
  }
  return '$' + mantissa.toFixed(2) + ' × 10<sup>' + exponent + '</sup>';
}
const activeCycle = () => study.cycles[$('cadence').value];
const stageIndex = () => +$('season').value - 41;
const byKind = {
  press: 'Lemonade Stands',
  news: 'Newspaper Stalls',
  coffee: 'Coffee Shops',
  pizza: 'Pizza Shops',
  tower: 'Towers',
  market: 'Supermarkets',
  factory: 'Factories',
};
function season() {
  const i = stageIndex(),
    d = activeCycle(),
    c = d.leaders[i],
    best = d.rows.find((x) => x.id === c.top);
  const core = d.rows.find((x) => x.id === 'district-22-repeat-6-6'),
    focus = core.stages[i];
  const max = best.stages[i].median;
  $('seasonVal').textContent = 41 + i;
  const before = best.counts;
  $('champ').innerHTML =
    '<strong>' +
    nickname(c.top) +
    ' · ' +
    mult(c.ratio) +
    ' the income of the leading 64-Tower plan</strong><br>' +
    'The leader has ' +
    before.tower +
    ' Towers, ' +
    before.press +
    ' Lemonade Stands and ' +
    before.news +
    ' Newspaper Stalls. In the fixed 23-Tower mixed quadrants, ' +
    pct(focus.spendShare) +
    ' of this stage’s new spending goes to ' +
    byKind[focus.spend] +
    '. ' +
    byKind[focus.income] +
    ' earn the most at ' +
    pct(focus.incomeShare) +
    ' of income.';
  const refs = d.rows.filter((r) => d.examples.includes(r.id) || r.id === c.top);
  const reference = refs.findIndex((r) => r.id === 'frontier-64');
  refs[reference] = { id: c.rival, stages: { [i]: { median: c.median64 } } };
  $('ranking').innerHTML = refs
    .sort((a, b) => b.stages[i].median - a.stages[i].median)
    .map((r) => {
      const v = r.stages[i].median;
      return bar(
        named[r.id],
        longDollar(v) + '/s',
        v / max,
        r.id === c.top ? '#175644' : r.id === core.id ? '#916f18' : r.id === c.rival ? '#8b9490' : '#507ca7',
      );
    })
    .join('');
}
function elapsed() {
  const saving = $('early').checked;
  const target = +$('goal').value,
    i = target - 41,
    rows = activeCycle()
      [saving ? 'saving' : 'finishes'][$('pace').value].slice()
      .sort((a, b) => a.stage[i] - b.stage[i]);
  const best = rows[0],
    other = rows.find((x) => x.id === 'frontier-64' || x.id === 'adaptive-max-64');
  $('goalVal').textContent = target;
  const hours = (x) => x.toFixed(1) + 'h';
  const ratio = other.stage[i] / best.stage[i];
  $('finish').innerHTML =
    '<strong>' +
    named[best.id] +
    ' · ' +
    hours(best.stage[i]) +
    '</strong><br>' +
    'The faster of the two 64-Tower layouts took ' +
    hours(other.stage[i]) +
    '. The lead is ' +
    hours(other.stage[i] - best.stage[i]) +
    ' (' +
    pct(1 - 1 / ratio) +
    ' less time).';
  $('elapsed').innerHTML = table(
    ['Village', 'Income at 1h', saving ? 'First Vault' : 'All shops at 40', 'Unlock ' + target],
    rows.map((x) => [
      named[x.id],
      money(x.oneHour) + '/s',
      hours(saving ? x.firstFee : x.all40),
      hours(x.stage[i]),
    ]),
  );
}
function absurd() {
  const level = +$('absurd').value;
  const extra = level - 40;
  const gap = $('cadence').value === '654' ? 4 : 5;
  const middle = extra % gap,
    unit = Math.log10(8) / 5;
  const rate = Math.log10(112640000) + (extra - middle) * unit + Math.log10(1 + middle / 40);
  const limit = Math.log10(112640000 * 57600) + (extra - 1) * unit;
  $('exponents').innerHTML =
    '<strong>' +
    logDollar(rate) +
    '/s</strong> per Tower<br>Upgrade limit &nbsp; ' +
    logDollar(limit) +
    '<br>Vault capacity &nbsp; ' +
    logDollar(limit + Math.log10(512));
}
$('season').oninput = season;
$('viewChampion').onclick = () => inspectWinner(activeCycle().leaders[stageIndex()].top);
$('viewCore').onclick = () => inspectWinner('district-22-repeat-6-6');
$('goal').oninput = $('pace').onchange = $('early').onchange = elapsed;
$('absurd').onchange = absurd;
$('cadence').onchange = () => {
  season();
  elapsed();
  absurd();
};
season();
elapsed();
absurd();
