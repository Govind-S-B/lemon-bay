import * as T from '../../vendor/three.module.js';
import { LIMIT, catalog } from '../simulation/economy.js';
import { COMBO_RANGE } from '../simulation/combos.js';

// Both previews share the same grid origin as the collision test. Use pixel
// derivatives so lines remain a single soft stroke at any camera scale.
const vertexShader = `
  out vec2 pt;
  void main(){
    pt=vec2(position.x,-position.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader = `
  in vec2 pt;
  uniform vec2 plotCenter;
  uniform float radius, reach;
  uniform bool inspecting,blocked;
  uniform bool guideMode;
  uniform vec4 markerColor;
  void main(){
    if(markerColor.w>0.){frag=markerColor;return;}
    if(guideMode){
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
      frag=vec4(mix(col,hi,max(edge,arrow)),alpha);
      return;
    }
    vec2 d=abs(fract(pt-.5)-.5)/max(vec2(.0001),fwidth(pt));
    float stroke=1.-smoothstep(.15,1.03,min(d.x,d.y));
    float edge=smoothstep(21.89,21.94,max(abs(pt.x),abs(pt.y)));
    frag=vec4(mix(vec3(.23,.31,.04),vec3(1.,.99,.78),max(stroke,edge)),.085+.354*stroke+.43*edge);
    if(inspecting) frag=vec4(0.);
    if(reach>0.){
      float gap=length(max(abs(pt-plotCenter)-radius,vec2(0.)))-reach;
      float aa=max(.012,fwidth(gap)*.62);
      float rim=1.-smoothstep(.048-aa,.048+aa,abs(gap));
      float wash=1.-smoothstep(-aa,aa,gap);
      if(inspecting) frag=vec4(1.,.8,.16,wash*(.14+.08*stroke));
      else frag=mix(frag,vec4(1.,.75,.14,.23),wash*.68*(1.-stroke));
      frag=mix(frag,vec4(1.,.91,.39,.96),rim);
    }
  }`;

export function placementLayer(group) {
  const square = size => new T.PlaneGeometry(size, size);
  const cell = square(0.94);
  function plane(geometry, guideMode, markerColor = new T.Vector4(0, 0, 0, 0)) {
    const mesh = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          plotCenter, radius, reach, inspecting, blocked,
          guideMode: { value: guideMode }, markerColor: { value: markerColor },
        },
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
  const field = plane(square(LIMIT * 2), false);
  field.position.y = 0.026;
  const tile = plane(square(6.25), true);
  tile.renderOrder = 1;
  show.marker = (color, opacity, y) => {
    const c = new T.Color(color).convertLinearToSRGB();
    const mesh = plane(cell, false, new T.Vector4(c.r, c.g, c.b, opacity));
    mesh.userData.markerRadius = 0.94 * Math.SQRT1_2;
    mesh.position.y = y;
    return mesh;
  };
  return show;

  function show(preview, error) {
    inspecting.value = !!preview?.inspect;
    field.visible = !!preview;
    tile.visible = !!preview && !inspecting.value;
    reach.value = preview && !error && preview.kind !== 'vault' ? COMBO_RANGE : 0;
    if (!preview) return;
    radius.value = catalog[preview.kind].size / 2;
    plotCenter.value.set(...preview.plot);
    blocked.value = !!error;
    tile.position.set(preview.plot[0], 0.046, preview.plot[1]);
  }
}
