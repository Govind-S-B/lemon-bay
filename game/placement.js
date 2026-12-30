import * as T from 'three';
import { LIMIT, catalog } from './economy.js';
import { COMBO_RANGE } from './combos.js';

// Both previews share the same grid origin as the collision test. Use pixel
// derivatives so lines remain a single soft stroke at any camera scale.
const vertexShader = `
  varying vec2 pt;
  void main(){
    pt=vec2(position.x,-position.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const grid = `
  varying vec2 pt;
  uniform vec2 plotCenter;
  uniform float radius, reach;
  uniform bool inspecting;
  void main(){
    vec2 d=abs(fract(pt-.5)-.5)/max(vec2(.0001),fwidth(pt));
    float stroke=1.-smoothstep(.15,1.03,min(d.x,d.y));
    float edge=smoothstep(21.89,21.94,max(abs(pt.x),abs(pt.y)));
    gl_FragColor=vec4(mix(vec3(.23,.31,.04),vec3(1.,.99,.78),max(stroke,edge)),.085+.354*stroke+.43*edge);
    if(inspecting) gl_FragColor=vec4(0.);
    if(reach>0.){
      float gap=length(max(abs(pt-plotCenter)-radius,vec2(0.)))-reach;
      float aa=max(.012,fwidth(gap)*.62);
      float rim=1.-smoothstep(.048-aa,.048+aa,abs(gap));
      float wash=1.-smoothstep(-aa,aa,gap);
      if(inspecting) gl_FragColor=vec4(1.,.8,.16,wash*(.14+.08*stroke));
      else gl_FragColor=mix(gl_FragColor,vec4(1.,.75,.14,.23),wash*.68*(1.-stroke));
      gl_FragColor=mix(gl_FragColor,vec4(1.,.91,.39,.96),rim);
    }
  }`;
const guide = `
  varying vec2 pt;
  uniform float radius;
  uniform bool blocked;
  void main(){
    vec2 p=abs(pt);
    float side=max(p.x,p.y);
    float d=side-radius;
    float aa=max(.012,fwidth(d)*.57);
    float fade=1.-smoothstep(.056-aa,.056+aa,d);
    float edge=1.-smoothstep(.016-aa,.043+aa,abs(d));
    float arrow=step(.118,d)*(1.-smoothstep(.51-aa,.51+aa,d+min(p.x,p.y)*1.36));
    vec3 col=blocked?vec3(.99,.13,.089):vec3(.184,.978,.237);
    vec3 hi=blocked?vec3(1.,.81,.64):vec3(.94,1.,.78);
    float alpha=max(arrow,fade*(.82+.18*edge));
    gl_FragColor=vec4(mix(col,hi,max(edge,arrow)),alpha);
  }`;

export function placementLayer(group) {
  function plane(size, fragmentShader, uniforms = {}) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(size, size),
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  }
  const radius = { value: 2 },
    plotCenter = { value: new T.Vector2() },
    reach = { value: 0 },
    inspecting = { value: false },
    blocked = { value: false };
  const field = plane(LIMIT * 2, grid, { plotCenter, radius, reach, inspecting });
  field.position.y = 0.026;
  const tile = plane(6.25, guide, { radius, blocked });
  tile.renderOrder = 1;
  return (preview, error) => {
    inspecting.value = !!preview?.inspect;
    field.visible = !!preview;
    tile.visible = !!preview && !inspecting.value;
    reach.value = !error && preview?.kind !== 'vault' && (preview?.showRange || inspecting.value) ? COMBO_RANGE : 0;
    if (!preview) return;
    radius.value = catalog[preview.kind].size / 2;
    plotCenter.value.set(...preview.plot);
    blocked.value = !!error;
    tile.position.set(preview.plot[0], 0.046, preview.plot[1]);
  };
}
