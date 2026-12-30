import { attach } from '../src/rendering/geometry.js';
import {
  test, equal, deepEqual, ok, T, rendererFor, ortho, cameraAt, markerFixture, boxTown,
  frameGL, pitch, aimCamera, resizeView, viewProjection, mapView, watchPass,
} from './graphics.mjs';

test('locked colour restores both old and new extents, including delayed shadows and the seam', () => {
  let clips;
  const { gl, state } = frameGL({
    checkClip: state => ok(state.clipped),
    blitFramebuffer(l, t, w, h, x, y, u, v, mask) {
      const { draw, clipped: active, clip: box } = state;
      if (mask === 3) {
        ok(!active);
        return;
      }
      equal(mask, 1);
      if (state.read.layer != null) {
        // A resolved sheet copied into the retained illustration.
        ok(!active && draw.layer === 0);
        return;
      }
      const [left, bottom, width, height] = active ? box : [0, 0, w, h];
      ok(left >= 0 && width > 0 && left + width <= w);
      ok(bottom >= 0 && height > 0 && bottom + height <= h);
      clips.push({ x: left + draw.layer * (w - 2), y: bottom, width, height, active });
    },
  });

  for (const bands of [2, 3, 4]) {
    const width = 1439,
      height = 905;
    const renderer = rendererFor(gl, { width, height });
    renderer.sceneBands = bands;
    const camera = cameraAt(0, 0, 7.5);
    const { markers, mark } = markerFixture();
    const town = boxTown(0.4);
    town.box.layers.enable(1);
    const paint = mapView(renderer, camera, { town, markers });
    const point = new T.Vector3();
    function at(x, y, z) {
      point.set(x, y, z).project(camera);
      return [((point.x + 1) * width) / 2, ((point.y + 1) * height) / 2];
    }
    function covers([u, v]) {
      return clips.some((c) => c.x <= u && c.y <= v && c.x + c.width >= u && c.y + c.height >= v);
    }
    function frame(tick, x = 0) {
      town.scene.userData.lightTick = tick;
      town.box.position.set(x, 3, -x);
      clips = [];
      paint();
      equal(state.clipped, false);
      equal(renderer.getRenderTarget(), null);
    }
    function full(tick, x) {
      frame(tick, x);
      ok(clips.length === bands && clips.every(c => !c.active));
    }
    for (const tick of [1, 1, 2]) full(tick, -5);
    const start = at(-5, 3, 5),
      shadow = at(-5 + 0.54, 0, 5 + 2.22);
    frame(2, 0);
    ok(clips.length && clips.every((c) => c.active));
    ok(covers(start) && covers(at(0, 3, 0)) && !covers(shadow));
    if (bands % 2 === 0) {
      ok(clips.filter((c) => c.x < width / 2 + 2 && c.x + c.width > width / 2).length >= 2);
    }
    frame(2, 5);
    ok(covers(at(0, 3, 0)) && covers(at(5, 3, -5)) && !covers(shadow));
    frame(3, 5);
    ok(covers(shadow));
    frame(3, 5);
    ok(!covers(shadow));
    town.box.visible = false;
    frame(4, 5);
    ok(covers(at(5, 3, -5)));
    frame(4, 5);
    equal(clips.length, 0);
    // The highlight crosses the band boundary, rests, then disappears.
    const cell = new T.Group();
    cell.userData.markerRadius = 0.94 * Math.SQRT1_2;
    markers.add(cell);
    cell.position.set(-5.5, 0.14, 3.5);
    const corner = at(-5.97, 0.14, 3.97);
    frame(4);
    ok(covers(corner) && !covers(at(0, 0, 0)));
    cell.position.set(5.5, 0.14, -3.5);
    const opposite = at(5.97, 0.14, -3.97);
    frame(4);
    ok(covers(corner) && covers(opposite));
    frame(4);
    equal(clips.length, 0);
    cell.visible = false;
    frame(4);
    ok(covers(opposite) && !covers(corner));
    for (const visible of [true, false]) {
      mark.visible = visible;
      full(4);
    }
    full(5);
    camera.position.x += 0.15;
    camera.updateMatrixWorld();
    full(5);
  }
});

const near = (x, y) => ok(Math.abs(x - y) < 2e-9, x + ' differs from ' + y);

