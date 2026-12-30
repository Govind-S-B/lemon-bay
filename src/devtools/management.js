import { compactCash, smallRate, escape, htmlList, write } from '../interface/format.js';
import { villageRate, revision } from '../mechanics/economy.js';
import { perks as rules } from '../mechanics/perks.js';
import { icon } from '../interface/art.js';
import { duration, saveStatus } from './library.js';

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
const replay = (id, level) => button('replay', 'Replay', id, 'golden', level || 1);
const back = button('all', 'My villages');
const option = (key, label, current) =>
  `<option value="${key}" ${key === current ? 'selected' : ''}>${label}</option>`;
const fields = Object.entries(metrics);
const count = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');
const close = `<button class="tool exit" data-run="close" aria-label="Close">${icon('x')}</button>`;

// Kept out of the main village HUD so recordings cannot trigger game actions.
export function libraryDialog(commands, persistent) {
  const dialog = document.createElement('dialog');
  dialog.id = 'villages';
  dialog.setAttribute('aria-labelledby', 'library-title');
  dialog.innerHTML = `<div class="board enter"><header><h2 id="library-title">My villages</h2>${close}</header>
    <div class="pages"><div class="library-body"></div><p role="alert" hidden></p></div></div>`;
  document.body.append(dialog);
  const [body, title, error, pages] = ['.library-body', 'h2', '[role=alert]', '.pages']
    .map(s => dialog.querySelector(s));
  let metric = 'peakRate', level = 0, generation = 0;
  function render(heading, html) {
    title.textContent = heading;
    error.hidden = true;
    pages.scrollTop = 0;
    body.innerHTML = html;
  }
  function report(err) {
    error.textContent = err.message;
    error.hidden = false;
  }
  async function read(request, paint) {
    const token = ++generation;
    try {
      const data = await request();
      if (token === generation) paint(data);
    } catch (err) {
      if (token === generation) report(err);
    }
  }
  const all = () => read(commands.rows, list);
  function list(rows) {
    const files = htmlList(rows, (r) => {
      const { id, current } = r;
      const frozen = r.archivedAt !== null;
      const remove = button('delete', 'Delete', id, 'danger');
      if (!r.compatible) return `<p>${escape(r.name || 'Older village')} · ${escape(id.slice(0, 8))} · v${escape(String(r.version))} · Incompatible ${remove}</p>`;
      return `<article class="file${current ? ' selected' : ''}">
        <div class="file-title"><b>${escape(r.name)}</b><span>${saveStatus(r)} · Vault ${r.vault}</span></div>
        <div class="file-summary">${compactCash(r.balance)} · ${smallRate(r.rate)} · ${count(r.buildings, 'shop')} · ${duration(r.elapsedMs)}</div>
        <small>${new Date(r.asOf).toLocaleString()} · ${id.slice(0, 8)}</small>
        <div class="file-actions">${!current ? button('load', frozen ? 'Resume' : 'Load', id, 'green') : ''}
        ${replay(id)}${button('stats', 'Records', id)}
        ${frozen ? remove : button('archive', 'Archive', id, 'text')}</div>
      </article>`;
    });
    const old = htmlList(commands.legacy(), k =>
      `<div class="old-file">Incompatible save · ${escape(k)} ${button('legacy', 'Delete', k, 'danger')}</div>`);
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

  function details(id) {
    return read(() => commands.stats(id), stats => render(
      stats.name + ' · Records',
      `<div class="file-actions">${back}${replay(id)}</div>
      <small class="file-id">${id}</small>
      <div class="file-totals">${htmlList(fields, ([k, [label, fmt]]) =>
        `<div>${label}<b>${fmt(stats[k])}</b></div>`)}</div>
      <p class="library-note">${count(stats.actions, 'action')} · ${stats.historyBytes.toLocaleString()}-byte action log ·
        ${compactCash(stats.overflow)} missed at capacity</p>
      <h3>Vault records</h3><small>Tap a level to replay from its first moment.</small>
      <div class="records-table"><table><thead><tr><th>Level</th><th>Time</th><th>Peak cash</th><th>Peak income</th><th>Shops</th></tr></thead>
      <tbody>${htmlList(stats.vaults, v =>
        `<tr><th><button class="stage-replay" data-run="replay" data-id="${id}" data-vault="${v.vault}" aria-label="Replay from Vault ${v.vault}">▶ ${v.vault}</button></th><td>${duration(v.elapsedMs)}</td><td>${compactCash(v.peakBalance)}</td>
        <td>${smallRate(v.peakRate)}</td><td>${v.peakBuildings}</td></tr>`)}</tbody></table></div>
      <small>Active time counts the first minute after input while the village is visible. All other running time is passive.</small>`,
    ));
  }
  function board() {
    const race = metric === 'fastest';
    const key = race ? 'elapsedMs' : metric;
    const request = () => commands.leaderboard(key, { vault: level, ascending: race, completedOnly: race });
    return read(request, rows => render(
      'Local leaderboard',
      `<div class="file-actions">${back}</div>
      <div class="file-filters"><label>Compare<select id="rank-metric">${htmlList(fields, ([k, [label]]) => option(k, label, metric))}
        ${option('fastest', 'Fastest Vault clear', metric)}</select></label>
      <label>Vault level<input id="rank-vault" type="number" min="1" placeholder="All" value="${level || ''}"></label></div>
      ${htmlList(rows, (v, i) =>
        `<article class="file rank"><b>${i + 1}</b><div><b>${escape(v.name)}</b>
        <small>${v.id.slice(0, 8)} · Vault ${v.vault}</small></div>
        <strong>${metrics[key][1](v[key])}</strong>${replay(v.id, level)}</article>`) ||
        `<p>No village has ${race ? 'completed' : 'reached'} this Vault level yet.</p>`}
      <small>${
        race
          ? 'Time from entering this level until buying the next Vault. Only completed levels count.'
          : 'Clear the level to compare whole runs.'
      } Archived villages are included.</small>`,
    ));
  }
  dialog.addEventListener('change', ({ target: { id, value } }) => {
    if (id === 'rank-vault') {
      level = Math.max(0, Math.trunc(Number(value)));
      if (!level && metric === 'fastest') metric = 'elapsedMs';
    } else if (id === 'rank-metric') {
      metric = value;
      if (metric === 'fastest' && !level) level = 1;
    } else return;
    board();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return; // Another show can precede this queued event.
    generation++;
    body.innerHTML = '';
  });
  const closeDialog = () => dialog.close();
  dialog.addEventListener('submit', (e) => {
    e.preventDefault();
    commands.newGame(e.target.elements.name.value).then(closeDialog).catch(report);
  });
  const menu = {
    close: closeDialog,
    all, board, stats: details,
    create() {
      generation++; // A late read must not replace the name being edited.
      render('New village',
        `<form class="file-new"><label>Village name<input name="name" maxlength="48" placeholder="Lemon Bay"></label>
          <p>Your current village will keep earning offline.</p><div class="file-actions"><button class="key green">Start fresh</button></div></form>${back}`);
      body.querySelector('input').focus();
    },
    load: id => commands.load(id).then(closeDialog),
    replay: (id, vault) => commands.replay(id, { vault: Number(vault) }).then(closeDialog),
    archive: id => commands.archive(id).then(all),
    delete: async id => (await commands.delete(id)) && all(),
    legacy: id => commands.deleteLegacy(id) && all(),
  };
  dialog.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-run]');
    if (!b) return;
    const { run, id, vault } = b.dataset;
    b.disabled = true;
    try {
      await menu[run](id, vault);
    } catch (err) {
      report(err);
    } finally {
      b.disabled = false;
    }
  });
  return {
    show() {
      if (!dialog.open) dialog.showModal();
      return all();
    },
    close: closeDialog,
    get open() { return dialog.open; },
  };
}

