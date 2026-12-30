import * as T from 'three';

// Each model is already a single mesh in its own bind pose. Keep only its
// address on the geometry. The same position/normal feed both the study
// and the animated draw, even when a portrait clones the skeleton.
const views = 16;
const directions = new Float32Array(9 * views);
for (let i = 0; i < views; i++) {
  const a = i * 2.399963,
    u = ((i + 0.5) / views) * 1.24 - 0.246;
  const x = Math.sin(a),
    z = Math.cos(a),
    d = Math.sqrt(1 - u * u);
  // Store each basis in WebGL column order once for all bakes.
  directions.set([z, 0, -x, -x * u, d, -z * u, x * d, u, z * d], 9 * i);
}

// Both bakes share this temporary 16-direction depth sheet.
const bind = `
  uniform float skySlot;
  vec3 restPoint(vec3 p){
    if(skySlot>8.5)return (p-vec3(0.,.603,0.))/1.864;
    if(skySlot==7.)return (p-vec3(0.,2.6,0.))/9.2;
    return (p-vec3(0.,1.464,0.))/6.574;
  }
`;
const address = `
  uniform mat3 skyView[16];
  vec2 skyUV(vec2 p,float slot,int view){
    vec2 tile=vec2(view&1,view>>1)+.5;
    vec2 stepSize=slot>8.5?vec2(96.,144.):vec2(176.,192.);
    return (tile*stepSize+208.*p)/vec2(352.,1536.);
  }
`;

const surface = `
  varying vec4 mould;
  varying vec3 facing;
`;
const depth = `
  uniform highp sampler2D cuts;
  float ambient(){
    if(mould.w<.5)return 0.;
    vec3 n=normalize(facing);
    vec3 p=mould.xyz+n*.0038;
    float weight=0.,occluded=0.;
    for(int i=0;i<16;i++){
      mat3 view=skyView[i];
      float amount=.99*dot(n,view[2])+.09;
      if(amount<=0.)continue;
      vec3 q=p*view;
      vec2 coord=skyUV(q.xy,mould.w,i);
      float h=dot(textureLod(cuts,coord,0.).rg,vec2(1.,1./255.));
      float gap=h-(q.z+.5);
      float shadow=smoothstep(.0015,.009,gap)*(1.-.58*smoothstep(.067,.31,gap));
      occluded+=shadow*amount;
      weight+=amount;
    }
    return clamp(occluded/max(1.,weight),0.,1.);
  }
`;
const vertex =
  surface +
  bind +
  `
  void bindSky(vec3 p,vec3 n){
    mould=vec4(restPoint(p),skySlot);
    facing=n;
  }
`;
// All seven rigs have fewer than 128x128 vertices. One texel per vertex,
// indexed by the unmodified vertex number even when switching LOD.
const point = `
  ivec2 sampleAt(){
    return ivec2(gl_VertexID&127,(gl_VertexID>>7)+128*(int(skySlot)-9));
  }
`;
const actorVertex =
  point +
  `
  uniform highp sampler2D actorCuts;
  float actorAmbient(){
    if(skySlot>15.5)return .141;
    return dot(texelFetch(actorCuts,sampleAt(),0).rg,vec2(1.,1./255.));
  }
`;
// Eight building designs share a 3 by 3 atlas. The last cell holds
// a smaller copy of the layout for the shallower shop portraits.
const view = `
  vec3 studyView(vec3 p,float slot,bool card){
    vec2 cell=vec2(mod(slot-1.,3.),floor((slot-1.)/3.));
    vec2 tilt=card?vec2(.62499362,.78062986):vec2(.75011107,.66131187);
    float axis=.70710678*(p.x+p.z);
    vec2 q=vec2(.70710678*(p.x-p.z),dot(tilt,vec2(-axis,p.y)));
    vec2 uv=(q/vec2(.8,.9)+vec2(.48,.475)+cell)/3.;
    if(card)uv=(uv+vec2(2.))/3.;
    return vec3(uv,dot(tilt,vec2(p.y,axis)));
  }
`;
export const skyVertex = vertex + actorVertex;
export const shelter =
  surface +
  view +
  `
  uniform sampler2D workshops;
  float ambient(){
    if(mould.w<.5)return 0.;
    return textureLod(workshops,studyView(mould.xyz,mould.w,viewMatrix[1].z<.7).xy,0.).r;
  }
`;
const encode = `
  varying float high;
  void main(){
    float f=fract(high*255.);
    gl_FragColor=vec4(high-f/255.,f,0.,1.);
  }
`;

