import { sound } from '../runtime/sound.js';
import { icon } from '../interface/art.js';
import { escape } from '../interface/format.js';
import { ROUND_LIMIT, RUSH_FACTOR, RUSH_TIME, RUSH_STEP, MAX_RUSH, rushFactor } from '../mechanics/rush.js';
import { alarm } from '../interface/rush-ui.js';
import { multiplier, round } from './games.js';
import { board, pulse, scaleBar } from './boards.js';
import { controls, focus, isActionKey } from './input.js';

const minutes = RUSH_TIME / 60000;
const points = (n) => n.toLocaleString('en-US');

function preventRepeat(event) {
  if (event.repeat && isActionKey(event.key)) event.preventDefault();
}

export function play(panel, site, opened, finish) {
  // Only the first round awards a prize.
  let active = attempt(panel, site, opened, finish, offerPractice, 0);
  // Release the old board while the score screen is open. Keep only the best score.
  function offerPractice(best) {
    active.dispose();
    active = null;
    return () => {
      active = attempt(panel, site, Date.now(), null, offerPractice, best);
    };
  }
  return {
    update: (now) => active?.update(now),
    dispose: () => active?.dispose(),
  };
}

function attempt(panel, site, opened, finish, rematch, best) {
  const { game: g, update: step, tap } = round(site.kind);
  const practice = !finish;
  sound(7);
  const goal = points(g.goal);
  const practiceTitle = () => (g.score > best ? 'New best!' : 'Target beaten!');
  const reward = practice
    ? `<b>Best ${points(best)} pts</b><small>No bonus in practice</small>`
    : `<b>${icon('coin')} At least ${RUSH_FACTOR}× sales · ${minutes} min</b><small>Closing forfeits this rush</small>`;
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
        <p id="rush-hint">${g.hint} </p>
        <div class="rush-score" role="status">
          <span><b>0</b> / ${goal} pts</span>
          <span class="rush-chain"><span></span><b>1×</b><i></i></span>
        </div>
        <div class="rush-meter"><i></i></div>
      </div>
      <div class="playfield play-${g.kind}" role="group" aria-label="${g.title}" aria-describedby="rush-hint"></div>
      <div class="rush-reward">${reward}</div>
    </div>
  </div>`;
  const [exit, body, clock, hint, pointsBox, chain, bar, field, footer] = panel.querySelectorAll(
    '.exit, .rush-body, time, #rush-hint, .rush-score > span, .rush-meter i, .playfield, .rush-reward',
  );
  const score = pointsBox.firstElementChild;
  const paint = board(field, g, hint);
  const [streak, factor, pace] = chain.children;
  const timer = clock.parentElement;
  // Keep motion continuous and honor the deadline after sleep.
  const origin = performance.now() - Math.max(0, Date.now() - opened);
  let closed = false, expired = false, tier = 0, displayed = 0;
  let reveal, last, lastChain, second;

  function result() {
    sound(8, !practice && tier);
    const high = Math.max(g.score, best);
    let title, message;
    if (g.result === 'time') {
      title = 'Time’s up!';
      const gap = g.goal - g.score;
      message = g.score
        ? points(gap) + (gap === 1 ? ' pt' : ' pts') + ' short of ' + goal
        : 'Score ' + goal + ' pts to win';
    } else if (!tier) {
      title = 'Rush expired';
      message = 'No bonus this visit';
    } else if (practice) {
      title = practiceTitle();
      message = 'Best ' + points(high) + ' pts';
    } else {
      title = 'Rush Hour won!';
      message = icon('coin') + ' ' + tier + '× sales for ' + minutes + ' minutes';
    }
    body.className = 'rush-result' + (tier ? ' victory' : '');
    body.innerHTML = `<div class="rush-medal">${icon(site.kind)}</div>
      <h3>${title}</h3><b>${g.title} · ${points(g.score)} pts</b>
      <p>${message}</p>
      <div class="rush-actions">
        <button class="key ${practice ? 'ivory' : 'green'}" data-do="close">Back to village</button>
        <button class="key ${practice ? 'green' : 'ivory'}" data-practice>${practice ? 'Play again' : 'Practice'}</button>
      </div>`;
    body.setAttribute('role', 'status');
    body.addEventListener('keydown', preventRepeat);
    const [back, again] = body.querySelectorAll('button');
    again.addEventListener('click', rematch(high), { once: true });
    focus(practice ? again : back);
  }

  function secure(earned) {
    if (!tier) {
      exit.ariaLabel = 'Close';
      footer.classList.add('secured');
      pointsBox.classList.add('secured');
    }
    tier = earned;
    if (!practice) {
      const threshold = g.goal + (tier + 1 - RUSH_FACTOR) * RUSH_STEP;
      const nextTier = tier < MAX_RUSH ? tier + 1 + '× at ' + points(threshold) : 'Maximum bonus';
      footer.innerHTML = `<b>${icon('coin')} ${tier}× secured</b><small>${nextTier}</small>`;
    }
    if (!practice || best > g.score) pulse(footer.firstChild, { scale: [1, 1.1, 1] });
  }

  function update(now, index) {
    if (closed || g.result) return;
    const t = Math.max(displayed, now - opened, performance.now() - origin);
    if (index != null) tap(index, t, displayed);
    step(t);
    const changed = last !== g.feedback;
    paint(t, changed);
    displayed = t;
    const remaining = Math.max(0, Math.min(g.seconds * 1000, (g.end ?? ROUND_LIMIT) - t));
    const tenths = Math.ceil(remaining / 100);
    if (second !== tenths) {
      second = tenths;
      clock.textContent = (tenths / 10).toFixed(1) + 's';
      timer.classList.toggle('last-seconds', tenths <= 50);
    }
    if (lastChain !== g.chain) {
      lastChain = g.chain;
      streak.textContent = 'Streak ' + lastChain;
      const text = multiplier(lastChain) + '×';
      if (factor.textContent !== text) factor.textContent = text;
      chain.classList.toggle('hot', lastChain >= 4);
      pace.hidden = !lastChain;
      if (lastChain === 4 || lastChain === 8) pulse(factor, { scale: [1, 1.24, 1] });
    }
    if (lastChain) scaleBar(pace, Math.max(0, (g.until - t) / g.chainTime));
    if (changed) {
      last = g.feedback;
      if (last?.points < 0) pulse(timer, [{ backgroundColor: '#fe3b13' }, {}], 330);
      else if (last?.points > 0) {
        score.textContent = points(g.score);
        scaleBar(bar, Math.min(1, g.score / g.goal));
        const earned = rushFactor(g.score);
        if (earned > tier && !expired) {
          expired = !practice && !finish(g.score);
          if (closed) return;
          if (!expired) secure(earned);
        }
        if (practice && tier) {
          const label = practiceTitle();
          if (footer.lastChild.textContent !== label) footer.lastChild.textContent = label;
        }
      }
      if (!g.result && last?.points) sound(last.points < 0 ? 6 : 5);
    }
    if (g.result) {
      if (!practice) finish(0);
      if (closed) return;
      exit.ariaLabel = 'Close';
      reveal = setTimeout(result, 300);
    }
  }
  const unbind = controls(field, g, (i) => update(Date.now(), i));
  if (!panel.open) panel.showModal();
  focus(field.querySelector('button'));
  update(opened);
  return {
    update,
    dispose() {
      sound(8);
      closed = true;
      clearTimeout(reveal);
      unbind();
    },
  };
}
