import { cash, compactCash, rateText, escape } from './format.js';
import { catalog, totals } from './economy.js';
import { perks as rules } from './perks.js';
import { icon } from './art.js';

// Public console commands return independent data. Destructive operations
// are always explicit and confirm the exact file, even from the console.
export function developerSaves(company, show, play) {
  const saves = company.saves;
  function legacy() {
    const rows = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key === 'coastal-grove-company-v1' || /^lemon-bay-company-v\d+$/.test(key)) rows.push(key);
      }
    } catch {
      /* blocked */
    }
    return rows;
  }
  return {
    get id() {
      return saves.id;
    },
    open: show,
    async list() {
      const rows = await saves.list();
      console.table(
        rows.map(
          ({
            id,
            name,
            compatible,
            current,
            archivedAt,
            vault,
            balance,
            rate,
            buildings,
            elapsedMs,
            actions,
          }) => ({
            id,
            name,
            status: !compatible
              ? 'Incompatible'
              : current
                ? 'Playing'
                : archivedAt !== null
                  ? 'Archived'
                  : 'Offline',
            vault,
            balance: compatible ? cash(balance) : '',
            income: compatible ? rateText(rate) : '',
            buildings,
            time: compatible ? duration(elapsedMs) : '',
            actions,
          }),
        ),
      );
      return rows;
    },
    newGame: saves.newGame,
    load: saves.load,
    archive: saves.archive,
    async delete(id) {
      const row = (await saves.list()).find((r) => r.id === id);
      if (!row) throw Error('Select a village UUID from list()');
      if (!window.confirm('Permanently delete “' + row.name + '” (' + id + ') and its entire history?'))
        return false;
      await saves.remove(id);
      return true;
    },
    legacy,
    deleteLegacy(key) {
      if (!legacy().includes(key)) throw Error('Unknown old save');
      if (!window.confirm('Permanently delete the incompatible file ' + key + '?')) return false;
      localStorage.removeItem(key);
      return true;
    },
    stats: saves.stats,
    state: saves.state,
    history: saves.history,
    leaderboard: saves.leaderboard,
    replay: play,
    async atTime(id, elapsedMs) {
      return (await saves.replay(id)).seek(elapsedMs);
    },
    async at(id, index) {
      return (await saves.replay(id)).step(index);
    },
  };
}

function duration(ms) {
  const s = Math.floor(ms / 1000),
    min = Math.floor(s / 60),
    hours = Math.floor(min / 60);
  const pad = (v) => String(v).padStart(2, '0');
  const days = Math.floor(hours / 24);
  return (days ? days + 'd ' : '') + (hours ? pad(hours % 24) + ':' : '') + pad(min % 60) + ':' + pad(s % 60);
}
const smallRate = (v) => (v >= 1e6 ? compactCash(v) + '/s' : rateText(v));
const metrics = {
  peakRate: ['Peak income', smallRate],
  peakBalance: ['Peak balance', compactCash],
  earned: ['Banked', compactCash],
  averageBankedRate: ['Average banked', smallRate],
  peakBuildings: ['Most buildings', String],
  peakLevel: ['Highest shop level', String],
  peakAutoRate: ['Peak crew income', smallRate],
  peakEmployees: ['Most employees', String],
  buildings: ['Buildings', String],
  employees: ['Employees', String],
  rate: ['Current income', smallRate],
  balance: ['Balance', compactCash],
  spent: ['Spent', compactCash],
  activeMs: ['Active time', duration],
  passiveMs: ['Passive time', duration],
  elapsedMs: ['Time played', duration],
  demolitions: ['Demolitions', String],
};
const button = (op, label, id = '', color = 'ivory', vault = 1) =>
  `<button class="key ${color}" data-run="${op}" data-id="${escape(id)}" data-vault="${vault}">${label}</button>`;
const close = `<button class="tool exit" data-run="close" aria-label="Close">${icon('x')}</button>`;

