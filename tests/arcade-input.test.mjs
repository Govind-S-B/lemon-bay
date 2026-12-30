import { test, assert } from './fixtures.mjs';
import { controls } from '../game/arcade/input.js';
import { round } from '../game/arcade/games.js';

// Exercise the same event binding as the dialog with a controlled event
// clock. DOM targeting and focus are the only things the stand-in supplies.
function board(kind) {
  const { game, tap, update } = round(kind, () => 0);
  const field = new EventTarget();
  const moves = [];
  let focus = 0,
    now = 0;
  const keys = Array.from({ length: game.cells?.length ?? game.buttons ?? 1 }, (_, i) => ({
    dataset: { tap: String(i) },
    focus() {
      focus = i;
    },
  }));
  field.querySelectorAll = () => keys;
  field.closest = () => keys[focus];
  field.classList = { add() {}, remove() {} };
  const stop = controls(field, game, (i) => {
    moves.push(i);
    tap(i, now);
  });
  function send(type, t, details = {}) {
    now = t;
    const event = new Event(type, { cancelable: true });
    const defaults = { pointerType: 'touch', pointerId: 1, isPrimary: true, timeStamp: t, button: 0 };
    for (const [key, value] of Object.entries({ ...defaults, ...details }))
      Object.defineProperty(event, key, { value });
    field.dispatchEvent(event);
    return event.defaultPrevented;
  }
  return { game, moves, update, send, stop, focus: () => focus };
}

test('a touch fires on contact. Compatibility clicks, modified presses and disposed listeners stay silent', () => {
  const { send, moves, stop } = board('pizza');
  assert.ok(send('pointerdown', 0));
  send('pointerup', 220);
  send('click', 225, { detail: 1 });
  send('click', 226, { detail: 0 });
  send('pointerdown', 250, { button: 2, pointerType: 'mouse' });
  send('pointerdown', 280, { ctrlKey: true });
  assert.deepEqual(moves, [0]);
  send('click', 300, { pointerType: '', detail: 0 });
  send('pointerdown', 325, { pointerId: 2, isPrimary: false });
  assert.deepEqual(moves, [0, 0, 0]);
  stop();
  send('click', 350, { pointerType: '', detail: 0 });
  send('pointerdown', 360);
  send('keydown', 370, { key: 'Enter' });
  assert.equal(moves.length, 3);
});

test('fast keyboard sequences work without auto-repeat or arrow wrapping at a row edge', () => {
  for (const [kind, columns, count] of [
    ['news', 3, 6],
    ['pizza', 4, 4],
    ['press', 5, 0],
    ['tower', 4, 0],
    ['market', 4, 0],
  ]) {
    const { send, moves, focus } = board(kind);
    const press = (key, opts) => send('keydown', 15, { key, ...opts });
    for (let i = 0; i < columns; i++) press('ArrowRight');
    assert.equal(focus(), columns - 1);
    press('ArrowDown');
    assert.equal(focus(), (kind === 'pizza' ? columns : columns * 2) - 1);
    press('ArrowUp');
    press('ArrowLeft');
    assert.equal(focus(), columns - 2);
    for (const key of ['Enter', ' ']) {
      assert.ok(press(key));
      assert.ok(press(key, { repeat: true }));
      assert.equal(press(key, { metaKey: true }), false);
    }
    for (let i = 1; i <= 7; i++) press(String(i));
    assert.deepEqual(moves, [columns - 2, columns - 2, ...Array.from({ length: count }, (_, i) => i)]);
  }
});

test('short taps toggle coffee, a held press stops on its own release and another finger cannot end it', () => {
  const { game, send, moves } = board('coffee');
  send('pointerdown', 0);
  send('pointerup', 130);
  assert.equal(game.start, 0);
  send('pointerdown', 760);
  send('pointerup', 1200);
  assert.equal(game.start, null);
  assert.equal(game.score, 140);
  send('pointerdown', 1300);
  send('pointerdown', 1600, { pointerId: 2, isPrimary: false });
  send('pointerup', 1750, { pointerId: 2 });
  assert.equal(game.start, 1300);
  send('pointerup', 2040);
  assert.equal(game.score, 280);
  send('keydown', 2200, { key: ' ' });
  send('keydown', 2640, { key: ' ', repeat: true });
  send('keyup', 2910, { key: ' ' });
  assert.equal(game.score, 420);
  assert.deepEqual(moves, Array(6).fill(0));
});

test('lost contact, focus loss and overflow never turn a late release into a second move', () => {
  for (const event of ['lostpointercapture', 'pointercancel', 'focusout', 'overflow']) {
    const { game, send, update, moves } = board('coffee');
    send('pointerdown', 0);
    if (event === 'overflow') update(2000);
    else send(event, 460);
    send('pointerup', 2100);
    assert.deepEqual(moves, [0]);
    update(2150);
    assert.equal(game.start, null);
    assert.equal(game.end, 19000);
    assert.equal(game.score, 0);
  }
});
