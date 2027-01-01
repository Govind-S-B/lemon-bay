import * as T from '../../vendor/three.module.js';
import { worldSphere, visibleMeshes } from '../rendering/meshes.js';

const fullscreen = 'out vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';
// The pan cache leaves a 2.75% border at each end of each axis.
const panScale = 0.945, border = 0.0275;

// Adjacent layers overlap by two pixels for linear filtering. Odd
// widths can leave padding, so clamp to the last texel centre.
const sampling = `
  uniform vec3 page;
  vec3 tile(vec2 uv) {
    float x=min(uv.x*page.x,page.x-.5);
    float layer=max(0.,floor((x-1.)/page.y));
    return vec3((x-layer*page.y)*page.z,uv.y,layer);
  }`;
// Symmetric depth taps darken crevices without outlining silhouettes.
const contacts =
  sampling +
  `
  in vec2 st;
  uniform sampler2DArray image,depth;
  uniform vec2 pixel;
  uniform float span,range;
  float sampleHeight(vec2 offset,float z,float radius){
    float delta=(z-texture(depth,tile(st+offset)).x)*range;
    return clamp(delta/radius,-1.,1.)*(1.-smoothstep(1.4*radius,4.*radius,abs(delta)));
  }
  void main(){
    vec4 surface=texture(image,tile(st));
    float z=texture(depth,tile(st)).x;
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
    frag=vec4(color,surface.a);
  }`;

// Composite grass before filtering. Opaque alpha controls edge hardness.
const finish =
  sampling +
  `
  in vec2 st;
  uniform sampler2DArray image;
  uniform vec2 pixel;
  uniform float span;
  vec3 tap(vec2 p){return tile(clamp(p,pixel*.5,1.-pixel*.5));}
  vec3 crossSamples(vec2 d){
    vec2 o=vec2(-d.y,d.x);
    return texture(image,tap(st+d)).rgb+texture(image,tap(st-d)).rgb
          +texture(image,tap(st+o)).rgb+texture(image,tap(st-o)).rgb;
  }
  void main(){
    vec4 sampleColor=texture(image,tile(st));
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
        sum+=crossSamples(d*vec2(2.12,-.917))*.038;
      }
      color=mix(color,sum,close*(.572+.418*soft));
    }
    frag=vec4(color,1.);
  }`;