// Kept out of the main village HUD so recordings cannot trigger game actions.
export function libraryDialog(commands, persistent) {
  const dialog = document.createElement('dialog');
  dialog.id = 'villages';
  dialog.setAttribute('aria-labelledby', 'library-title');
  dialog.innerHTML = `<div class="board enter"><header><h2 id="library-title">My villages</h2>${close}</header>
    <div class="pages"><div class="library-body"></div><p role="alert" hidden></p></div></div>`;
  document.body.append(dialog);
  const body = dialog.querySelector('.library-body');
  const title = dialog.querySelector('h2');
  const error = dialog.querySelector('[role="alert"]');
  let metric = 'peakRate',
    level = 0,
    generation = 0;
  function render(heading, html) {
    title.textContent = heading;
    error.hidden = true;
    dialog.querySelector('.pages').scrollTop = 0;
    body.innerHTML = html;
  }
  function report(err) {
    error.textContent = err.message;
    error.hidden = false;
  }
  const back = () => button('all', 'My villages');
  async function all() {
    const token = ++generation;
    const rows = await commands.rows();
    if (token !== generation) return;
    const files = rows
      .map((r) => {
        const id = r.id,
          frozen = r.archivedAt !== null;
        const status = r.current ? 'Playing' : frozen ? 'Archived' : 'Offline';
        if (!r.compatible)
          return `<p>Older village · v${r.version} · Incompatible ${button('delete', 'Delete', id, 'danger')}</p>`;
        return `<article class="file${r.current ? ' selected' : ''}">
        <div class="file-title"><b>${escape(r.name)}</b><span>${status} · Vault ${r.vault}</span></div>
        <div class="file-summary">${compactCash(r.balance)} · ${smallRate(r.rate)} · ${r.buildings} ${r.buildings === 1 ? 'shop' : 'shops'} · ${duration(r.elapsedMs)}</div>
        <small>${new Date(r.asOf).toLocaleString()} · ${id.slice(0, 8)}</small>
        <div class="file-actions">${!r.current ? button('load', frozen ? 'Resume' : 'Load', id, 'green') : ''}
        ${button('replay', 'Replay', id, 'golden')}${button('stats', 'Records', id)}
        ${!frozen ? button('archive', 'Archive', id, 'text') : button('delete', 'Delete', id, 'danger')}</div>
      </article>`;
      })
      .join('');
    const old = commands
      .legacy()
      .map(
        (k) =>
          `<div class="old-file">Incompatible save · ${k} ${button('legacy', 'Delete', k, 'danger')}</div>`,
      )
      .join('');
    render(
      'My villages',
      `<div class="file-actions">${button('create', 'New village', '', 'green')}${button('board', 'Leaderboard')}</div>
      <p class="library-note">${
        persistent
          ? 'Saved on this device. Offline villages catch up when loaded. Archiving freezes time and earnings.'
          : 'Temporary session. Browser storage is unavailable.'
      }</p>${files}${old}`,
    );
  }

  async function details(id) {
    const token = ++generation;
    const stats = await commands.stats(id);
    if (token !== generation) return;
    render(
      stats.name + ' · Records',
      `<div class="file-actions">${back()}${button('replay', 'Replay', id, 'golden')}</div>
      <small class="file-id">${id}</small>
      <div class="file-totals">${Object.entries(metrics)
        .map(([k, [label, fmt]]) => `<div>${label}<b>${fmt(stats[k])}</b></div>`)
        .join('')}</div>
      <p class="library-note">${stats.actions} ${stats.actions === 1 ? 'action' : 'actions'} · ${stats.historyBytes.toLocaleString()} bytes of history ·
        ${compactCash(stats.overflow)} missed at capacity</p>
      <h3>Vault records</h3><small>Tap a level to replay from its first moment.</small>
      <div class="records-table"><table><thead><tr><th>Level</th><th>Time</th><th>Peak cash</th><th>Peak income</th><th>Shops</th></tr></thead>
      <tbody>${stats.vaults
        .map(
          (
            v,
          ) => `<tr><th><button class="stage-replay" data-run="replay" data-id="${id}" data-vault="${v.vault}" aria-label="Replay from Vault ${v.vault}">▶ ${v.vault}</button></th><td>${duration(v.elapsedMs)}</td><td>${compactCash(v.peakBalance)}</td>
        <td>${smallRate(v.peakRate)}</td><td>${v.peakBuildings}</td></tr>`,
        )
        .join('')}</tbody></table></div>
      <small>Active time counts the first minute after input while the village is visible. All other running time is passive.</small>`,
    );
  }
  async function board() {
    const token = ++generation;
    const race = metric === 'fastest';
    const key = race ? 'elapsedMs' : metric;
    const rows = await commands.leaderboard(key, { vault: level, ascending: race, completedOnly: race });
    if (token !== generation) return;
    render(
      'Local leaderboard',
      `<div class="file-actions">${back()}</div>
      <div class="file-filters"><label>Compare<select id="rank-metric">${Object.entries(metrics)
        .map(
          ([key, [label]]) => `<option value="${key}" ${key === metric ? 'selected' : ''}>${label}</option>`,
        )
        .join('')}
        <option value="fastest" ${race ? 'selected' : ''}>Fastest Vault clear</option></select></label>
      <label>Vault level<input id="rank-vault" type="number" min="1" placeholder="All" value="${level || ''}"></label></div>
      ${
        rows
          .map(
            (v, i) => `<article class="file rank"><b>${i + 1}</b><div><b>${escape(v.name)}</b>
        <small>${v.id.slice(0, 8)} · Vault ${v.vault}</small></div>
        <strong>${metrics[key][1](v[key])}</strong>${button('replay', 'Replay', v.id, 'golden', level || 1)}</article>`,
          )
          .join('') ||
        (race
          ? '<p>No village has completed this Vault level yet.</p>'
          : '<p>No village has reached this Vault level yet.</p>')
      }
      <small>${
        race
          ? 'Time from entering this level until buying the next Vault. Only completed levels count.'
          : 'Clear the level to compare whole runs.'
      } Archived villages are included.</small>`,
    );
  }
  dialog.addEventListener('change', (e) => {
    if (e.target.id === 'rank-vault') {
      level = Math.max(0, Math.trunc(Number(e.target.value)));
      if (!level && metric === 'fastest') metric = 'elapsedMs';
    } else if (e.target.id === 'rank-metric') {
      metric = e.target.value;
      if (metric === 'fastest' && !level) level = 1;
    } else return;
    board().catch(report);
  });
  dialog.addEventListener('submit', (e) => {
    e.preventDefault();
    commands
      .newGame(e.target.elements.name.value)
      .then(() => dialog.close())
      .catch(report);
  });
  dialog.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-run]');
    if (!b) return;
    const { run: command, id } = b.dataset;
    b.disabled = true;
    try {
      switch (command) {
        case 'close':
          dialog.close();
          break;
        case 'all':
          await all();
          break;
        case 'board':
          await board();
          break;
        case 'stats':
          await details(id);
          break;
        case 'create':
          render(
            'New village',
            `<form class="file-new"><label>Village name<input name="name" maxlength="48" placeholder="Lemon Bay"></label>
          <p>Your current village will keep earning offline.</p><div class="file-actions"><button class="key green">Start fresh</button></div></form>${back()}`,
          );
          body.querySelector('input').focus();
          break;
        case 'load':
          await commands.load(id);
          dialog.close();
          break;
        case 'replay':
          await commands.replay(id, { vault: Number(b.dataset.vault) });
          dialog.close();
          break;
        case 'archive':
          await commands.archive(id);
          await all();
          break;
        case 'delete':
          if (await commands.delete(id)) await all();
          break;
        case 'legacy':
          if (commands.deleteLegacy(id)) await all();
          break;
      }
    } catch (err) {
      report(err);
    } finally {
      b.disabled = false;
    }
  });
  return {
    show() {
      if (!dialog.open) dialog.showModal();
      return all().catch(report);
    },
    close: () => dialog.close(),
    get open() {
      return dialog.open;
    },
  };
}

