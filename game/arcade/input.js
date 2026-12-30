export const isActionKey = (key) => key === ' ' || key === 'Enter';
export const focus = (button) => button?.focus({ preventScroll: true });

// The board acts on contact. A native click still works for accessibility
// tools, but the compatibility click after a pointer press is not a new move.
export function controls(field, game, tap) {
  const keys = field.querySelectorAll('[data-tap]');
  const columns = game.kind === 'press' ? 5 : game.kind === 'news' ? 3 : 4;
  const arrows = { ArrowUp: -columns, ArrowDown: columns, ArrowLeft: -1, ArrowRight: 1 };
  const events = new AbortController();
  const listen = (type, fn) => field.addEventListener(type, fn, { signal: events.signal });
  const button = (event) => event.target.closest('[data-tap]');
  let hold;

  function down(key, event, contact) {
    const empty = game.kind === 'coffee' && game.start === null;
    tap(+key.dataset.tap);
    hold = empty && game.start !== null ? { contact, at: event.timeStamp, start: game.start } : null;
  }
  function release(event, contact) {
    if (hold?.contact !== contact) return;
    const { at, start } = hold;
    hold = null;
    // A short press starts tap-to-toggle. A hold ends on release, even
    // outside the mug. Never restart a cup that has already overflowed.
    if (game.start === start && event.timeStamp - at >= 300) tap(0);
  }
  listen('pointerdown', (event) => {
    const key = button(event);
    if (!key || event.button !== 0 || event.ctrlKey) return;
    // Two thumbs can play a sequence. Only one contact owns a pour or drop.
    if (!event.isPrimary && (event.pointerType !== 'touch' || keys.length === 1)) return;
    event.preventDefault();
    field.classList.remove('navigating');
    focus(key);
    if (event.isTrusted) key.setPointerCapture(event.pointerId);
    down(key, event, event.pointerId);
  });
  listen('pointerup', (event) => release(event, event.pointerId));
  for (const type of ['pointercancel', 'lostpointercapture']) {
    listen(type, (event) => {
      if (hold?.contact === event.pointerId) hold = null;
    });
  }
  listen('click', (event) => {
    const key = button(event);
    if (key && !event.detail && !event.pointerType) tap(+key.dataset.tap);
  });

  listen('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = button(event);
    if (!key) return;
    const delta = arrows[event.key];
    if (delta) {
      event.preventDefault();
      field.classList.add('navigating');
      const i = +key.dataset.tap;
      const j = i + delta;
      if (Math.abs(delta) === columns || Math.floor(i / columns) === Math.floor(j / columns)) focus(keys[j]);
      return;
    }
    const shortcut = game.buttons && keys[event.key - 1];
    if (!shortcut && !isActionKey(event.key)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (shortcut) focus(shortcut);
    down(shortcut || key, event, event.key);
  });
  listen('keyup', (event) => {
    if (!isActionKey(event.key)) return;
    event.preventDefault();
    release(event, event.key);
  });
  listen('focusout', () => (hold = null));
  return () => events.abort();
}