const verbs = { place: 'Moved ', collect: 'Collected from ', hire: 'Hired at ', rush: 'Started Rush Hour at ' };

// A decision has an after-state except when the building was demolished.
function caption(event) {
  if (!event) return ['A new village', 'Every business starts on an empty plot'];
  const { action, spent, deposited, rateBefore, rate } = event;
  const { name, level, perks, kind, auto, till, manager } = event.after || event.before;
  const notes = [];
  if (spent) notes.push('Spent ' + compactCash(spent));
  if (deposited) notes.push('Banked ' + compactCash(deposited));
  let title;
  if (action === 'build') {
    title = 'Built ' + name + (perks.legendary ? ' · Legendary ' + perks.legendary + '×' : '');
    const rolled = Object.keys(perks).filter(k => k !== 'legendary');
    if (rolled.length) notes.push(rolled.map(k => rules[k].name).join(' + '));
    if (kind === 'tower') notes.push(rules.corporateSponsorship.name);
  } else if (action === 'toggle') {
    title = (auto ? 'Resumed ' : 'Paused ') + name;
    notes.push(auto ? 'Automatic deposits' : 'Manual collection');
  } else if (action === 'demolish') {
    title = 'Demolished ' + name + ' · Level ' + level;
    if (till) notes.push('Gave up ' + compactCash(till));
    if (perks.legendary) notes.push('Lost ' + perks.legendary + '× Legendary');
    if (manager) notes.push('Employee left');
  } else if (action === 'rush-win') {
    title = name + ' · Rush Hour score ' + event.value;
    notes.push(perks.rushHour.factor + '× sales');
  } else if (action === 'upgrade-vault') title = 'Upgraded to Vault ' + level;
  else if (action === 'invest') title = name + ' reached level ' + level;
  else if (verbs[action]) title = verbs[action] + name;
  if (rateBefore !== rate) notes.push(smallRate(rateBefore) + ' → ' + smallRate(rate));
  return [title, notes.join(' · ') || 'Village income ' + smallRate(rate)];
}