function description(event) {
  if (!event) return 'A new village';
  const { action, kind, perks, value } = event;
  const site = event.after || event.before;
  const name = site?.name || catalog[kind].title;
  switch (action) {
    case 'build':
      return 'Built ' + name + (perks.legendary ? ' · Legendary ' + perks.legendary + '×' : '');
    case 'place':
      return 'Moved ' + name;
    case 'upgrade-vault':
      return 'Upgraded to Vault ' + site.level;
    case 'invest':
      return name + ' reached level ' + site.level;
    case 'collect':
      return 'Collected from ' + name;
    case 'hire':
      return 'Hired at ' + name;
    case 'toggle':
      return (site.auto ? 'Resumed ' : 'Paused ') + name;
    case 'demolish':
      return 'Demolished ' + name + ' · Level ' + site.level;
    case 'rush':
      return 'Started Rush Hour at ' + name;
    case 'rush-win':
      return name + ' · Rush Hour score ' + value;
  }
}

function consequence(event) {
  if (!event) return 'Every business starts on an empty plot';
  const { after, before, action, spent, deposited, rateBefore, rate } = event;
  const notes = [];
  if (spent) notes.push('Spent ' + compactCash(spent));
  if (deposited) notes.push('Banked ' + compactCash(deposited));
  if (action === 'build') {
    const rolled = Object.keys(after.perks).filter((k) => k !== 'legendary');
    if (rolled.length) notes.push(rolled.map((k) => rules[k].name).join(' + '));
    if (after.kind === 'tower') notes.push('Corporate Sponsorship');
  }
  if (action === 'demolish') {
    if (before.till) notes.push('Gave up ' + compactCash(before.till));
    if (before.perks.legendary) notes.push('Lost ' + before.perks.legendary + '× Legendary');
    if (before.manager) notes.push('Employee left');
  }
  if (action === 'toggle') notes.push(after.auto ? 'Automatic deposits' : 'Manual collection');
  if (action === 'rush-win') notes.push(after.perks.rushHour.factor + '× sales');
  if (rateBefore !== rate) notes.push(smallRate(rateBefore) + ' → ' + smallRate(rate));
  return notes.join(' · ') || 'Village income ' + smallRate(rate);
}

