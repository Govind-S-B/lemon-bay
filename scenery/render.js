import * as T from 'three';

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

// Symmetric samples of the camera-space depth darken small crevices
// without putting a black outline on the silhouette of a leaf or rock.
const contacts = `
  varying vec2 st;
  uniform sampler2D image,depth;
  uniform vec2 pixel;
  uniform float span,range;
  float sampleHeight(vec2 offset,float z,float radius){
    float delta=(z-texture2D(depth,st+offset).x)*range;
    return clamp(delta/radius,-1.,1.)*(1.-smoothstep(1.4*radius,4.*radius,abs(delta)));
  }
  void main(){
    vec4 surface=texture2D(image,st);
    float z=texture2D(depth,st).x;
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
const finish = `
  varying vec2 st;
  uniform sampler2D image,depth;
  uniform vec2 pixel;
  uniform float span;
  vec3 crossSamples(vec2 d){
    vec2 o=vec2(-d.y,d.x);
    return texture2D(image,st+d).rgb+texture2D(image,st-d).rgb
          +texture2D(image,st+o).rgb+texture2D(image,st-o).rgb;
  }
  void main(){
    vec4 sampleColor=texture2D(image,st);
    vec3 color=sampleColor.rgb;
    float close=1.-smoothstep(16.,51.,span);
    if(close>0.) {
      float soft=1.-sampleColor.a;
      float radius=clamp((.0047+.0076*soft)/(span*pixel.y),.554,2.46);
      vec2 d=pixel*radius;
      vec3 sum=color*.108;
      sum+=crossSamples(d*vec2(.86,.224))*.109;
      sum+=crossSamples(d*vec2(.651,1.196))*.076;
      sum+=crossSamples(d*vec2(2.12,-.917))*.038;
      color=mix(color,sum,close*(.572+.418*soft));
    }
    gl_FragColor=vec4(color,1.);
    gl_FragDepth=texture2D(depth,st).x;
  }`;

// Resolve the static illustration once per camera move. Reuse the finished
// color and its exact scene depth while water continues to move every frame.
export function sceneRenderer(renderer, scene, camera, { water, cull, bedDepth }, feedback, town) {
  const cache = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: renderer.capabilities.isWebGL2 ? 4 : 0,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  });
  // Reuse static depth for the stream's transparent contact with the banks.
  if (renderer.capabilities.isWebGL2) bedDepth.value = cache.depthTexture;
  const painted = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const uniforms = {
    image: { value: cache.texture },
    depth: { value: cache.depthTexture },
    pixel: { value: new T.Vector2() },
    span: { value: 1 },
    range: { value: camera.far - camera.near },
  };
  const resolve = quad(uniforms, contacts);
  const moving = new T.WebGLRenderTarget(1, 1, { samples: town && renderer.capabilities.isWebGL2 ? 4 : 0 });
  const soften = quad({ ...uniforms, image: { value: moving.texture } }, finish, true);
  const screen = quad(
    { image: { value: painted.texture }, depth: uniforms.depth },
    `
    varying vec2 st;
    uniform sampler2D image,depth;
    void main(){
      gl_FragColor=texture2D(image,st);
      gl_FragDepth=texture2D(depth,st).x;
    }`,
    true,
  );
  const overlay = new T.Scene(),
    controls = new T.Scene();
  overlay.add(water);
  controls.add(feedback);
  const last = new T.Matrix4(),
    vp = new T.Matrix4(),
    size = new T.Vector2();
  const frustum = new T.Frustum();
  let valid = false;
  function draw(focus) {
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const showTown = town?.prepare(renderer, frustum.setFromProjectionMatrix(vp));
    renderer.getDrawingBufferSize(size);
    if (cache.width !== size.x || cache.height !== size.y) {
      cache.setSize(size.x, size.y);
      painted.setSize(size.x, size.y);
      moving.setSize(size.x, size.y);
      valid = false;
    }
    if (!renderer.capabilities.isWebGL2) {
      cull(frustum.setFromProjectionMatrix(vp));
      renderer.render(scene, camera);
    } else {
      if (!valid || !vp.equals(last)) {
        last.copy(vp);
        cull(frustum.setFromProjectionMatrix(vp));
        renderer.setRenderTarget(cache);
        renderer.render(scene, camera);
        uniforms.span.value = camera.top - camera.bottom;
        uniforms.pixel.value.set(1 / size.x, 1 / size.y);
        renderer.setRenderTarget(painted);
        renderer.render(resolve, camera);
        renderer.setRenderTarget(null);
        valid = true;
      }
      renderer.setRenderTarget(moving);
      renderer.render(screen, camera);
    }
    renderer.autoClear = false;
    renderer.render(overlay, camera);
    if (showTown && focus) town.drawFollowing(renderer, camera, focus);
    else if (showTown) renderer.render(town.scene, camera);
    renderer.render(controls, camera);
    if (renderer.capabilities.isWebGL2) {
      renderer.setRenderTarget(null);
      renderer.render(soften, camera);
    }
    renderer.autoClear = true;
  }
  return draw;
}
