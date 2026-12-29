import * as T from 'three';

// The long sun shadow follows the light. This smaller penumbra follows
// the soles, even when a foot passes beneath a hanging apron.
const vertexShader = `
  varying vec2 floorPoint;
  void main(){
    floorPoint=vec2(position.x,-position.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader = `
  uniform vec3 lhs,rhs;
  uniform float spread;
  varying vec2 floorPoint;
  float shoe(vec3 foot){
    vec2 d=(floorPoint-foot.xy)/vec2(spread*.631,spread*.986);
    float lift=clamp(foot.z*8.1,0.,1.);
    return (1.-.82*lift)*exp(-dot(d,d)*(2.66-1.24*lift));
  }
  void main(){
    vec2 delta=floorPoint/vec2(spread*1.47,spread*1.27);
    float contact=.42*exp(-dot(delta,delta)*1.35);
    contact+=.437*max(shoe(lhs),shoe(rhs));
    gl_FragColor=vec4(.082,.039,.062,contact);
  }`;
export function groundContact(root, who, limbs) {
  const [lhs, rhs] = limbs.map((part) => (part.sole = new T.Vector3()));
  // All seven residents share a parent, including after context restoration.
  const troupe = root.parent || root;
  const shadow = new T.Mesh(
    (troupe.footfallPlane ??= new T.PlaneGeometry(1.26, 1.26)),
    new T.ShaderMaterial({
      uniforms: { lhs: { value: lhs }, rhs: { value: rhs }, spread: { value: 0.187 + 0.044 * who.weight } },
      transparent: true,
      depthWrite: false,
      vertexShader,
      fragmentShader,
    }),
  );
  shadow.name = 'Footfall';
  shadow.userData.decor = true;
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.001;
  shadow.renderOrder = -3.7;
  root.add(shadow);
}