export function playback(movie, exit) {
  const el = document.createElement('section');
  el.id = 'time-lapse';
  el.setAttribute('aria-label', 'Village replay');
  const speeds = [0.25, 0.5, 1, 2, 5, 10, 30, 60, 300, 600, 3600, 86400];
  const initial = movie.duration > 60000 ? 10 : 1;
  el.innerHTML = `<output class="film-marker" hidden></output><div class="film-title"><span>Replay · ${escape(movie.name)}</span>
    <strong></strong><button data-film="exit">Exit replay</button></div>
    <div class="film-controls">
    <div class="film-caption"><b></b><span></span></div><div class="film-detail"></div>
    <input type="range" aria-label="Replay position" min="0" max="${movie.duration || 1}" value="0" step="1">
    <div class="film-buttons"><button data-film="prev" aria-label="Previous action">|◀</button>
    <button data-film="toggle">Pause</button><button data-film="next" aria-label="Next action">▶|</button>
    <select aria-label="Replay speed">${speeds.map((x) => `<option value="${x}" ${x === initial ? 'selected' : ''}>${x}×</option>`).join('')}</select>
    <label><input type="checkbox" checked> Skip waits</label><time></time></div></div>`;
  document.body.append(el);
  const get = (s) => el.querySelector(s);
  const toggle = get('[data-film="toggle"]'),
    slider = get('[type="range"]'),
    speed = get('select'),
    skip = get('[type="checkbox"]');
  const prev = get('[data-film="prev"]'),
    next = get('[data-film="next"]');
  const marker = get('.film-marker');
  let position = movie.last?.elapsedMs ?? 0,
    playing = true,
    last,
    prior = -1,
    nextPaint = 0,
    dwell = 0;
  function draw(now = 0) {
    const { index, state, events } = movie;
    if (now && prior === index && now < nextPaint) return;
    nextPaint = now + 80;
    if (prior !== index) {
      const e = movie.last;
      get('.film-caption b').textContent = description(e);
      get('.film-detail').textContent = consequence(e);
      get('.film-caption span').textContent =
        index + ' / ' + events.length + (events.length === 1 ? ' action' : ' actions');
      marker.hidden = !e;
      if (e) {
        marker.classList.toggle('retired', !e.after);
        marker.textContent = e.after ? 'Lv. ' + e.after.level : 'Removed';
      }
      prior = index;
      dwell = 0;
    }
    slider.value = Math.round(position);
    get('strong').textContent =
      'Vault ' +
      state.sites.vault.level +
      ' · ' +
      compactCash(state.coins) +
      ' · ' +
      smallRate(totals(state).rate);
    get('time').textContent = duration(position) + ' / ' + duration(movie.duration);
    toggle.textContent = playing
      ? 'Pause'
      : position >= movie.duration && index === events.length
        ? 'Restart'
        : 'Play';
    prev.disabled = !index && !position;
    next.disabled = index === events.length && position >= movie.duration;
  }
  function move(index) {
    playing = false;
    if (index > movie.events.length) {
      position = movie.duration;
      movie.seek(position);
    } else {
      movie.step(Math.max(0, index));
      position = movie.events[index - 1]?.elapsedMs ?? 0;
    }
    draw();
  }
  el.addEventListener('click', (e) => {
    switch (e.target.dataset.film) {
      case 'toggle':
        if (!playing && position >= movie.duration && movie.index === movie.events.length) move(0);
        playing = !playing;
        last = null;
        draw();
        break;
      case 'prev':
        move(position > (movie.last?.elapsedMs ?? 0) ? movie.index : movie.index - 1);
        break;
      case 'next':
        move(movie.index + 1);
        break;
      case 'exit':
        exit();
        break;
    }
  });
  slider.addEventListener('input', () => {
    playing = false;
    position = Math.min(movie.duration, Number(slider.value));
    movie.seek(position);
    draw();
  });
  draw();
  toggle.focus({ preventScroll: true });
  return {
    get state() {
      return movie.state;
    },
    get index() {
      return movie.index;
    },
    locate(roof, project) {
      const e = movie.last;
      if (!e) return;
      const [x, y] = e.after ? roof(e.id) : project(e.before.plot, 1);
      marker.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%, -112%)';
    },
    dispose() {
      el.remove();
    },
    update(now) {
      if (playing && last != null) {
        const factor = Number(speed.value);
        const delta = Math.min(200, now - last);
        dwell += delta;
        let target = position + delta * factor;
        if (skip.checked) {
          // Compress long pauses. Keep simultaneous decisions legible too.
          const upcoming = movie.events[movie.index]?.elapsedMs ?? movie.duration;
          const hold = 1100 / Math.pow(factor, 0.25);
          target = Math.min(upcoming, Math.max(target, upcoming - factor * hold * 1.25));
          if (movie.index && target >= upcoming && dwell < hold) {
            last = now;
            return;
          }
        }
        position = Math.min(movie.duration, target);
        movie.seek(position, skip.checked ? movie.index + 1 : movie.events.length);
        playing = position < movie.duration || movie.index < movie.events.length;
        draw(playing ? now : 0);
      }
      last = now;
    },
  };
}