export function skylight() {
  const uniforms = { skyView: { value: directions }, actorCuts: { value: null }, workshops: { value: null } };
  const slots = new Map();
  let shopSlot = 0,
    actorSlot = 8;
  let workshops,
    actors,
    dirty = true,
    castDirty = false;
  function remember(root, character = false, key = root) {
    const slot = slots.get(key)?.slot ?? (character ? ++actorSlot : ++shopSlot);
    const parts = [];
    slots.set(key, { slot, parts, character });
    dirty = true;
    if (character) castDirty = true;
    root.traverse((o) => {
      if (!o.isMesh || o.userData.decor || !o.layers.isEnabled(1)) return;
      // Do not bake moving cargo into the wearer's chest.
      if (character) {
        for (let a = o; a; a = a.parent) if (a.name === 'Delivery') return;
      } else if (o.parent !== root) return;
      o.geometry.userData.skySlot = slot;
      parts.push(o.geometry);
    });
  }

  function bake(renderer) {
    if (!dirty) return;
    const atlas = new T.WebGLRenderTarget(352, 1536, { format: T.RGFormat });
    const measure = { skyView: uniforms.skyView, cuts: { value: atlas.texture } };
    const study = new T.ShaderMaterial({
      uniforms: { skyView: uniforms.skyView },
      side: T.DoubleSide,
      vertexShader:
        bind +
        address +
        `
        varying float high;
        void main(){
          vec3 q=restPoint(position)*skyView[gl_InstanceID];
          high=q.z+.5;
          gl_Position=vec4(skyUV(q.xy,skySlot,gl_InstanceID)*2.-1.,-2.*q.z,1.);
        }`,
      fragmentShader: encode,
    });
    const project = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: measure,
      vertexShader:
        vertex +
        view +
        `
        void main(){
          bindSky(position,normal);
          vec3 p=studyView(mould.xyz,skySlot,gl_InstanceID>0);
          gl_Position=vec4(p.xy*2.-1.,-2.*p.z,1.);
        }`,
      fragmentShader:
        surface +
        address +
        depth +
        `
        void main(){gl_FragColor=vec4(ambient());}`,
    });
    const points = new T.ShaderMaterial({
      uniforms: measure,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        vertex +
        address +
        depth +
        point +
        `
        varying float high;
        void main(){
          bindSky(position,normal);
          high=ambient();
          gl_PointSize=1.;
          gl_Position=vec4((vec2(sampleAt())+.5)/vec2(64.,448.)-1.,0.,1.);
        }`,
      fragmentShader: encode,
    });
    points.points = true;
    const prior = renderer.getRenderTarget(),
      auto = renderer.autoClear,
      sky = renderer.getClearColor(new T.Color()),
      opacity = renderer.getClearAlpha(),
      camera = new T.Camera(),
      scene = new T.Scene();
    renderer.setClearColor(0, 0);
    workshops?.dispose();
    workshops = new T.WebGLRenderTarget(1344, 1512, { format: T.RedFormat });
    if (castDirty) actors ??= new T.WebGLRenderTarget(128, 896, { format: T.RGFormat, depthBuffer: false });
    let clear = true;
    try {
      // The two passes can share one 352 x 1536 scratch image across
      // all models. No readback, rebatching or permanent depth buffer.
      for (const { parts, character } of slots.values()) {
        if (character && !castDirty) continue;
        for (const g of parts) {
          const mesh = new T.Mesh(g, study),
            list = [mesh],
            range = g.drawRange;
          mesh.userData.instances = {};
          mesh.count = views;
          renderer.autoClear = true;
          renderer.setRenderTarget(atlas);
          if (g.userData.skyRange) g.drawRange = g.userData.skyRange;
          try {
            renderer.render(scene, camera, list);
          } finally {
            g.drawRange = range;
          }
          mesh.count = 2;
          mesh.material = character ? points : project;
          // Every resident vertex overwrites its texel. Workshop strips
          // need a depth clear before the first opaque projection only.
          renderer.autoClear = !character && clear;
          if (!character) clear = false;
          renderer.setRenderTarget(character ? actors : workshops);
          renderer.render(scene, camera, list);
        }
      }
      uniforms.workshops.value = workshops.texture;
      if (actors) uniforms.actorCuts.value = actors.texture;
      dirty = castDirty = false;
    } finally {
      renderer.setRenderTarget(prior);
      renderer.releaseDepth(workshops);
      atlas.dispose();
      renderer.setClearColor(sky, opacity);
      renderer.autoClear = auto;
      study.dispose();
      project.dispose();
      points.dispose();
    }
  }
  return { uniforms, remember, bake };
}
