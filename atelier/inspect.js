import { Plane, Vector3, Raycaster } from 'three';

// Keep the point under the cursor (or between the fingers) under it as
// the lens moves. A style change can then be inspected at the same scale.
export function inspection(canvas, camera, aim, project, position, pick) {
  const ground = new Plane(new Vector3(0, 1, 0));
  const ray = new Raycaster();
  const low = new Vector3(-23, 0, -23),
    high = new Vector3(-4, 0, -4);
  const touches = new Map();
  let gesture;
  function point({ x, y }) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: (2 * (x - r.left)) / r.width - 1, y: 1 - (2 * (y - r.top)) / r.height }, camera);
    return ray.ray.intersectPlane(ground, new Vector3());
  }
  function center() {
    const [a, b] = touches.values();
    if (!b) return { x: a.x, y: a.y, d: 1 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(4, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  function move(start, end, scale) {
    const anchor = point(start);
    if (scale !== 1) project(camera.top * scale);
    aim.add(anchor.sub(point(end))).clamp(low, high);
    position();
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
      move(e, e, Math.exp(pixels * (e.ctrlKey ? 0.006 : 0.0014)));
    },
    { passive: false },
  );
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, e);
    gesture = { start: center(), moved: touches.size > 1 };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, e);
    const end = center(),
      { start } = gesture;
    if (!gesture.moved && Math.hypot(start.x - end.x, start.y - end.y) < 5) return;
    move(start, end, start.d / end.d);
    gesture = { start: end, moved: true };
  });
  function release(e) {
    if (!touches.delete(e.pointerId)) return;
    if (touches.size) gesture = { start: center(), moved: true };
    else if (!gesture.moved && e.type === 'pointerup') {
      point(e);
      pick(ray);
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, release);
}
