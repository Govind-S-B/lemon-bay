import { pantry, food, goods, house, mug } from './art.js';
import { cluster } from './games.js';

const button = (i, content, label) =>
  `<button data-tap="${i}"${label ? ` aria-label="${label}"` : ''}>${content}</button>`;
const cells = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
export function pulse(el, frames, duration = 210, easing = 'ease-out') {
  if (motion.matches) el.animate(frames, { duration, easing });
}

function press(field, g) {
  field.innerHTML = pantry(0, 4) + cells(20, (i) => button(i, ''));
  const tiles = field.querySelectorAll('button');
  let linked = [];
  function preview(i) {
    const group = g.cells[i] === g.fruit ? cluster(g.cells, i) : [];
    for (const j of linked) tiles[j].classList.remove('linked');
    linked = group.length > 1 ? group : [];
    for (const j of linked) tiles[j].classList.add('linked');
  }
  field.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'mouse') preview(e.target.dataset.tap == null ? null : +e.target.dataset.tap);
  });
  field.addEventListener('pointerleave', () => preview());
  field.addEventListener('focusin', (e) => {
    if (e.target.matches(':focus-visible')) preview(+e.target.dataset.tap);
  });
  field.addEventListener('focusout', () => preview());
  return (t, changed) => {
    if (!changed) return;
    preview();
    for (let col = 0; col < 5; col++) {
      // Map surviving fruit back to their original row. Fresh fruit start
      // above the board. Only the artwork moves, never the hit targets.
      let from = col + 15;
      for (let i = from; i >= 0; i -= 5) {
        while (g.picked?.includes(from)) from -= 5;
        const el = tiles[i],
          value = g.cells[i];
        if (el.value !== String(value)) {
          el.value = value;
          el.innerHTML = food(value);
        }
        const size = cluster(g.cells, i).length;
        el.ariaLabel = goods[value] + (size > 1 ? ', group of ' + size : ', single');
        if (from < i) {
          const rows = (i - from) / 5;
          pulse(
            el.firstChild,
            [
              { transform: 'translateY(' + -114 * rows + '%)', opacity: from < 0 ? 0 : 1, easing: 'ease-in' },
              { transform: 'translateY(6%) scale(1.04,.94)', opacity: 1, offset: 0.77 },
              { transform: 'none', opacity: 1 },
            ],
            130 + rows * 24,
          );
        }
        if (g.picked?.includes(i)) pulse(el, { backgroundColor: ['#ffed8aba', '#efffdb1a'] });
        from -= 5;
      }
    }
  };
}

function news(field, g) {
  field.innerHTML = ['#ed9a3d', '#328cd2', '#aa69c8', '#60a181', '#ce7b53', '#5d809f']
    .map((color, i) =>
      button(i, house(color) + '<span class="broadsheet"></span><span class="flag-time"><i></i></span>'),
    )
    .join('');
  const homes = field.querySelectorAll('button');
  let last, time, switched;
  return (t, changed) => {
    const target = t < g.lock && g.feedback?.points > 0 ? -1 : g.target;
    if (last !== target || switched !== g.switched) {
      last = target;
      switched = g.switched;
      homes.forEach((home, i) => {
        home.classList.toggle('flag', i === target);
        const decoy = target >= 0 && i === g.decoy;
        home.classList.toggle('decoy', decoy);
        home.ariaLabel = 'House ' + (i + 1) + (i === target ? ', red flag' : decoy ? ', blue flag' : '');
      });
      time = homes[target]?.querySelector('i');
    }
    if (time) time.style.transform = 'scaleX(' + (g.change - t) / (g.change - (g.switched ?? 0)) + ')';
    if (changed && g.feedback?.points > 0)
      pulse(
        homes[g.feedback.i].querySelector('.broadsheet'),
        {
          transform: ['translateY(240%) rotate(-50deg)', 'translateY(-30%) rotate(15deg)', 'scale(.6)'],
          opacity: [1, 1, 0],
        },
        265,
      );
  };
}