// Keep the still illustration and its depth while the grass and town move.
export function sceneRenderer(renderer, scene, camera, { air, motion, cull }, feedback, town, samples = 4) {
  const plane = new T.PlaneGeometry(2, 2);
  function quad(uniforms, fragmentShader, depthWrite = false) {
    const material = new T.ShaderMaterial({
      uniforms, vertexShader: fullscreen, fragmentShader, depthWrite, depthFunc: T.AlwaysDepth,
    });
    return new T.Scene().add(new T.Mesh(plane, material));
  }
  const cache = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples,
  });
  // Full-screen passes consume clip-space positions directly.
  function paint(quad) {
    renderer.render(quad, camera, quad.children);
  }
  const sheets = renderer.sceneBands || 3;
  // All strips and cullers share one drawing-buffer layout for the frame.
  let w, h, stride, bandCount;
  cache.texture.sheets = cache.depthTexture.sheets = sheets;
  function bands(pass, reverse = false) {
    renderer.setRenderTarget(cache);
    const { band } = cache;
    if (!band) return pass(0, 0, w);
    for (let i = 0; i < bandCount; i++) {
      const index = reverse ? bandCount - 1 - i : i;
      const origin = index * stride;
      renderer.nextBand(origin);
      pass(index, origin, Math.min(w, origin + band));
    }
  }
  const painted = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  painted.texture.sheets = 1;
  painted.texture.tileable = true;
  const page = { value: new T.Vector3() };
  const uniforms = {
    page,
    image: { value: cache.texture },
    depth: { value: cache.depthTexture },
    pixel: { value: new T.Vector2() },
    span: { value: 1 },
    range: { value: camera.far - camera.near },
  };
  const resolve = quad(uniforms, contacts);
  // The second resolve preserves the first pass's depth for the next frame.
  const output = { value: cache.texture }, lastPage = { value: page.value };
  const single = new T.Vector3();
  const soften = quad({ ...uniforms, image: output, page: lastPage }, finish);
  function finishFrom(flat) {
    output.value = flat ? painted.texture : cache.texture;
    lastPage.value = flat ? single : page.value;
  }
  // Contact shading is a straight copy at spans of 32 or more.
  function resolveToPaint(span, copy = false) {
    renderer.setRenderTarget(painted);
    uniforms.span.value = copy ? 32 : span;
    if (uniforms.span.value >= 32 && cache.band && renderer.displayBands) renderer.displayBands(cache);
    else paint(resolve);
    uniforms.span.value = span;
  }
  const offset = { value: new T.Vector4(0, 0, 1, 0) };
  const slope = { value: 0 };
  const layer = { value: -1 };
  const screen = quad(
    { image: { value: painted.texture }, depth: uniforms.depth, offset, slope, page, layer },
    sampling +
      `
    in vec2 st;
    uniform sampler2DArray image,depth;
    uniform vec4 offset;
    uniform float slope;
    uniform int layer;
    void main(){
      vec2 uv=st*offset.z+offset.xy;
      frag=texture(image,vec3(uv,0.));
      // The bilinear reprojection in a pan softens adjacent texels. A
      // fractional-pixel correction vanishes at the original texel centres.
      if(offset.z<.9999) {
        vec2 grid=vec2(textureSize(image,0).xy);
        vec2 t=fract(uv*grid-.5);
        vec2 k=t*(1.-t)*0.55;
        vec2 dx=vec2(1./grid.x,0.),dy=vec2(0.,1./grid.y);
        vec3 c=frag.rgb*2.;
        frag.rgb+=k.x*(c-texture(image,vec3(uv-dx,0.)).rgb-texture(image,vec3(uv+dx,0.)).rgb)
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
      gl_FragDepth=texture(depth,tile(uv)).x+offset.w+slope*sub;
    }`,
    true,
  );
  // Restore just the difference between live and baked shadow maps.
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
    in vec2 st;
    vec2 mapPoint(vec2 p){return .5+(p-field.xy)*field.z*vec2(.5,-.5);}
    float extra(sampler2D live, sampler2D fixedMap, vec2 at, float y, float reach) {
      vec2 heights = vec2(textureLod(live,mapPoint(at),0.).r,textureLod(fixedMap,mapPoint(at),0.).r);
      vec2 hit=smoothstep(.04,reach,heights*9.-(.3+y));
      return hit.x-hit.y;
    }
    void main() {
      vec4 colour=texture(image,vec3(st,0.));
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
      frag=colour;
      gl_FragDepth=z;
    }`,
    true,
  );
  // Compile display passes while the first light maps and geometry are drawn.
  renderer.warm?.(resolve, screen, soften, restore);
  // Moving plants use the depth test, so stationary buildings can stay cached.
  let paintedLight;
  const overlay = new T.Scene().add(air),
    controls = new T.Scene().add(feedback);
  // Only the visible instance lists and detail levels change.
  for (const layer of [scene, overlay]) {
    layer.updateMatrixWorld();
    layer.matrixWorldAutoUpdate = false;
  }
  renderer.orderTerrain?.(scene);
  const last = new T.Matrix4(),
    vp = new T.Matrix4(),
    size = renderer.bufferSize;
  const frustum = new T.Frustum();
  const baked = new T.Matrix4(),
    cut = new T.Matrix4();
  let shiftZoom,
    valid = false,
    still = false,
    animated = false,
    sliding = false,
    held = false;
  // A pan is a translation of the entire illustration. Keep a small
  // border in the same texture. Moving things still run at native scale.
  function delta(i, scale = panScale) {
    return baked.elements[i] - vp.elements[i] * scale;
  }
  function reuse() {
    const a = baked.elements,
      b = vp.elements;
    const scale = a[0] / b[0],
      x = (delta(12, scale) + 1 - scale) / 2,
      y = (delta(13, scale) + 1 - scale) / 2;
    if (scale < 0.91 || x < 0.002 || y < 0.002 || x + scale > 0.998 || y + scale > 0.998) return false;
    offset.value.set(x, y, scale, (b[14] - a[14]) / 2);
    return true;
  }
  // Each band keeps the previous and current dirty rectangles. Shadow
  // bounds survive until the next light tick, meadow bounds until a pan.
  const footprint = new T.Sphere();
  const rectangles = () => Array.from({ length: sheets }, () => [0, 0, 0, 0]);
  const lit = rectangles(), meadow = rectangles();
  let live = rectangles(), old = rectangles();
  let stamp, previousBase, bounded, visibleMotion;
  function resetBoxes(boxes) {
    for (const box of boxes) {
      box[0] = w;
      box[1] = h;
      box[2] = box[3] = 0;
    }
  }
  function expand(box, left, bottom, right, top) {
    box[0] = Math.min(box[0], left);
    box[1] = Math.min(box[1], bottom);
    box[2] = Math.max(box[2], right);
    box[3] = Math.max(box[3], top);
  }
  // Divide a projected rectangle across the actual overlapping tile boundaries.
  function include(boxes, l, t, right, top, index) {
    if (t >= h || top <= 0) return;
    for (let i = 0; i < sheets; i++) {
      const x = i * stride;
      if (l < x + stride + 2 && right > x) {
        expand(boxes[i], l - x, t, right - x, top);
        if (index !== undefined && i < bandCount) lists[i].push(index);
      }
    }
  }
  const nonempty = box => box[2] > box[0];
  function projectMotion() {
    const m = vp.elements;
    if (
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
    const end = sheets * stride + 2;
    resetBoxes(meadow);
    visibleMotion = false;
    for (const p of motion.patches) {
      const l = Math.floor(x0 + ax * p[0]) - 2,
        right = Math.ceil(x0 + ax * p[1]) + 2;
      if (l >= end || right <= 0) continue;
      const bottom = Math.floor(y0 + ay * p[3] + up * p[4]) - 2,
        top = Math.ceil(y0 + ay * p[2] + up * p[5]) + 2;
      if (y0 + ay * p[7] < h + 2 && y0 + ay * p[6] > -2) visibleMotion = true;
      include(meadow, l, bottom, right, top);
    }
    return true;
  }
  function cover(boxes, x, y, z, r, a = 0, b = 0, c = 0) {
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
    include(boxes, l, t, right, top);
  }
  // Both the lighting bounds and the band lists use the same world sphere.
  const lists = [], cuts = [];
  let views;
  function partition(visit) {
    const { drawn } = town.scene;
    if (!cache.band || !drawn) {
      if (visit) visibleMeshes(town.scene, visit);
      return;
    }
    for (let i = 0; i < bandCount; i++) {
      (lists[i] ??= []).length = 0;
      const f = (cuts[i] ??= new T.Frustum());
      renderer.clipBand(f.setFromProjectionMatrix(vp), i * stride, cache);
    }
    // Only the two horizontal plane offsets change between bands.
    // Project the centre once, including spheres straddling a seam.
    const planes = cuts[0].planes;
    objects: for (let k = 0; k < drawn.length; k++) {
      const o = drawn[k];
      if (paintedLight && o.userData.fixed && !o.userData.liveStart) continue;
      const bound = o.frustumCulled && worldSphere(o, footprint);
      if (visit && visit(o, bound, k)) continue;
      if (!bound) {
        for (let i = 0; i < bandCount; i++) lists[i].push(k);
        continue;
      }
      const { center, radius } = bound;
      for (let j = 2; j < 6; j++)
        if (planes[j].distanceToPoint(center) < -radius) continue objects;
      const x = planes[1].normal.dot(center);
      for (let i = 0; i < bandCount; i++) {
        const [right, left] = cuts[i].planes;
        if (x + left.constant < -radius) break;
        if (right.constant - x >= -radius) lists[i].push(k);
      }
    }
    return lists;
  }
  function dirtyRegions(enabled, lighting, repaint) {
    const tick = town?.scene.userData.lightTick;
    const shadow = tick !== stamp;
    const base = lighting || painted;
    const previous = !repaint && previousBase === base;
    stamp = tick;
    if (!enabled || (lighting && !shadow && !previous)) return (previousBase = false);
    // Between lighting ticks the old shadow remains valid. Restore its
    // footprint only on the frame that replaces it, even if its caster moved.
    const sun = shadow && lighting && lighting.sun.value;
    const reach = sun && Math.hypot(1, sun.x, sun.y);
    if (sun) {
      for (let i = 0; i < sheets; i++) expand(old[i], ...lit[i]);
      resetBoxes(lit);
    }
    resetBoxes(live);
    function visit(o, bound, k) {
      if (!o.isMesh || (paintedLight && o.userData.fixed) || o.material.uniforms?.groundField) return;
      const { center: { x, y, z }, radius: r } = bound || worldSphere(o, footprint);
      const box = paintedLight && o.geometry.liveBounds;
      if (box) {
        const m = cut.multiplyMatrices(vp, o.matrixWorld).elements;
        // Use the full sphere if either projected axis has changed.
        if (m[0] > 0 && m[1] < 0 &&
            Math.abs(m[8] + m[0]) + Math.abs(m[9] - m[1]) + Math.abs(m[4]) + Math.abs(m[5] + m[1] * box[4]) < 1e-8) {
          if (sun) cover(lit, x, y, z, r);
          const u = (1 + m[12]) * w / 2, v = (1 + m[13]) * h / 2;
          const dx = m[0] * w / 2, dy = -m[1] * h / 2;
          // These windows, lamps and water already have an exact screen
          // rectangle. Do not send the whole roof sphere to every band.
          include(live, Math.floor(u + dx * box[0]) - 2, Math.floor(v + dy * box[1]) - 2,
            Math.ceil(u + dx * box[2]) + 2, Math.ceil(v + dy * box[3]) + 2, k);
          return true;
        }
      }
      cover(live, x, y, z, r);
      if (!sun || !o.layers.isEnabled(1) || (paintedLight && o.userData.liveStart)) return;
      const top = y + r + 0.05;
      // Receivers lie between the ground and the caster. Include the
      // full sun sweep, the lawn kernel, linear filtering and rounding.
      cover(lit, x, 0, z, r + 0.58, 0, top, 0);
      cover(lit, x - sun.x * y, 0, z - sun.y * y, r * reach + 0.58, sun.x * top, top, sun.y * top);
    }
    if (lighting) views = partition(visit);
    const damage = old;
    old = live;
    live = damage;
    for (let i = 0; i < sheets; i++) {
      expand(live[i], ...old[i]);
      if (sun) expand(live[i], ...lit[i]);
      // Keep the original overscan and clock. A stationary frame only needs
      // restoring if some moving geometry actually touches the view.
      if (animated && (lighting || visibleMotion)) expand(live[i], ...meadow[i]);
    }
    // Redraw both cells when a highlight moves. A resting highlight only
    // changes at intersections with other animation.
    for (const marker of feedback.children) {
      const data = marker.userData;
      if (!data?.markerRadius) {
        if (marker.visible) return (previousBase = false); // Grid or placement guide.
        continue;
      }
      const before = data.lastCell,
        after = marker.visible && marker.position;
      if (after && before?.equals(after)) continue;
      if (before) cover(live, before.x, before.y, before.z, data.markerRadius);
      if (after) cover(live, after.x, after.y, after.z, data.markerRadius);
      data.lastCell = after ? (before || new T.Vector3()).copy(after) : null;
    }
    previousBase = base;
    return previous;
  }
  // Leave the last frame in the compositor when the village sleeps.
  let parked = false, pending = 0, settled = 0;
  function outside() {
    return town?.villageBounds && !frustum.intersectsSphere(town.villageBounds);
  }
  // Prepare overscan offscreen while a press is below the drag threshold.
  draw.prime = () => {
    if (parked && valid && still && !animated && !renderer.lost) {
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
  // Scroll the finished image over still terrain. Live overlays and zoom
  // need the original depth, so they invalidate this cache.
  let moving, ox, oy, previousX, previousY, job, halo, blur, room;
  // Keep two logical colour bands for the filter coordinates. The
  // renderbuffer separates their writes to a single resolved layer.
  function trim(height = 0, width = 0) {
    if (height === (cache.stripHeight || 0)) return;
    cache.dispose();
    cache.stripHeight = height;
    cache.stripWidth = width;
    cache.texture.sheets = height ? 2 : sheets;
    cache.depthTexture.sheets = height ? 1 : sheets;
  }
  // Centre a strip without changing the sample phase. The terrain and
  // instance cullers must see the same projection as the rasterizer.
  function strip(x, y, width, height, left, bottom) {
    const p = camera.projectionMatrix.elements;
    p[0] = x * panScale * w / width;
    p[5] = y * panScale * h / height;
    p[12] = left / width - 1;
    p[13] = bottom / height - 1;
    cut.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    cull(frustum.setFromProjectionMatrix(cut));
    renderer.render(scene, camera, null, frustum);
  }
  function chunk(l, t, m, n, x, y) {
    const gl = renderer.getContext();
    const p = camera.projectionMatrix.elements, u = p[0], v = p[5];
    const a = m + 2 * halo, b = n + 2 * halo;
    if (!cache.stripHeight) {
      // Horizontal chunks divide the width evenly. Vertical ones advance
      // at most the pan limit and one initial border (see room below).
      const across = Math.ceil(w / Math.ceil(w / room));
      trim(h - 2 * Math.floor(h / 4) + 2 * halo, Math.max(across, Math.ceil(w * 0.14) + halo) + 2 * halo);
    }
    // Include the contact and focus kernels on all sides.
    renderer.setRenderTarget(cache);
    cache.resolveDepthBuffer = true;
    gl.enable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, a, b);
    gl.scissor(0, 0, a, b);
    strip(u, v, a, b, w + 2 * (x - l + halo), h + 2 * (y - t + halo));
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
    // Only the final colour pass splits across cyclic texture seams.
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
    const x = delta(12) * w / 2, y = delta(13) * h / 2;
    const mx = border * w - 2, my = border * h - 2;
    let ran = false;
    for (;;) {
      const dx = x - ox, dy = y - oy;
      const needed = Math.abs(dx) > mx || Math.abs(dy) > my;
      if (!job) {
        // Prefetch in the direction of motion, retaining a reversal margin.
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
    offset.value.set(border + (x % w) / w, border + (y % h) / h, panScale, 0);
    layer.value = -2;
    paint(screen);
    layer.value = -1;
  }
  function bandView(matrix) {
    frustum.setFromProjectionMatrix(matrix);
    if (cache.band) renderer.clipBand(frustum);
    return frustum;
  }
  // Once fully projected, still ground can scroll in a single sheet.
  function beginScroll(span) {
    // The cross filter rotates a normalised texture offset. Bound its
    // reach in physical texels after the aspect ratio changes axes.
    const reach = Math.max(2.12, 1.196 * w / h, 2.12 * h / w);
    blur = Math.ceil(Math.max(0.58, Math.min(2.46, 0.0123 * h / span)) * reach) + 1;
    halo = Math.ceil(0.196 * h / span) + blur + 1;
    room = Math.min(stride, w - stride) - 2 * halo;
    if (room <= w * 0.14 + halo || h <= halo * 4) return;
    finishFrom(true);
    cache.resolveDepthBuffer = false;
    bands(() => paint(soften));
    resolveToPaint(span, true);
    renderer.setRenderTarget(null);
    finishFrom(false);
    moving = camera.top;
    ox = oy = previousX = previousY = 0;
    still = previousBase = job = false;
  }
  function projectGround(pan, plain) {
    const p = camera.projectionMatrix.elements;
    const x = p[0], y = p[5];
    const scale = pan ? panScale : 1, span = 2 * camera.top / scale;
    p[0] *= scale;
    p[5] *= scale;
    cache.resolveDepthBuffer = true;
    // At map scale the contact pass is a copy. Shift the existing colour
    // and depth by whole texels to preserve detail, including on reversals.
    if (pan && shiftZoom === camera.top) {
      const a = baked.elements, b = vp.elements;
      const dx = Math.round((delta(12) * w) / 2),
        dy = Math.round((delta(13) * h) / 2);
      offset.value.set(dx / w, dy / h, 1, (b[14] - a[14]) / 2);
      slope.value = 0;
      a[12] -= (2 * dx) / w;
      a[13] -= (2 * dy) / h;
      a[14] = b[14];
      const gl = renderer.getContext();
      const mx = Math.abs(dx), my = Math.abs(dy);
      // Like an overlapping array copy, start at the end that leaves
      // the next band's source depth intact, even on a pan reversal.
      bands((index, origin, end) => {
        const shifted = renderer.projectShift?.(paint, screen, dy < 0);
        if (!shifted) paint(screen);
        gl.enable(gl.SCISSOR_TEST);
        // Fit the camera and both culling passes to each newly visible strip.
        function edge(l, t, m, n) {
          const right = Math.min(end, l + m);
          l = Math.max(l, origin);
          m = right - l;
          if (m <= 0) return;
          gl.viewport(l - origin, t, m, n);
          gl.scissor(l - origin, t, m, n);
          strip(x, y, m, n,
            (delta(12) + 1) * w - 2 * l,
            (delta(13) + 1) * h - 2 * t);
          if (shifted) renderer.commitStrip();
        }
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
        cull(bandView(baked));
        renderer.render(scene, camera, null, frustum);
      });
    }
    const world = camera.matrixWorld.elements;
    slope.value = pan ? (span * world[5]) / (world[9] * h * uniforms.range.value) : 0;
    p[0] = x;
    p[5] = y;
    shiftZoom = pan && camera.top >= 16 && Math.min(w, h) > 20 ? camera.top : 0;
    uniforms.pixel.value.set(1 / w, 1 / h);
    resolveToPaint(span);
    valid = true;
    if (plain && cache.band) beginScroll(span);
  }
  function backdrop(index) {
    layer.value = index;
    paint(paintedLight ? restore : screen);
    renderer.autoClear = false;
  }
  function bakeTown(light) {
    // Bake only time-independent casters into the colour and depth.
    cache.resolveDepthBuffer = true;
    const { skyMap, shadeMap, stillSky, stillShade } = light;
    const sky = skyMap.value, shade = shadeMap.value;
    skyMap.value = stillSky.value;
    shadeMap.value = stillShade.value;
    try {
      bands(index => {
        backdrop(index);
        renderer.render(town.scene, camera, null, null, true);
        renderer.autoClear = true;
      });
    } finally {
      renderer.autoClear = true;
      skyMap.value = sky;
      shadeMap.value = shade;
      layer.value = -1;
    }
    resolveToPaint(uniforms.span.value, true);
    inverseView.value.copy(vp).invert();
    Object.assign(restore.children[0].material.uniforms, light);
    paintedLight = light;
  }
  let previousTop;
  function draw(focus, dragging, pinching, prime) {
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    const showTown = town?.prepare(renderer, frustum, camera, focus);
    // A resize can clear the canvas without changing the final dimensions.
    if (renderer.canvasCleared) still = previousBase = renderer.canvasCleared = false;
    // A new display can require a different sample count at the same size.
    const requested = renderer.sceneSamples || samples;
    if (cache.samples !== requested) {
      cache.dispose();
      cache.samples = requested;
      valid = false;
    }
    if (size.x !== w || size.y !== h) {
      w = size.x;
      h = size.y;
      cache.setSize(w, h);
      painted.setSize(w, h);
      // Each viewport starts on a two-pixel fragment quad.
      stride = 2 * Math.ceil(w / (2 * sheets));
      bandCount = Math.ceil(w / stride);
      page.value.set(w, stride, 1 / (stride + 2));
      single.set(w, w, 1 / w);
      valid = false;
    }
    const light = showTown && !focus && !town.scene.userData.moving && town.scene.userData.staticLight;
    const markers = feedback.children.some((m) => m.visible);
    const sameView = vp.equals(last);
    if (prime || parked || pending) {
      const same = valid && !showTown && sameView &&
        (still ? !markers : markers && !animated && previousBase === painted &&
          feedback.children.every(({ visible, position, userData }) =>
            visible ? userData?.lastCell?.equals(position) : !userData?.lastCell));
      if (prime) {
        if (!same) return;
      } else if (same) {
        if (pending && !--pending) draw.park();
        return outside();
      } else if (pending) {
        if (!dragging || pinching || showTown || markers) parked = true;
        pending = 0;
      }
    }
    const repaintLight = parked && paintedLight && paintedLight === light && sameView;
    // Nothing from the discarded cache may be reprojected or clipped.
    const wakingDrag = prime || (parked && valid && dragging && !sameView);
    if (parked) previousBase = valid = parked = false;
    const moved = !valid || !sameView;
    const reset = paintedLight && (paintedLight !== light || moved);
    if (reset) paintedLight = undefined;
    // Accept one repeated coordinate on a reversal before settling the pan.
    const pausing = sliding && dragging && !held && !moved && !reset;
    held = pausing;
    const b = vp.elements, prior = last.elements;
    const pan = pausing || ((valid || wakingDrag) && moved &&
      Math.abs(b[12] - prior[12]) < 0.18 && Math.abs(b[13] - prior[13]) < 0.18 &&
      Math.abs(b[0] / prior[0] - 1) < 0.024);
    let repaint = moved || (sliding && !pausing) || reset;
    sliding = pan;
    if (moved) {
      last.copy(vp);
      bounded = !motion.patches.length || projectMotion();
      // A broad sphere can overlap the camera while every patch misses.
      animated = motion.patches.length > 0 && (!bounded || meadow.some(nonempty));
    }
    // Fractional zoom and pinch translation reuse the complete image.
    const plain = pan && !pinching && previousTop === camera.top && !showTown && !animated && !markers && !reset &&
      camera.top < 15 && Math.min(w, h) > 144;
    previousTop = camera.top;
    if (moving && plain && moving === camera.top && !wakingDrag) return scroll();
    const rebuild = moving || wakingDrag;
    if (rebuild) {
      trim();
      // A live overlay can interrupt the held callback. Its depth must
      // be rebuilt even when the pointer has not advanced this frame.
      moving = shiftZoom = 0;
      repaint = true;
    }
    if (repaint && (reset || !pan || rebuild || !reuse())) {
      projectGround(pan, plain);
      if (moving && !prime) return scroll();
    }
    if (prime) return;
    if (light && !paintedLight && !pan && (!repaint || repaintLight)) bakeTown(light);
    const lighting = paintedLight || (!repaint && bounded && light);
    const quiet = !showTown && !animated && !markers && !pan;
    if (quiet && still && !repaint) return outside();
    still = quiet;
    const clip = lighting || (!showTown && !quiet && !pan && bounded);
    views = undefined;
    const clipped = dirtyRegions(clip && cache.band && renderer.getContext, lighting, repaint);
    const gl = clipped && renderer.getContext();
    // Keep the targets warm while the pointer crosses cells. A resting
    // highlight beyond all routes can then sleep through payouts too.
    if (gl && !live.some(nonempty)) {
      if (!showTown && !animated && ++settled >= 30) return outside();
      return;
    }
    settled = 0;
    if (gl) gl.enable(gl.SCISSOR_TEST);
    cache.display = !quiet && cache.band && uniforms.span.value >= 51 && !!renderer.displayBands;
    finishFrom(quiet);
    if (!quiet) {
      // All strips share the same eye. Only leave the partitioned draw
      // list when a roof actually obscures the person we are following.
      const roofs = showTown && focus && town.fadeRoofs(camera, focus);
      if (showTown && !roofs?.length && !views) views = partition();
      cache.resolveDepthBuffer = false;
      bands(index => {
        if (gl) {
          const box = live[index];
          const x = Math.max(0, box[0]), y = Math.max(0, box[1]);
          // Keep the two overlap columns on the outer band for edge samples.
          const width = Math.min(cache.band, box[2]) - x, height = Math.min(h, box[3]) - y;
          if (width <= 0 || height <= 0) return;
          gl.scissor(x, y, width, height);
        }
        const patch = bounded && cache.band && meadow[index];
        // Upload the visible indices before painting the first MSAA pixel.
        const breeze = animated && (!patch || nonempty(patch));
        if (breeze) motion.cull(bandView(vp), index);
        backdrop(paintedLight ? index : -1);
        layer.value = -1;
        if (breeze) renderer.render(overlay, camera, null, frustum);
        if (roofs?.length) town.drawFollowing(renderer, camera, focus, roofs);
        else if (showTown) {
          renderer.render(town.scene, camera, null, views && cuts[index], paintedLight ? false : undefined, views?.[index]);
        }
        if (markers) renderer.render(controls, camera);
        renderer.autoClear = true;
      });
    }
    renderer.setRenderTarget(null);
    if (gl) gl.disable(gl.SCISSOR_TEST);
    renderer.autoClear = true;
    if (cache.display) {
      cache.display = false;
      renderer.displayBands(cache);
    } else paint(soften);
  }
  return draw;
}
