import * as T from 'three';
import { visibleMeshes } from './core.js';

const fullscreen = 'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';
function quad(uniforms, fragmentShader, depthWrite = false) {
  const scene = new T.Scene();
  const surface = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: fullscreen,
      fragmentShader,
      depthWrite,
      depthFunc: T.AlwaysDepth,
    }),
  );
  surface.frustumCulled = false;
  scene.add(surface);
  return scene;
}

// Map continuous full-frame UVs onto overlapping array layers. The
// seam sits one pixel inside both layers for uninterrupted linear filtering.
// At odd widths the last layer contains padding, so clamp to the final centre.
export const sampling = `
  uniform vec3 page;
  vec3 tile(vec2 uv) {
    float x=min(uv.x*page.x,page.x-.5);
    float layer=max(0.,floor((x-1.)/page.y));
    return vec3((x-layer*page.y)*page.z,uv.y,layer);
  }`;
// Symmetric samples of the camera-space depth darken small crevices
// without putting a black outline on the silhouette of a leaf or rock.
const contacts =
  sampling +
  `
  varying vec2 st;
  uniform sampler2DArray image,depth;
  uniform vec2 pixel;
  uniform float span,range;
  float sampleHeight(vec2 offset,float z,float radius){
    float delta=(z-texture2D(depth,tile(st+offset)).x)*range;
    return clamp(delta/radius,-1.,1.)*(1.-smoothstep(1.4*radius,4.*radius,abs(delta)));
  }
  void main(){
    vec4 surface=texture2D(image,tile(st));
    float z=texture2D(depth,tile(st)).x;
    float detail=1.-smoothstep(12.,32.,span);
    float softness=1.-surface.a;
    vec3 color=surface.rgb;
    if(detail>0.){
      float sum=0.;
      vec2 dir=vec2(.917,.397);
      for(int k=0;k<12;k++){
        float radius=.047+.0135*float(k);
        vec2 uv=dir*pixel*(radius/(span*pixel.y));
        float a=sampleHeight(uv,z,radius);
        float b=sampleHeight(-uv,z,radius);
        sum+=max(0.,a+b-.121);
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      }
      float shade=1.-mix(.387,.281,softness)*detail*smoothstep(.045,.81,sum/12.);
      color*=shade;
    }
    gl_FragColor=vec4(color,surface.a);
  }`;

// Apply the same finish after compositing the moving water. Shadow samples
// and leaf silhouettes now get the same falloff, even on a bright waterline.
// Alpha in the opaque passes gives the material's edge hardness.
const finish =
  sampling +
  `
  varying vec2 st;
  uniform sampler2DArray image;
  uniform vec2 pixel;
  uniform float span;
  vec3 tap(vec2 p){return tile(clamp(p,pixel*.5,1.-pixel*.5));}
  vec3 crossSamples(vec2 d){
    vec2 o=vec2(-d.y,d.x);
    return texture2D(image,tap(st+d)).rgb+texture2D(image,tap(st-d)).rgb
          +texture2D(image,tap(st+o)).rgb+texture2D(image,tap(st-o)).rgb;
  }
  void main(){
    vec4 sampleColor=texture2D(image,tile(st));
    vec3 color=sampleColor.rgb;
    float close=1.-smoothstep(16.,51.,span);
    if(close>0.) {
      float soft=1.-sampleColor.a;
      float radius=clamp((.0047+.0076*soft)/(span*pixel.y),.554,2.46);
      vec2 d=pixel*radius;
      vec3 sum;
      if(radius<=.58) {
        sum=color*.084+crossSamples(pixel*vec2(.442,.442))*.229;
      }else{
      sum=color*.108;
      sum+=crossSamples(d*vec2(.86,.224))*.109;
      sum+=crossSamples(d*vec2(.651,1.196))*.076;
      sum+=crossSamples(d*vec2(2.12,-.917))*.038;}
      color=mix(color,sum,close*(.572+.418*soft));
    }
    gl_FragColor=vec4(color,1.);
  }`;

