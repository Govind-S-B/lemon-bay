import * as T from 'three';

// A little light study of each miniature before it enters the world.
// The same 16 views can then shade a moving limb, the shop portraits,
// a building being dragged and its final position on the board.
// All twelve models fit on one sheet. No readback or frame-time baking.
const views = 16;
const directions = Array.from({ length: views }, (_, i) => {
  const a = i * 2.399963,
    u = ((i + 0.5) / views) * 1.24 - 0.246;
  const x = Math.sin(a),
    z = Math.cos(a),
    d = Math.sqrt(1 - u * u);
  return new T.Matrix3().set(z, -x * u, x * d, 0, d, u, -x, -z * u, z * d);
});

const address = `
  vec2 skyUV(vec2 plane,float model,float view){
    vec2 slot=vec2(mod(model,4.),floor(model*.25));
    vec2 side=vec2(mod(view,4.),floor(view*.25));
    return ((slot+.5+plane)/vec2(4.,3.)+side)*.25;
  }
`;
export const shelter =
  address +
  `
  varying vec4 mould;
  varying vec3 facing;
  uniform sampler2D cuts;
  uniform mat3 skyView[16];
  float ambient(){
    if(mould.w<.5)return 0.;
    vec3 n=normalize(facing);
    vec3 p=mould.xyz+n*.0038;
    float weight=0.,occluded=0.;
    for(int i=0;i<16;i++){
      mat3 view=skyView[i];
      vec3 q=p*view;
      float amount=max(0.,.99*dot(n,view[2])+.09);
      vec2 coord=skyUV(q.xy,mould.w-1.,float(i));
      float h=dot(texture2D(cuts,coord).rg,vec2(1.,1./255.));
      float gap=h-(q.z+.5);
      float shadow=smoothstep(.0015,.009,gap)*(1.-.58*smoothstep(.067,.31,gap));
      occluded+=shadow*amount;
      weight+=amount;
    }
    return clamp(occluded/max(1.,weight),0.,1.);
  }
`;

export function skylight() {
  const uniforms = { cuts: { value: null }, skyView: { value: directions } };
  let dirty = true,
    atlas;
  // A different model on the same plot replaces its part of the study.
  // Keep the actors' original bind poses and their addresses on the sheet.
  const slots = new Map();
  function remember(root, character = false, key = root) {
    const slot = slots.get(key)?.slot ?? slots.size + 1;
    const parts = [];
    slots.set(key, { slot, parts });
    dirty = true;
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    const n = new T.Vector3(),
      p = new T.Vector3();
    const extent = character ? 1.864 : 6.574;
    const centre = character ? 0.603 : 1.464;
    root.traverse((o) => {
      if (!o.isMesh || o.userData.decor || !o.layers.isEnabled(1)) return;
      // Moving cargo receives live ground shadows. It must never leave
      // a dark imprint on the wearer's chest after the handoff.
      if (character) {
        for (let a = o; a; a = a.parent) if (a.name === 'Delivery') return;
      } else if (o.parent !== root) return;
      const g = o.geometry;
      const { position, normal } = g.attributes;
      const transform = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      const toNormal = new T.Matrix3().getNormalMatrix(transform);
      const bind = new T.BufferAttribute(new Float32Array(4 * position.count), 4);
      const local = new T.BufferAttribute(new Int8Array(3 * position.count), 3, true);
      for (let k = 0; k < position.count; k++) {
        p.fromBufferAttribute(position, k).applyMatrix4(transform);
        n.fromBufferAttribute(normal, k).applyNormalMatrix(toNormal);
        bind.setXYZW(k, p.x / extent, (p.y - centre) / extent, p.z / extent, slot);
        local.setXYZ(k, n.x, n.y, n.z);
      }
      g.setAttribute('rest', bind);
      g.setAttribute('localN', local);
      parts.push(g);
    });
  }

  function bake(renderer) {
    if (!dirty) return;
    const tray = [...slots.values()].flatMap(({ parts }) => parts);
    const side = Math.min(208, Math.floor(renderer.capabilities.maxTextureSize / 16));
    atlas ??= new T.WebGLRenderTarget(side * 16, side * 12);
    const mat = new T.ShaderMaterial({
      uniforms: { view: { value: new T.Matrix3() }, index: { value: 0 } },
      side: T.DoubleSide,
      vertexShader:
        address +
        `
        uniform mat3 view;
        uniform float index;
        attribute vec4 rest;
        varying float high;
        void main(){
          vec3 q=rest.xyz*view;
          high=q.z+.5;
          gl_Position=vec4(skyUV(q.xy,rest.w-1.,index)*2.-1.,-2.*q.z,1.);
        }`,
      fragmentShader: `
        varying float high;
        void main(){float f=fract(high*255.);gl_FragColor=vec4(high-f/255.,f,0.,1.);}`,
    });
    const geometry = new T.BufferGeometry();
    const count = tray.reduce((t, g) => t + g.attributes.position.count, 0);
    const packed = new Float32Array(count * 4);
    const indices = new Uint32Array(tray.reduce((t, g) => t + g.index.count, 0));
    let vertex = 0,
      index = 0;
    for (const g of tray) {
      packed.set(g.attributes.rest.array, 4 * vertex);
      for (const i of g.index.array) indices[index++] = vertex + i;
      vertex += g.attributes.position.count;
    }
    geometry.setAttribute('rest', new T.BufferAttribute(packed, 4));
    geometry.setIndex(new T.BufferAttribute(indices, 1));
    const pass = new T.Mesh(geometry, mat);
    pass.frustumCulled = false;
    const scene = new T.Scene(),
      camera = new T.Camera();
    scene.add(pass);
    const prior = renderer.getRenderTarget(),
      auto = renderer.autoClear;
    const sky = renderer.getClearColor(new T.Color()),
      opacity = renderer.getClearAlpha();
    renderer.setRenderTarget(atlas);
    renderer.autoClear = false;
    renderer.setClearColor(0, 0);
    renderer.clear();
    for (const [i, frame] of directions.entries()) {
      mat.uniforms.view.value = frame;
      mat.uniforms.index.value = i;
      mat.uniformsNeedUpdate = true;
      renderer.render(scene, camera);
    }
    uniforms.cuts.value = atlas.texture;
    dirty = false;
    renderer.setRenderTarget(prior);
    renderer.setClearColor(sky, opacity);
    renderer.autoClear = auto;
    geometry.dispose();
    mat.dispose();
  }
  return { uniforms, remember, bake };
}