function pizza(field, g) {
  field.innerHTML =
    pantry(6, 10) +
    '<div class="ticket" role="status"></div><div class="pie"></div>' +
    cells(4, (i) => button(i, food(6 + i), goods[6 + i]));
  const ticket = field.querySelector('.ticket'),
    pie = field.querySelector('.pie');
  const buttons = field.querySelectorAll('button');
  let order;
  return (t, changed) => {
    const fresh = order !== g.order;
    if (!changed && !fresh) return;
    if (fresh) {
      order = g.order;
      ticket.innerHTML = order.map((n) => `<span>${food(6 + n)}</span>`).join('');
      pie.replaceChildren();
      pulse(pie, { transform: ['translateX(-70%) rotate(-16deg)', 'none'] }, 115);
    }
    const served = g.index === order.length;
    for (let i = 0; i < order.length; i++)
      ticket.children[i].className = i < g.index ? 'added' : i === g.index ? 'needed' : '';
    ticket.ariaLabel = served
      ? 'Pizza served'
      : 'Order. ' + order.map((n) => goods[n + 6]).join(', ') + '. Next ' + goods[6 + order[g.index]];
    field.classList.toggle('serving', served);
    if (!g.index || g.feedback.points < 0) return;
    const angle = (2 * Math.PI * (g.index - 1)) / order.length;
    const ingredient = order[g.index - 1];
    pulse(buttons[ingredient].firstChild, { transform: ['scale(.78)', 'scale(1.08)', 'none'] }, 145);
    pie.insertAdjacentHTML('beforeend', food(6 + ingredient));
    const topping = pie.lastChild;
    topping.style.left = 50 + 27 * Math.sin(angle) + '%';
    topping.style.top = 50 - 27 * Math.cos(angle) + '%';
    pulse(topping, { scale: [1.68, 0.89, 1] }, 150);
    if (served)
      pulse(pie, { transform: ['none', 'scale(1.06)', 'translateX(250%) rotate(30deg)'] }, 125, 'ease-in');
  };
}

function coffee(field, g) {
  field.innerHTML = button(0, mug + '<span class="key golden"></span>');
  const [cup, stream, fill, band, surface, key] = field.querySelectorAll(
    'button,.stream,.coffee-fill,.goal-band,.surface,.key',
  );
  let last, amount, flowing, aligned, width;
  return (t) => {
    const pouring = g.start !== null;
    const resting = !pouring && t - g.feedback?.t < 260;
    const level = pouring || resting ? g.fill : 0;
    const line = resting ? g.lastLine : g.line;
    const radius = resting ? g.lastRadius : g.radius;
    if (last !== line || pouring !== flowing || width !== radius) {
      last = line;
      width = radius;
      flowing = pouring;
      band.setAttribute('transform', 'translate(0 ' + (118 - line * 1.1) + ') scale(1 ' + radius / 11 + ')');
      stream.classList.toggle('on', pouring);
      key.classList.toggle('stop-pour', pouring);
      key.textContent = pouring ? 'Stop' : 'Pour';
      cup.ariaLabel = key.textContent + ' · Aim for ' + line + '%';
    }
    const ready = pouring && g.inBand;
    if (aligned !== ready) {
      aligned = ready;
      cup.classList.toggle('on-target', ready);
    }
    if (amount === level) return;
    amount = level;
    const shift = 'translate(0 ' + (118 - level * 1.1) + ')';
    fill.setAttribute('transform', shift);
    surface.setAttribute('transform', shift);
    surface.style.display = fill.style.display = level ? '' : 'none';
  };
}

function market(field, g) {
  field.innerHTML = pantry(0, 10) + cells(12, (i) => button(i, '<span class="face"></span>'));
  const tiles = field.querySelectorAll('button');
  let last, shelf;
  return (t, changed) => {
    if (!changed && g.open.length === last && shelf === g.cells) return;
    shelf = g.cells;
    last = g.open.length;
    tiles.forEach((el, i) => {
      const found = g.found.includes(i),
        open = found || g.open.includes(i);
      const face = el.firstChild;
      if (found && !el.classList.contains('found')) pulse(face, { scale: [1, 1.09, 1] }, 225);
      el.classList.toggle('found', found);
      el.classList.toggle('covered', !open);
      el.classList.toggle('mismatch', open && !found && last === 2);
      el.classList.toggle('seen', g.seen.has(i));
      el.ariaLabel = found
        ? goods[g.cells[i]] + ', paired'
        : open
          ? goods[g.cells[i]]
          : 'Crate ' + (i + 1) + (g.seen.has(i) ? ', seen' : '');
      if (open !== !!face.firstChild || (open && el.value !== String(g.cells[i]))) {
        el.value = open ? g.cells[i] : '';
        face.innerHTML = open ? food(g.cells[i]) : '';
        pulse(face, { transform: ['rotateY(76deg)', 'none'] }, 135);
      }
    });
  };
}

