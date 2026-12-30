// Pointer events share a ground anchor across a one-to-two finger transition.
export function gestures(root, move, tap, begin, settle) {
  const touches = new Map();
  let start = null;
  function centre() {
    const [a, b] = touches.values();
    if (!b) return { x: a.x, y: a.y, distance: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(b.x - a.x, b.y - a.y) };
  }
  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    begin();
    root.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start = touches.size === 1 ? centre() : null;
  });
  root.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    const a = centre();
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const b = centre();
    if (start && Math.hypot(start.x - b.x, start.y - b.y) < 3) return;
    const scale = a.distance > 4 && b.distance > 4 ? a.distance / b.distance : 1;
    move(start || a, b, scale);
    start = null;
  });
  function end(e) {
    if (!touches.delete(e.pointerId)) return;
    if (start && e.type === 'pointerup') tap();
    start = null;
    if (!touches.size) settle();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(event, end);
  addEventListener('blur', () => {
    if (!touches.size) return;
    touches.clear();
    start = null;
    settle();
  });
  root.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const factor = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? root.clientHeight : 1;
      const point = { x: e.clientX, y: e.clientY };
      const zoom = e.deltaY * factor * (e.ctrlKey ? 0.009 : 0.0016);
      move(point, point, Math.exp(Math.max(-1, Math.min(1, zoom))));
    },
    { passive: false },
  );
  root.addEventListener('dblclick', (e) => {
    const point = { x: e.clientX, y: e.clientY };
    move(point, point, e.shiftKey ? 1.9 : 1 / 1.9);
  });
  return touches;
}