// Resolve the static illustration once per camera move. Reuse the finished
// color and its exact scene depth while water continues to move every frame.
export function sceneRenderer(
  renderer,
  scene,
  camera,
  { water, cull, bedDepth },
  feedback,
  town,
  samples = 4,
) {
  const cache = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  });
  // Full-screen passes consume clip-space positions directly.
  function paint(quad) {
    renderer.render(quad, camera, quad.children);
  }
  const sheets = renderer.sceneBands || 3;
  cache.texture.sheets = cache.depthTexture.sheets = sheets;
  function bands(pass, reverse = false) {
    renderer.setRenderTarget(cache);
    const { band, width } = cache;
    if (!band) return pass(0, width);
    const stride = band - 2,
      count = Math.ceil(width / stride);
    for (let i = 0; i < count; i++) {
      const origin = (reverse ? count - 1 - i : i) * stride;
      renderer.nextBand(origin);
      pass(origin, Math.min(width, origin + band));
    }
  }
  // Reuse static depth for the stream's transparent contact with the banks.
  bedDepth.value = cache.depthTexture;
  const painted = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  painted.texture.sheets = 1;
  painted.texture.wrapS = painted.texture.wrapT = T.RepeatWrapping;
  const page = { value: new T.Vector3(1, 2, 0.25) };
  if (bedDepth.page) bedDepth.page.value = page.value;
  const uniforms = {
    page,
    image: { value: cache.texture },
    depth: { value: cache.depthTexture },
    pixel: { value: new T.Vector2() },
    span: { value: 1 },
    range: { value: camera.far - camera.near },
  };
  const resolve = quad(uniforms, contacts);
  // One multisample store serves both phases. Its second resolve writes
  // color only, preserving the first phase's depth for the next frame.
  const output = { value: cache.texture };
  const lastPage = { value: page.value },
    single = new T.Vector3(1, 1, 1);
  const soften = quad({ ...uniforms, image: output, page: lastPage }, finish);
  const offset = { value: new T.Vector4(0, 0, 1, 0) };
  bedDepth.crop.value = offset.value;
  const slope = { value: 0 };
  const layer = { value: -1 };
  const screen = quad(
    { image: { value: painted.texture }, depth: uniforms.depth, offset, slope, page, layer },
    sampling +
      `
    varying vec2 st;
    uniform sampler2DArray image,depth;
    uniform vec4 offset;
    uniform float slope;
    uniform int layer;
    void main(){
      vec2 uv=st*offset.z+offset.xy;
      gl_FragColor=texture2D(image,vec3(uv,0.));
      // The bilinear reprojection in a pan softens adjacent texels. A
      // fractional-pixel correction vanishes at the original texel centres.
      if(offset.z<.9999) {
        vec2 grid=vec2(textureSize(image,0).xy);
        vec2 t=fract(uv*grid-.5);
        vec2 k=t*(1.-t)*0.55;
        vec2 dx=vec2(1./grid.x,0.),dy=vec2(0.,1./grid.y);
        vec3 c=gl_FragColor.rgb*2.;
        gl_FragColor.rgb+=k.x*(c-texture(image,vec3(uv-dx,0.)).rgb-texture(image,vec3(uv+dx,0.)).rgb)
          +k.y*(c-texture(image,vec3(uv-dy,0.)).rgb-texture(image,vec3(uv+dy,0.)).rgb);
      }
      if(layer==-2){gl_FragDepth=1.;return;}
      // While adding the town, read the current band even at its two
      // overlapping pixels. An adjacent band may have just been resolved.
      if(layer>=0){
        gl_FragDepth=texelFetch(depth,ivec3(ivec2(gl_FragCoord.xy),layer),0).r;
        return;
      }
      // Depth textures in WebGL are point sampled. Correct the slope of
      // the lawn inside each texel to keep thin path decals on the ground.
      float sub=fract(uv.y*float(textureSize(depth,0).y))-.5;
      gl_FragDepth=texture2D(depth,tile(uv)).x+offset.w+slope*sub;
    }`,
    true,
  );
  // Roofs, grass and cobbles keep their surface detail. Restore the moving
  // part of the sunlight and foot contact from the difference between
  // the live caster maps and the ones used when painting these surfaces.
  const inverseView = { value: new T.Matrix4() };
  const restore = quad(
    { image: { value: painted.texture }, depth: uniforms.depth, inverseView, layer },
    `
    uniform sampler2DArray image,depth;
    uniform sampler2D shadeMap, skyMap, stillShade, stillSky;
    uniform int layer;
    uniform mat4 inverseView;
    uniform vec3 field;
    uniform vec2 sun;
    varying vec2 st;
    vec2 mapPoint(vec2 p){return .5+(p-field.xy)*field.z*vec2(.5,-.5);}
    float extra(sampler2D live, sampler2D fixedMap, vec2 at, float y, float reach) {
      vec2 heights = vec2(textureLod(live,mapPoint(at),0.).r,textureLod(fixedMap,mapPoint(at),0.).r);
      vec2 hit=smoothstep(.04,reach,heights*9.-(.3+y));
      return hit.x-hit.y;
    }
    void main() {
      vec4 colour=texture2D(image,vec3(st,0.));
      float z=texelFetch(depth,ivec3(ivec2(gl_FragCoord.xy),layer),0).r;
      vec3 p=(inverseView*vec4(2.*st-1.,2.*z-1.,1.)).xyz;
      // D24 resolves one sample, which need not be the pixel centre.
      // Bound its vertical error before treating a lawn pixel as a caster.
      float edge=abs(inverseView[1][1])/float(textureSize(depth,0).y)+.001;
      if(p.y>edge && p.y<5. && max(abs(p.x),abs(p.z))<22.18) {
        vec2 d=vec2(.031,.047),at=p.xz-p.y*sun;
        float sum=0.;
        for(int i=0;i<3;i++){
          sum+=.19*extra(shadeMap,stillShade,at+d,p.y,.31);
          sum+=.14*extra(skyMap,stillSky,p.xz+d*2.1,p.y,.25+.15*float(i));
          d=mat2(-.81,1.22,-1.22,-.81)*d;
        }
        colour.rgb*=sum*(-1./3.)+1.;
      }
      gl_FragColor=colour;
      gl_FragDepth=z;
    }`,
    true,
  );
  // Unlike the stream, moving plants use the depth test without sampling
  // cached depth. Stationary buildings can stay in the painted backdrop.
  const motion = water.userData.motion;
  // On the fixed camera a point projects down to z - .623 y.
  // Keep a margin around the full playable field and its tallest roof.
  // The river shader may read cached depth only outside that envelope.
  const separated = town?.models && water.userData.waterline > 26 &&
    water.userData.channel?.every(([left, , , near, low]) => near - left - 1.24 * low < -58);
  let paintedLight;
  const overlay = new T.Scene(),
    controls = new T.Scene();
  overlay.add(water);
  controls.add(feedback);
  // Terrain, trees and water keep their world transforms. Animation,
  // detail levels and visible instance prefixes change independently.
  for (const layer of [scene, overlay]) {
    layer.updateMatrixWorld();
    layer.matrixWorldAutoUpdate = false;
  }
  renderer.orderTerrain?.(scene);
  const last = new T.Matrix4(),
    vp = new T.Matrix4(),
    size = new T.Vector2();
  const frustum = new T.Frustum();
  const baked = new T.Matrix4(),
    cut = new T.Matrix4();
  let shiftZoom,
    valid = false,
    still = false,
    flowing = false,
    sliding = false,
    held = false;
  // A pan is a translation of the entire illustration. Keep a small
  // border in the same texture. Moving things still run at native scale.
  function reuse() {
    const a = baked.elements,
      b = vp.elements;
    const scale = a[0] / b[0],
      x = (a[12] - b[12] * scale + 1 - scale) / 2,
      y = (a[13] - b[13] * scale + 1 - scale) / 2;
    if (scale < 0.91 || x < 0.002 || y < 0.002 || x + scale > 0.998 || y + scale > 0.998) return false;
    offset.value.set(x, y, scale, (b[14] - a[14]) / 2);
    return true;
  }
  // A locked, dry view already holds each resolved colour tile. Redraw
  // only the old and new extents of live paint. The shadows have their
  // own, slower clock, so keep their bounds until the next projection.
  const footprint = new T.Sphere();
  function rectangles() {
    return Array.from({ length: sheets }, () => [0, 0, 0, 0]);
  }
  const lit = rectangles(),
    live = rectangles(),
    old = rectangles();
  // A stationary camera only needs to redraw the area reached by the
  // windblown meadow or the stream, including the full range of motion.
  const wet = rectangles();
  let stamp, ready, bounded, waterOnly, dry;
  function projectMotion() {
    const { waterline, littoral } = water.userData;
    const channel = motion ? motion.patches : water.userData.channel;
    const { x: w, y: h } = size,
      stride = page.value.y;
    const m = vp.elements;
    if (
      !channel ||
      (!motion && (!littoral || waterline == null)) ||
      m[0] <= 0 ||
      m[1] >= 0 ||
      m[5] <= 0 ||
      Math.abs(m[8] + m[0]) + Math.abs(m[9] - m[1]) + Math.abs(m[4]) > 1e-8
    )
      return false;
    const x0 = ((m[12] + 1) * w) / 2,
      y0 = ((m[13] + 1) * h) / 2;
    const ax = (m[0] * w) / 2,
      ay = (m[1] * h) / 2,
      up = (m[5] * h) / 2;
    for (let i = 0; i < sheets; i++) {
      const o = i * stride,
        box = wet[i],
        n = stride + 2;
      box[0] = w;
      box[1] = h;
      box[2] = box[3] = 0;
      if (!motion) {
        // A visible vertex satisfies x-z >= left and z >= the local
        // coastline. Find the lowest x+z under those constraints. Further
        // columns cannot improve it once x+waterline passes that minimum.
        const left = (o - 2 - x0) / ax;
        let sum = Infinity;
        for (let j = Math.max(0, Math.floor(2 * (84 + left + waterline))); j < littoral.length; j++) {
          const x = j * 0.5 - 84,
            z = littoral[j];
          if (x + waterline >= sum) break;
          if (x + 0.5 >= left + z) sum = Math.min(sum, Math.max(x + z, left + 2 * z));
        }
        const top = Math.ceil(y0 + ay * sum - 0.068 * up) + 2;
        if (top > 0) {
          box[0] = box[1] = 0;
          box[2] = n;
          box[3] = top;
        }
      }
      for (const [l, r, b, t, low, high] of channel) {
        const a = Math.floor(x0 + ax * l) - o - 2,
          c = Math.ceil(x0 + ax * r) - o + 2;
        const d = Math.floor(y0 + ay * t + up * low) - 2,
          e = Math.ceil(y0 + ay * b + up * high) + 2;
        if (a >= n || c <= 0 || d >= h || e <= 0) continue;
        box[0] = Math.min(box[0], a);
        box[1] = Math.min(box[1], d);
        box[2] = Math.max(box[2], c);
        box[3] = Math.max(box[3], e);
      }
    }
    return true;
  }
  // Divide the motion across the actual overlapping tile boundaries.
  function cover(boxes, x, y, z, r, a = 0, b = 0, c = 0) {
    const { x: w, y: h } = size,
      stride = page.value.y;
    const m = vp.elements;
    const scale = (0.5 * h) / camera.top;
    const u = ((m[0] * x + m[8] * z + m[12] + 1) * w) / 2;
    const v = ((m[1] * x + m[5] * y + m[9] * z + m[13] + 1) * h) / 2;
    const dx = ((m[0] * a + m[8] * c) * w) / 2,
      dy = ((m[1] * a + m[5] * b + m[9] * c) * h) / 2;
    const radius = r * scale + 2;
    const l = Math.floor(u + Math.min(0, dx) - radius),
      t = Math.floor(v + Math.min(0, dy) - radius);
    const right = Math.ceil(u + Math.max(0, dx) + radius),
      top = Math.ceil(v + Math.max(0, dy) + radius);
    if (t >= h || top <= 0) return;
    for (let i = 0; i < sheets; i++) {
      const x = i * stride,
        box = boxes[i];
      if (l >= x + stride + 2 || right <= x) continue;
      box[0] = Math.min(box[0], l - x);
      box[1] = Math.min(box[1], t);
      box[2] = Math.max(box[2], right - x);
      box[3] = Math.max(box[3], top);
    }
  }
  function dirtyRegions(enabled, lighting) {
    const tick = town?.scene.userData.lightTick;
    const shadow = tick !== stamp;
    stamp = tick;
    if (!enabled || (!shadow && !ready)) return (ready = false);
    const { x: w, y: h } = size;
    const sun = lighting.sun.value;
    if (shadow)
      for (const box of lit) {
        box[0] = w;
        box[1] = h;
        box[2] = box[3] = 0;
      }
    for (let i = 0; i < sheets; i++) {
      const box = live[i];
      box[0] = w;
      box[1] = h;
      box[2] = box[3] = 0;
    }
    function visit(o) {
      if (!o.isMesh || (paintedLight && o.userData.fixed) || o.material.uniforms?.groundField) return;
      const g = o.isSkinnedMesh ? o : o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      footprint.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
      const { x, y, z } = footprint.center,
        r = footprint.radius;
      cover(live, x, y, z, r);
      if (!shadow || !o.layers.isEnabled(1) || (paintedLight && o.userData.liveStart)) return;
      const top = y + r + 0.05;
      // Receivers lie between the ground and the caster. Include the
      // full sun sweep, the lawn kernel, linear filtering and rounding.
      cover(lit, x, 0, z, r + 0.58, 0, top, 0);
      cover(
        lit,
        x - sun.x * y,
        0,
        z - sun.y * y,
        r * Math.hypot(1, sun.x, sun.y) + 0.58,
        sun.x * top,
        top,
        sun.y * top,
      );
    }
    visibleMeshes(town.scene, visit);
    for (let i = 0; i < sheets; i++)
      for (let k = 0; k < 4; k++) {
        const join = k < 2 ? Math.min : Math.max;
        const next = join(lit[i][k], live[i][k]);
        live[i][k] = join(old[i][k], next);
        if (flowing) live[i][k] = join(live[i][k], wet[i][k]);
        old[i][k] = next;
      }
    const previous = ready;
    ready = true;
    return previous;
  }
  // A dry view can stay in the compositor through payouts and pointer
  // hovers. Release offscreen targets only once we actually suspend.
  let parked = false, pending = 0;
  // While a press is still below the drag threshold, prepare the first
  // overscan offscreen. The native resting image stays in the compositor.
  draw.prime = () => {
    if (parked && valid && still && !flowing && !renderer.lost) {
      draw(false, true, false, true);
      if (!parked) {
        renderer.setRenderTarget(null);
        renderer.getContext?.().flush();
        pending = 8;
        sliding = false;
        still = true;
      }
    }
  };
  draw.park = () => {
    if (!valid || parked || renderer.lost) return;
    cache.dispose();
    painted.dispose();
    pending = 0;
    parked = true;
  };
  // In a dry pan the final illustration is sufficient. Keep the grid fixed,
  // recycle its outgoing pixels, and use two freed bands as temporary space.
  // A change of scale or a live overlay requests a fresh colour/depth pair.
  let moving, ox, oy, previousX, previousY, job, halo, blur, room;
  function chunk(l, t, m, n, x, y) {
    const gl = renderer.getContext(), { x:w, y:h } = size;
    const p = camera.projectionMatrix.elements, u = p[0], v = p[5];
    const a = m + 2 * halo, b = n + 2 * halo;
    const stride = page.value.y;
    // Geometry extends past the contact and focus kernels on every side.
    // Preserve the phase of the original camera and the four MSAA samples.
    renderer.setRenderTarget(cache);
    cache.resolveDepthBuffer = true;
    gl.enable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, a, b);
    gl.scissor(0, 0, a, b);
    p[0] = u * 0.945 * w / a;
    p[5] = v * 0.945 * h / b;
    p[12] = (w + 2 * (x - l + halo)) / a - 1;
    p[13] = (h + 2 * (y - t + halo)) / b - 1;
    cull(frustum.setFromProjectionMatrix(cut.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)));
    renderer.render(scene, camera, null, frustum);
    p[0] = u;
    p[5] = v;
    p[12] = p[13] = 0;
    // Scissor survives the resolve. The first sheet contains raw 3D,
    // the second holds the contact-lit centre with a small focus border.
    renderer.nextBand(stride);
    cache.resolveDepthBuffer = false;
    gl.viewport(0, 0, w, h);
    gl.scissor(halo - blur, halo - blur, m + 2 * blur, n + 2 * blur);
    paint(resolve);
    renderer.setRenderTarget(painted);
    // A rectangle can straddle either or both cyclic texture seams.
    // Only its final colour pass splits, never the 3D rendering.
    for (let i = (l % w + w) % w; i + m > 0; i -= w) {
      for (let j = (t % h + h) % h; j + n > 0; j -= h) {
        gl.viewport(i - halo - stride, j - halo, w, h);
        gl.scissor(i, j, m, n);
        paint(soften);
      }
    }
    renderer.setRenderTarget(null);
    gl.disable(gl.SCISSOR_TEST);
  }
  function scroll() {
    const { x:w, y:h } = size, a = baked.elements, b = vp.elements;
    const x = (a[12] - b[12] * 0.945) * w / 2;
    const y = (a[13] - b[13] * 0.945) * h / 2;
    const mx = 0.0275 * w - 2, my = 0.0275 * h - 2;
    let ran = false;
    for (;;) {
      const dx = x - ox, dy = y - oy;
      const needed = Math.abs(dx) > mx || Math.abs(dy) > my;
      if (!job) {
        // Prefetch only in the direction of motion. Leave a reversal margin
        // on both sides of the discarded strip until all its pieces land.
        if (ran && !needed) break;
        // Ignore camera rounding far below one screen pixel.
        const sx = needed || (x - previousX) * Math.sign(dx) > 1e-6 ? Math.abs(dx) / mx : 0;
        const sy = needed || (y - previousY) * Math.sign(dy) > 1e-6 ? Math.abs(dy) / my : 0;
        if (Math.max(sx, sy) < 0.33) break;
        const vertical = sx > sy;
        const d = vertical ? dx : dy, margin = vertical ? mx : my;
        const step = Math.round(d + Math.sign(d) * margin * 0.65);
        const count = vertical ? 2 : Math.ceil(w / room);
        job = { vertical, step, count, i:0 };
      }
      const {vertical, step, count} = job;
      if (ran && !needed && Math.abs(vertical ? dx - step : dy - step) <= (vertical ? mx : my)) break;
      const length = vertical ? h : w;
      const from = Math.floor(job.i * length / count);
      const width = Math.floor(++job.i * length / count) - from;
      // Initial filtering clamps at the old edges. Refresh their surviving
      // inner halo once as each edge first becomes part of the interior.
      const moved = (vertical ? ox : oy) * Math.sign(step);
      const back = moved > 0 ? 0 : Math.max(0, halo + moved);
      const depth = Math.abs(step) + back;
      if (vertical) chunk(ox + (step > 0 ? w - back : step), oy + from, depth, width, x, y);
      else chunk(ox + from, oy + (step > 0 ? h - back : step), width, depth, x, y);
      if (job.i === count) {
        if (vertical) ox += step;
        else oy += step;
        job = false;
      }
      ran = true;
    }
    previousX = x;
    previousY = y;
    offset.value.set(0.0275 + (x % w) / w, 0.0275 + (y % h) / h, 0.945, 0);
    layer.value = -2;
    paint(screen);
    layer.value = -1;
  }
  let previousTop;
  function draw(focus, dragging, pinching, prime) {
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    const showTown = town?.prepare(renderer, frustum, camera);
    renderer.getDrawingBufferSize(size);
    // A hidden canvas may resize twice and return to its original size.
    // The old image was cleared even if the offscreen dimensions match.
    if (renderer.canvasCleared) still = renderer.canvasCleared = false;
    // Moving between displays can change DPR without changing the physical
    // drawing dimensions. Drop the old band only when sample count changes.
    const requested = renderer.sceneSamples || samples;
    if (cache.samples !== requested) {
      cache.dispose();
      cache.samples = requested;
      valid = false;
    }
    if (cache.width !== size.x || cache.height !== size.y) {
      cache.setSize(size.x, size.y);
      painted.setSize(size.x, size.y);
      // Each viewport starts on a two-pixel fragment quad.
      const stride = 2 * Math.ceil(size.x / (2 * sheets));
      page.value.set(size.x, stride, 1 / (stride + 2));
      single.set(size.x, size.x, 1 / size.x);
      valid = false;
    }
    const light = showTown && !focus && !town.scene.userData.moving && town.scene.userData.staticLight;
    const markers = feedback.children.some((m) => m.visible);
    if (prime || parked || pending) {
      const same = valid && still && !showTown && !markers && vp.equals(last);
      if (prime) {
        if (!same) return;
      } else if (same) {
        if (pending && !--pending) draw.park();
        return town?.villageBounds && !frustum.intersectsSphere(town.villageBounds);
      } else if (pending) {
        if (!dragging || pinching || showTown || markers) parked = true;
        pending = 0;
      }
    }
    const repaintLight = parked && paintedLight && paintedLight === light && vp.equals(last);
    // Nothing from the discarded cache may be reprojected or clipped.
    const wakingDrag = prime || (parked && valid && dragging && !vp.equals(last));
    if (parked) {
      ready = valid = parked = false;
    }
    const moved = !valid || !vp.equals(last);
    const reset = paintedLight && (paintedLight !== light || moved);
    if (reset) paintedLight = undefined;
    // A direction change can repeat one integer pointer coordinate.
    // Settle the overscan once the hand rests or the drag ends.
    // At most one duplicate frame, even when events repeat continuously.
    const pausing = sliding && dragging && !held && !moved && !reset;
    held = pausing;
    const pan = pausing || ((valid || wakingDrag) &&
      moved &&
      Math.abs(vp.elements[12] - last.elements[12]) < 0.18 &&
      Math.abs(vp.elements[13] - last.elements[13]) < 0.18 &&
      Math.abs(vp.elements[0] / last.elements[0] - 1) < 0.024);
    let repaint = moved || (sliding && !pausing) || reset;
    sliding = pan;
    if (moved) {
      last.copy(vp);
      flowing = water.children.some((m) => m.visible && (!m.isMesh || frustum.intersectsObject(m)));
      bounded = flowing && projectMotion();
      // A single wide sphere can straddle the village even when every
      // moving patch misses the screen. Let that view go to sleep.
      dry = !flowing || (bounded && wet.every((box) => box[2] <= box[0]));
      if (motion && dry) flowing = false;
    }
    // Keep fractional zoom reuse and two-finger translation on their
    // original path. Even a slow pinch must not rebuild a full atlas.
    const plain = pan && !pinching && previousTop === camera.top && !showTown && !flowing && !markers && !reset &&
      camera.top < 15 && Math.min(size.x, size.y) > 144;
    previousTop = camera.top;
    if (moving && plain && moving === camera.top && !wakingDrag) return scroll();
    const rebuild = moving || wakingDrag;
    if (rebuild) {
      // A live overlay can interrupt the held callback. Its depth must
      // be rebuilt even when the pointer has not advanced this frame.
      moving = shiftZoom = 0;
      repaint = true;
    }
    if (repaint && (reset || !pan || rebuild || !reuse())) {
      const p = camera.projectionMatrix.elements,
        scale = pan ? 0.945 : 1;
      const x = p[0],
        y = p[5],
        w = size.x,
        h = size.y,
        span = (2 * camera.top) / scale;
      const a = baked.elements,
        b = vp.elements;
      p[0] *= scale;
      p[5] *= scale;
      cache.resolveDepthBuffer = true;
      // At map scale the contact pass is a copy. Shift the existing colour
      // and depth by whole texels to preserve detail, including on reversals.
      if (pan && shiftZoom === camera.top) {
        const dx = Math.round(((a[12] - b[12] * scale) * w) / 2),
          dy = Math.round(((a[13] - b[13] * scale) * h) / 2);
        offset.value.set(dx / w, dy / h, 1, (b[14] - a[14]) / 2);
        slope.value = 0;
        a[12] -= (2 * dx) / w;
        a[13] -= (2 * dy) / h;
        a[14] = b[14];
        const gl = renderer.getContext();
        // Like an overlapping array copy, start at the end that leaves
        // the next band's source depth intact, even on a pan reversal.
        bands((origin, end) => {
          paint(screen);
          gl.enable(gl.SCISSOR_TEST);
          // Fit the camera and both culling passes to each newly visible strip.
          function edge(l, t, m, n) {
            const right = Math.min(end, l + m);
            l = Math.max(l, origin);
            m = right - l;
            if (m <= 0) return;
            gl.viewport(l - origin, t, m, n);
            gl.scissor(l - origin, t, m, n);
            p[0] = (x * scale * w) / m;
            p[5] = (y * scale * h) / n;
            p[12] = ((a[12] - b[12] * scale + 1) * w - 2 * l) / m - 1;
            p[13] = ((a[13] - b[13] * scale + 1) * h - 2 * t) / n - 1;
            cull(
              frustum.setFromProjectionMatrix(
                cut.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
              ),
            );
            renderer.render(scene, camera, null, frustum);
          }
          const mx = Math.abs(dx),
            my = Math.abs(dy);
          if (dx) edge(dx > 0 ? w - mx : 0, 0, mx, h);
          if (dy) edge(dx < 0 ? mx : 0, dy > 0 ? h - my : 0, w - mx, my);
          gl.disable(gl.SCISSOR_TEST);
          gl.viewport(origin ? -origin : 0, 0, w, h);
        }, dx < 0);
        reuse();
        p[12] = p[13] = 0;
      } else {
        baked.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        offset.value.set((1 - scale) / 2, (1 - scale) / 2, scale, 0);
        bands(() => {
          frustum.setFromProjectionMatrix(baked);
          if (cache.band) renderer.clipBand(frustum);
          cull(frustum);
          renderer.render(scene, camera, null, frustum);
        });
      }
      const world = camera.matrixWorld.elements;
      slope.value = pan ? (span * world[5]) / (world[9] * h * uniforms.range.value) : 0;
      p[0] = x;
      p[5] = y;
      uniforms.span.value = span;
      shiftZoom = pan && camera.top >= 16 && Math.min(w, h) > 20 ? camera.top : 0;
      uniforms.pixel.value.set(1 / size.x, 1 / size.y);
      renderer.setRenderTarget(painted);
      paint(resolve);
      valid = true;
      // The first projection has complete raw and contact-lit surfaces.
      // Finish once and put the result in the existing single-sheet texture.
      if (plain && cache.band) {
        // The cross filter rotates a normalised texture offset. Bound its
        // reach in physical texels after the aspect ratio changes axes.
        const reach = Math.max(2.12, 1.196 * w / h, 2.12 * h / w);
        blur = Math.ceil(Math.max(0.58, Math.min(2.46, 0.0123 * h / span)) * reach) + 1;
        halo = Math.ceil(0.196 * h / span) + blur + 1;
        room = Math.min(page.value.y, w - page.value.y) - 2 * halo;
        if (room > w * 0.14 + halo && h > halo * 4) {
          output.value = painted.texture;
          lastPage.value = single;
          cache.resolveDepthBuffer = false;
          bands(() => paint(soften));
          renderer.setRenderTarget(painted);
          uniforms.span.value = 32;
          paint(resolve);
          uniforms.span.value = span;
          renderer.setRenderTarget(null);
          output.value = cache.texture;
          lastPage.value = page.value;
          moving = camera.top;
          ox = oy = previousX = previousY = 0;
          still = ready = waterOnly = job = false;
          if (prime) return;
          return scroll();
        }
      }
    }
    if (prime) return;
    if (light && !paintedLight && !pan && (!repaint || repaintLight) &&
      (!flowing || motion || (bounded && separated && camera.top >= 9 && size.y > 8 * camera.top))) {
      // Add the static colour and depth to the existing illustration.
      // Only the time-independent casters are present in the baked light.
      cache.resolveDepthBuffer = true;
      const { skyMap, shadeMap, stillSky, stillShade } = light;
      const sky = skyMap.value,
        shade = shadeMap.value;
      skyMap.value = stillSky.value;
      shadeMap.value = stillShade.value;
      try {
        bands((origin) => {
          layer.value = origin / page.value.y;
          paint(screen);
          renderer.autoClear = false;
          renderer.render(town.scene, camera, null, null, true);
          renderer.autoClear = true;
        });
      } finally {
        renderer.autoClear = true;
        skyMap.value = sky;
        shadeMap.value = shade;
        layer.value = -1;
      }
      renderer.setRenderTarget(painted);
      // The ambient pass is a straight copy for spans at least 32.
      const span = uniforms.span.value;
      uniforms.span.value = 32;
      paint(resolve);
      uniforms.span.value = span;
      inverseView.value.copy(vp).invert();
      Object.assign(restore.children[0].material.uniforms, light);
      paintedLight = light;
    }
    // Water stays in front of the unmodified background. Include all
    // town geometry when visible here, preserving the original depth.
    const lighting = paintedLight || (!repaint && bounded && light);
    const clipped = dirtyRegions(lighting && !markers && cache.band && renderer.getContext, lighting);
    const quiet = !showTown && dry && !markers && !pan;
    if (quiet && still && !repaint)
      return town?.villageBounds && !frustum.intersectsSphere(town.villageBounds);
    still = quiet;
    const waves = bounded && !dry && !showTown && !markers && !pan && cache.band && renderer.getContext;
    const clip = clipped ? live : waves && waterOnly && !repaint ? wet : null;
    waterOnly = waves;
    const gl = clip && renderer.getContext();
    if (gl) gl.enable(gl.SCISSOR_TEST);
    if (!showTown && !flowing && !markers && !pan) {
      output.value = painted.texture;
      lastPage.value = single;
    } else {
      output.value = cache.texture;
      lastPage.value = page.value;
      cache.resolveDepthBuffer = false;
      bands((origin) => {
        if (paintedLight) layer.value = origin / page.value.y;
        if (gl) {
          const box = clip[origin / page.value.y];
          const x = Math.max(0, box[0]),
            y = Math.max(0, box[1]);
          const w = Math.min(cache.band, box[2]) - x,
            h = Math.min(cache.height, box[3]) - y;
          if (w <= 0 || h <= 0) {
            layer.value = -1;
            return;
          }
          gl.scissor(x, y, w, h);
        }
        paint(paintedLight ? restore : screen);
        layer.value = -1;
        renderer.autoClear = false;
        const patch = motion && bounded && cache.band && wet[origin / page.value.y];
        if (flowing && (!patch || patch[2] > patch[0])) {
          const uv = offset.value,
            x = uv.x;
          uv.x += (origin * uv.z) / cache.width;
          if (motion) {
            frustum.setFromProjectionMatrix(vp);
            if (cache.band) renderer.clipBand(frustum);
            motion.cull(frustum, origin / page.value.y);
            renderer.render(overlay, camera, null, frustum);
          } else renderer.render(overlay, camera);
          uv.x = x;
        }
        if (showTown && focus) town.drawFollowing(renderer, camera, focus);
        else if (showTown) renderer.render(town.scene, camera, null, null, paintedLight ? false : undefined);
        if (markers) renderer.render(controls, camera);
        renderer.autoClear = true;
      });
    }
    renderer.setRenderTarget(null);
    if (gl) gl.disable(gl.SCISSOR_TEST);
    renderer.autoClear = true;
    paint(soften);
  }
  return draw;
}