export function playback(movie, exit) {
  const el = document.createElement('section');
  el.id = 'time-lapse';
  el.setAttribute('aria-label', 'Village replay');
  const speeds = [0.25, 0.5, 1, 2, 5, 10, 30, 60, 300, 600, 3600, 86400];
  const { length, duration: end } = movie;
  const initial = end > 60000 ? 10 : 1;
  el.innerHTML = `<output class="film-marker" hidden></output><div class="film-title"><span>Replay · ${escape(movie.name)}</span>
    <strong></strong><button data-film="exit">Exit replay</button></div>
    <div class="film-controls">
    <div class="film-caption"><b></b><span></span></div><div class="film-detail"></div>
    <input type="range" aria-label="Replay position" min="0" max="${end || 1}" value="0" step="1">
    <div class="film-buttons"><button data-film="prev" aria-label="Previous action">|◀</button>
    <button data-film="toggle">Pause</button><button data-film="next" aria-label="Next action">▶|</button>
    <select aria-label="Replay speed">${htmlList(speeds, x => option(x, x + '×', initial))}</select>
    <label><input type="checkbox" checked> Skip waits</label><time></time></div></div>`;
  document.body.append(el);
  const [marker, summary, title, counter, detail, slider, prev, toggle, next, speed, skip, time] =
    el.querySelectorAll('output, strong, .film-caption > *, .film-detail, input, .film-buttons button, select, time');
  const endTime = duration(end);
  const actionTime = () => movie.last?.elapsedMs ?? 0;
  let position = actionTime(), playing = true, last;
  let prior = -1, nextPaint = 0, dwell = 0;
  let sites, version, income, lastX, lastY;
  const finished = () => position >= end && movie.index === length;
  function draw(now = 0) {
    const { index, state } = movie;
    if (now && prior === index && now < nextPaint) return;
    nextPaint = now + 80;
    if (prior !== index) {
      const e = movie.last;
      [title.textContent, detail.textContent] = caption(e);
      counter.textContent = index + ' / ' + count(length, 'action');
      marker.hidden = !e;
      if (e) {
        marker.classList.toggle('retired', !e.after);
        marker.textContent = e.after ? 'Lv. ' + e.after.level : 'Removed';
      }
      prior = index;
      dwell = 0;
    }
    // Seek can replace the village. A payout can change the rate between actions.
    const current = revision(state);
    if (sites !== state.sites || version !== current) {
      sites = state.sites;
      version = current;
      income = smallRate(villageRate(state));
    }
    slider.value = Math.round(position);
    write(summary, `Vault ${state.sites.vault.level} · ${compactCash(state.coins)} · ${income}`);
    write(time, duration(position) + ' / ' + endTime);
    const done = finished();
    write(next, done, 'disabled');
    write(toggle, playing ? 'Pause' : done ? 'Restart' : 'Play');
    write(prev, !index && !position, 'disabled');
  }
  function seek(ms) {
    playing = false;
    position = Math.min(end, ms);
    movie.seek(position);
    draw();
  }
  function move(index) {
    if (index > length) return seek(end);
    playing = false;
    movie.step(Math.max(0, index));
    position = actionTime();
    draw();
  }
  el.addEventListener('click', ({ target }) => {
    const { film } = target.dataset;
    if (film === 'toggle') {
      if (!playing && finished()) move(0);
      playing = !playing;
      last = null;
      draw();
    } else if (film === 'prev') move(position > actionTime() ? movie.index : movie.index - 1);
    else if (film === 'next') move(movie.index + 1);
    else if (film === 'exit') exit();
  });
  slider.addEventListener('input', () => seek(Number(slider.value)));
  draw();
  toggle.focus({ preventScroll: true });
  return {
    get state() { return movie.state; },
    get index() { return movie.index; },
    locate(roof, project) {
      const e = movie.last;
      if (!e) return;
      const [x, y] = e.after ? roof(e.id) : project(e.before.plot, 1);
      if (x === lastX && y === lastY) return;
      lastX = x;
      lastY = y;
      marker.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%, -112%)';
    },
    dispose: () => el.remove(),
    update(now) {
      const previous = last;
      last = now;
      if (!playing || previous == null) return;
      const factor = Number(speed.value);
      const delta = Math.min(200, now - previous);
      dwell += delta;
      let target = position + delta * factor;
      if (skip.checked) {
        // Compress long pauses. Keep simultaneous decisions legible too.
        const upcoming = movie.event(movie.index)?.elapsedMs ?? end;
        const hold = 1100 / Math.pow(factor, 0.25);
        target = Math.min(upcoming, Math.max(target, upcoming - factor * hold * 1.25));
        if (movie.index && target >= upcoming && dwell < hold) return;
      }
      position = Math.min(end, target);
      movie.seek(position, skip.checked ? movie.index + 1 : length);
      playing = !finished();
      draw(playing ? now : 0);
    },
  };
}