test('the pan cache redraws exactly the revealed edges and restores camera and GL state', () => {
  const scene = new T.Scene(),
    markers = new T.Group();
  const camera = ortho(32, 24);
  let crop;
  let w,
    h,
    shifts = 0,
    copies = 0,
    full = 0,
    tile,
    integer,
    area,
    base;
  const { gl, state } = frameGL();
  const renderer = {
    getContext: () => gl,
    setRenderTarget(rt) {
      tile = rt;
      gl.viewport(0, 0, w, h);
    },
    bufferSize: {},
    render(s, c) {
      const offset = s.children[0]?.material?.uniforms?.offset;
      crop = offset?.value ?? crop;
      if (s === scene) {
        ok(tile.resolveDepthBuffer);
        const proj = viewProjection(c).elements;
        if (!state.clipped) {
          full++;
          base = proj;
          return;
        }
        const { clip, viewport } = state;
        deepEqual(clip, viewport);
        const [l, t, m, n] = viewport;
        ok(
          viewport.every(Number.isInteger) && m > 0 && n > 0 && l >= 0 && t >= 0 && l + m <= w && t + n <= h,
        );
        const [dx, dy] = integer;
        // An exposed edge must not overwrite a single retained pixel.
        ok(l + m + dx <= 0 || l + dx >= w || t + n + dy <= 0 || t + dy >= h);
        area += m * n;
        // Reproject local clip coordinates into the full destination.
        for (let k = 0; k < 16; k++) {
          let v = proj[k];
          if (k % 4 === 0) v = (v * m + (k === 12 ? 2 * l + m - w : 0)) / w;
          if (k % 4 === 1) v = (v * n + (k === 13 ? 2 * t + n - h : 0)) / h;
          near(v, base[k]);
        }
      } else if (offset && tile.resolveDepthBuffer) {
        const o = crop;
        near(o.z, 1);
        const dx = Math.round(o.x * w),
          dy = Math.round(o.y * h);
        near(dx, o.x * w);
        near(dy, o.y * h);
        base[12] -= 2 * o.x;
        base[13] -= 2 * o.y;
        base[14] += 2 * o.w;
        integer = [dx, dy];
        shifts++;
      } else if (offset) {
        const o = crop,
          live = viewProjection(c).elements;
        near(base[12], live[12] * o.z + 2 * o.x + o.z - 1);
        near(base[13], live[13] * o.z + 2 * o.y + o.z - 1);
        near(base[14] + 2 * o.w, live[14]);
        copies++;
      }
    },
  };
  const draw = mapView(renderer, camera, { scene, markers });
  for (const [width, height] of [
    [1440, 903],
    [390, 844],
    [2880, 1806],
    [1023, 777],
    [16, 18],
  ]) {
    w = renderer.bufferSize.x = width;
    h = renderer.bufferSize.y = height;
    for (const y of [31.35, 20.614, 16, 15.99, 5.75]) {
      resizeView(camera, y, w, h);
      for (let i = 0; i <= 100; i++) {
        const j = Math.min(i, 99);
        // Reversals and exactly horizontal and vertical drags.
        const u = j < 33 ? 0 : Math.sin(j * 0.44) * 0.146;
        const v = j >= 33 && j < 66 ? 0 : Math.sin(j * 0.28) * 0.19;
        const across = u * camera.right, down = v * y / Math.sin(pitch);
        aimCamera(camera, (across - down) * Math.SQRT1_2, (-across - down) * Math.SQRT1_2);
        const p = camera.projectionMatrix.clone();
        area = 0;
        integer = null;
        draw();
        ok(!state.clipped);
        deepEqual(state.viewport, [0, 0, w, h]);
        ok(p.equals(camera.projectionMatrix));
        if (integer) {
          ok(y >= 16 && w > 20 && h > 20 && i < 100);
          const [dx, dy] = integer;
          equal(area, w * h - (w - Math.abs(dx)) * (h - Math.abs(dy)));
        }
        if (i === 100) equal(crop.z, 1);
      }
    }
  }
  ok(shifts > 100 && copies > 500 && full > 100);
});

test('a split workshop redraws only its clocked finish between light ticks', () => {
  const width = 1439, height = 905;
  const { gl, state } = frameGL();
  const renderer = rendererFor(gl, { width, height });
  const camera = cameraAt(0, 0, 2.5, 2.5 * width / height);
  const town = boxTown(1);
  town.box.removeFromParent();
  const g = new T.BufferGeometry();
  const p = new T.Float32BufferAttribute([-3, 0, 0, 0, 3, 0, 3, 0, 0, -.2, 0, 0, 0, .4, 0, .2, 0, 0], 3);
  g.setAttribute('position', p);
  g.setIndex(new T.BufferAttribute(new Uint16Array([0, 1, 2, 3, 4, 5]), 1));
  const mesh = attach(town.scene, town.box.material, g, 3);
  const paint = mapView(renderer, camera, { town });
  let pixels = 0;
  watchPass(renderer, (scene, c, u, target) => {
    if (!u?.inverseView || !state.clipped) return;
    const [left, bottom, w, h] = state.clip;
    pixels += w * h;
    for (let i = 3; i < 6; i++) {
      const point = new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).project(c);
      const x = (point.x + 1) * width / 2 - target.origin, y = (point.y + 1) * height / 2;
      if (x >= 0 && x < target.band) ok(x >= left && x < left + w && y >= bottom && y < bottom + h);
    }
  });
  for (const tick of [1, 1, 2, 3, 3]) {
    pixels = 0;
    town.scene.userData.lightTick = tick;
    paint();
  }
  ok(pixels && pixels < width * height / 10);
  town.scene.userData.lightTick++;
  paint();
  ok(pixels > width * height / 2);
});