function factory(field, g) {
  field.innerHTML = button(
    0,
    `<span class="dock"></span><span class="tower-blocks"></span>
     <span class="traveller"><span class="cargo sling"></span><span class="plumb"></span></span>
     <span class="cargo tumble"></span><span class="key golden">Drop</span>`,
    'Drop crate',
  );
  const [control, pile, carrier, plumb, missed] = field.querySelectorAll(
    'button,.tower-blocks,.traveller,.plumb,.tumble',
  );
  let ready, aligned;
  return (t, changed) => {
    if (changed) {
      const height = (g.stack.length - 1) * 11.4;
      if (g.feedback?.points < 0) {
        missed.style.left = g.drop + '%';
        const side = g.drop < g.stack.at(-1) ? -1 : 1;
        pulse(
          missed,
          {
            transform: ['none', 'translateY(310%)', `translate(${side * 38}%,720%) rotate(${side * 65}deg)`],
            opacity: [1, 1, 0],
          },
          g.cooldown,
          'ease-in',
        );
      } else {
        // Pan down one crate at a time so the landing area stays visible
        // even at the end of a long streak.
        if (pile.children.length === g.stack.length) {
          pile.firstChild.remove();
          Array.from(pile.children).forEach((box, i) => {
            box.style.bottom = i * 11.4 + '%';
            pulse(box, { transform: ['translateY(-100%)', 'none'] }, 155);
          });
        }
        const box = document.createElement('span');
        box.className = 'cargo';
        box.style.left = g.stack.at(-1) + '%';
        box.style.bottom = height + '%';
        pile.append(box);
        if (height) {
          const rows = (81 - 8) / (11.4 * 0.81) - g.stack.length;
          pulse(
            box,
            [
              { transform: 'translateY(' + -100 * rows + '%)', easing: 'ease-in' },
              { transform: 'scale(1.04,.92)', offset: 0.77 },
              { transform: 'none' },
            ],
            g.cooldown,
          );
        }
        plumb.style.bottom = 19 + 0.81 * (height + 11.4) + '%';
      }
    }
    const active = t >= g.lock;
    if (ready !== active) {
      ready = active;
      carrier.hidden = !active;
      control.classList.toggle('loading', !active);
      control.setAttribute('aria-disabled', !active);
      if (active && g.feedback) pulse(carrier.firstChild, { scale: [0.75, 1] }, 105);
    }
    if (aligned !== (active && g.aligned)) {
      aligned = active && g.aligned;
      control.classList.toggle('on-target', aligned);
    }
    if (active) carrier.style.transform = 'translate3d(' + (g.x - 50) + '%,0,0)';
  };
}

function tower(field, g) {
  field.innerHTML = g.cells.map((n, i) => button(i, `<span>${n}</span>`, 'Floor ' + n)).join('');
  const floors = field.querySelectorAll('button');
  let panel;
  return (t, changed) => {
    if (!changed && panel === g.cells) return;
    floors.forEach((el, i) => {
      const n = g.cells[i];
      if (panel !== g.cells) {
        el.firstChild.textContent = n;
        el.ariaLabel = 'Floor ' + n;
      }
      const lit = g.down ? n > g.next : n < g.next;
      if (lit && !el.classList.contains('lit')) pulse(el.firstChild, { scale: [0.78, 1.14, 1] }, 180);
      el.classList.toggle('lit', lit);
      el.setAttribute('aria-pressed', lit);
    });
    panel = g.cells;
  };
}

export function board(field, game) {
  const paint = { press, news, pizza, coffee, market, factory, tower }[game.kind](field, game);
  const keys = field.querySelectorAll('[data-tap]');
  if (game.buttons)
    keys.forEach((el, i) => {
      el.setAttribute('aria-keyshortcuts', i + 1);
      el.insertAdjacentHTML('beforeend', `<kbd aria-hidden="true">${i + 1}</kbd>`);
    });
  const pop = document.createElement('span');
  pop.className = 'rush-pop';
  pop.setAttribute('aria-hidden', 'true');
  let last, target;
  return (t) => {
    const f = game.feedback;
    paint(t, last !== f);
    if (target && (last !== f || t - last.t >= 440 || game.start != null || game.open?.length === 1)) {
      target.classList.remove('miss');
      pop.remove();
      target = null;
    }
    if (last === f) return;
    last = f;
    if (!f?.points || (game.kind === 'market' && f.points > 0)) return;
    const miss = f.points < 0;
    if (!miss && (game.kind === 'tower' || (game.kind === 'pizza' && game.index < game.order.length))) return;
    target = keys[Math.max(0, f.i)];
    if (miss) {
      target.classList.add('miss');
      pulse(target.firstChild, { translate: ['-3px', '3px', '-2px', '2px', '0'] }, 155);
    }
    let text = miss ? '−1s' : '+' + f.points;
    if (game.kind === 'coffee' && miss) text = game.fill < game.lastLine ? 'Low −1s' : 'High −1s';
    pop.textContent = text;
    target.append(pop);
    pulse(
      pop,
      {
        transform: ['translateY(20%) scale(.85)', 'translateY(-16%) scale(1.06)', 'translateY(-36%)'],
        opacity: [1, 1, 0],
      },
      440,
    );
  };
}
