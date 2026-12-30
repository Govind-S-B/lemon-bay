import { icon } from '../art.js';
import { escape } from '../format.js';
import { ROUND_LIMIT, RUSH_FACTOR, RUSH_TIME, RUSH_STEP, MAX_RUSH, rushFactor } from '../rush.js';
import { alarm } from '../rush-ui.js';
import { multiplier, round } from './games.js';
import { board, pulse } from './boards.js';
import { controls } from './input.js';
import { food } from './art.js';

const minutes = RUSH_TIME / 60000;
const points = (n) => n.toLocaleString('en-US');
const fruit = ['lemons', 'strawberries', 'grapes', 'pears'];

export function play(panel, site, opened, finish) {
  // Only the first round can award a prize. Rematches keep the best score
  // for this dialog without writing to the village save.
  let active;
  function practice(best) {
    active.dispose();
    active = attempt(panel, site, Date.now(), null, practice, best);
  }
  active = attempt(panel, site, opened, finish, practice, 0);
  return {
    update: (now) => active.update(now),
    dispose: () => active.dispose(),
  };
}

function attempt(panel, site, opened, finish, replay, best) {
  const { game: g, update: step, tap } = round(site.kind);
  const practice = !finish;
  const reward = practice
    ? `<b>Best ${points(best)} pts</b><small>No bonus in practice</small>`
    : `<b>${icon('coin')} At least ${RUSH_FACTOR}× sales · ${minutes} min</b><small>Closing forfeits this rush</small>`;
  const prompt =
    g.kind === 'press'
      ? '<b class="order-fruit"></b>'
      : g.kind === 'tower'
        ? '<b class="next-floor"></b>'
        : '';
  panel.innerHTML = `<div class="board enter rush-board">
    <header>${alarm}<h2 id="panel-title">${practice ? 'Practice' : 'Rush Hour'}</h2>
      <button class="tool exit" data-do="close" aria-label="${practice ? 'Close practice' : 'Close and forfeit this rush'}">${icon('x')}</button>
    </header>
    <div class="rush-body">
      <div class="rush-intro">
        <div class="rush-heading">${icon(site.kind)}
          <div><strong>${g.title}</strong><small>${escape(site.name)}</small></div>
          <span class="rush-time">${icon('clock')}<time role="timer"></time></span>
        </div>
        <p id="rush-hint">${g.hint} ${prompt}</p>
        <div class="rush-score" role="status">
          <span><b>0</b> / ${points(g.goal)} pts</span>
          <span class="rush-chain"><span></span><b>1×</b><i></i></span>
        </div>
        <div class="rush-meter"><i></i></div>
      </div>
      <div class="playfield play-${g.kind}" role="group" aria-label="${g.title}" aria-describedby="rush-hint"></div>
      <div class="rush-reward">${reward}</div>
    </div>
  </div>`;
  const field = panel.querySelector('.playfield');
  const paint = board(field, g);
  const score = panel.querySelector('.rush-score b');
  const chain = panel.querySelector('.rush-chain');
  const factor = chain.querySelector('b');
  const pace = chain.querySelector('i');
  const bar = panel.querySelector('.rush-meter i');
  const clock = panel.querySelector('time');
  const order = panel.querySelector('.order-fruit');
  const next = panel.querySelector('.next-floor');
  const footer = panel.querySelector('.rush-reward');
  const exit = panel.querySelector('.exit');
  // Use a continuous clock for motion and respect the company deadline
  // after sleep or a suspended tab.
  const origin = performance.now() - Math.max(0, Date.now() - opened);
  let closed = false,
    done = false,
    tier = 0,
    expired = false,
    displayed = 0,
    reveal,
    last,
    lastChain,
    lastNext,
    second;

  function result() {
    const won = g.result === 'won' && tier > 0;
    let title, message;
    if (g.result === 'time') {
      title = 'Time’s up!';
      const gap = g.goal - g.score;
      message = g.score
        ? points(gap) + (gap === 1 ? ' pt' : ' pts') + ' short of ' + points(g.goal)
        : 'Score ' + points(g.goal) + ' pts to win';
    } else if (!tier) {
      title = 'Rush expired';
      message = 'No bonus this visit';
    } else if (practice) {
      title = g.score > best ? 'New best!' : 'Target beaten!';
      message = 'Best ' + points(Math.max(g.score, best)) + ' pts';
    } else {
      title = 'Rush Hour won!';
      message = icon('coin') + ' ' + tier + '× sales for ' + minutes + ' minutes';
    }
    const body = panel.querySelector('.rush-body');
    body.className = 'rush-result' + (won ? ' victory' : '');
    body.innerHTML = `<div class="rush-medal">${icon(site.kind)}</div>
      <h3>${title}</h3><b>${g.title} · ${points(g.score)} pts</b>
      <p>${message}</p>
      <div class="rush-actions">
        <button class="key ${practice ? 'ivory' : 'green'}" data-do="close">Back to village</button>
        <button class="key ${practice ? 'green' : 'ivory'}" data-practice>${practice ? 'Play again' : 'Practice'}</button>
      </div>`;
    body.setAttribute('role', 'status');
    body.addEventListener('keydown', (event) => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    });
    body
      .querySelector('[data-practice]')
      .addEventListener('click', () => replay(Math.max(g.score, best)), { once: true });
    body.querySelector('.green').focus({ preventScroll: true });
  }

  function update(now, index) {
    if (closed || done) return;
    const t = Math.max(displayed, now - opened, performance.now() - origin);
    if (index != null) tap(index, t, displayed);
    step(t);
    paint(t);
    displayed = t;
    const remaining = Math.max(0, Math.min(g.seconds * 1000, (g.end ?? ROUND_LIMIT) - t));
    const tenths = Math.ceil(remaining / 100);
    if (second !== tenths) {
      second = tenths;
      clock.textContent = (tenths / 10).toFixed(1) + 's';
      clock.parentElement.classList.toggle('last-seconds', tenths <= 50);
    }
    if (next && g.next !== lastNext) {
      lastNext = g.next;
      next.textContent = g.index === 12 ? 'Clear!' : (g.down ? 'Down ' : 'Up ') + g.next;
    }
    if (lastChain !== g.chain) {
      lastChain = g.chain;
      chain.firstChild.textContent = 'Streak ' + g.chain;
      factor.textContent = multiplier(g.chain) + '×';
      chain.classList.toggle('hot', g.chain >= 4);
      pace.hidden = !g.chain;
      if (g.chain === 4 || g.chain === 8) pulse(factor, { scale: [1, 1.24, 1] });
    }
    if (g.chain) pace.style.transform = 'scaleX(' + Math.max(0, (g.until - t) / g.chainTime) + ')';
    if (last !== g.feedback) {
      last = g.feedback;
      if (last?.points > 0) {
        score.textContent = points(g.score);
        bar.style.transform = 'scaleX(' + Math.min(1, g.score / g.goal) + ')';
      }
      if (order) order.innerHTML = food(g.fruit) + fruit[g.fruit];
      if (last?.points < 0) pulse(clock.parentElement, [{ backgroundColor: '#fe3b13' }, {}], 330);
      // Save each new reward tier immediately, including on the very
      // last move. Neither practice nor a repeat score extends the bonus.
      const earned = rushFactor(g.score);
      if (earned > tier && !expired) {
        const saved = practice || finish(g.score);
        if (closed) return;
        if (saved) {
          tier = earned;
          exit.ariaLabel = 'Close';
          footer.classList.add('secured');
          score.parentElement.classList.add('secured');
          if (!practice) {
            const threshold = g.goal + (tier + 1 - RUSH_FACTOR) * RUSH_STEP;
            const nextTier = tier < MAX_RUSH ? tier + 1 + '× at ' + points(threshold) : 'Maximum bonus';
            footer.innerHTML = `<b>${icon('coin')} ${tier}× secured</b><small>${nextTier}</small>`;
          }
          if (!practice || best > g.score) pulse(footer.firstChild, { scale: [1, 1.1, 1] });
        } else expired = true;
      }
      if (practice && tier) {
        const label = g.score > best ? 'New best!' : 'Target beaten!';
        if (footer.lastChild.textContent !== label) footer.lastChild.textContent = label;
      }
    }
    if (g.result) {
      done = true;
      if (!practice) finish(0);
      if (closed) return;
      exit.ariaLabel = 'Close';
      reveal = setTimeout(result, 300);
    }
  }
  const unbind = controls(field, g, (i) => update(Date.now(), i));
  if (!panel.open) panel.showModal();
  field.querySelector('button').focus({ preventScroll: true });
  update(opened);
  return {
    update,
    dispose() {
      closed = true;
      clearTimeout(reveal);
      unbind();
    },
  };
}
