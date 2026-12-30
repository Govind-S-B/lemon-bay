import * as T from '../../vendor/three.module.js';

// The long sun shadow follows the light. This smaller penumbra follows
// the soles, even when a foot passes beneath a hanging apron.
const vertexShader = `
  uniform mat4 models[8];
  uniform vec4 soles[16];
  out vec2 floorPoint;
  flat out vec4 footL;
  flat out vec3 footR;
  void main(){
    footL=soles[2*gl_InstanceID];
    footR=soles[2*gl_InstanceID+1].xyz;
    floorPoint=vec2(position.x,-position.y);
    #include <decal_vertex>
  }`;
const fragmentShader = `
  flat in vec4 footL;
  flat in vec3 footR;
  #define spread footL.w
  in vec2 floorPoint;
  float shoe(vec3 foot){
    vec2 d=(floorPoint-foot.xy)/vec2(spread*.631,spread*.986);
    float lift=clamp(foot.z*8.1,0.,1.);
    return (1.-.82*lift)*exp(-dot(d,d)*(2.66-1.24*lift));
  }
  void main(){
    vec2 delta=floorPoint/vec2(spread*1.47,spread*1.27);
    float contact=.42*exp(-dot(delta,delta)*1.35);
    contact+=.437*max(shoe(footL.xyz),shoe(footR));
    frag=vec4(.082,.039,.062,contact);
  }`;
export function groundContact(root, who, limbs, troupe = root.parent || root) {
  const [lhs, rhs] = limbs.map((part) => (part.sole = new T.Vector3()));
  // Residents and shop employees use one plane per graphics context.
  const shadow = new T.Mesh(
    (troupe.footfallPlane ??= new T.PlaneGeometry(1.26, 1.26)),
    (troupe.footfallInk ??= new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader,
      fragmentShader,
    })),
  );
  shadow.geometry.decal = true;
  shadow.soles = [lhs, rhs, 0.187 + 0.044 * who.weight];
  shadow.name = 'Footfall';
  shadow.userData.decor = true;
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.001;
  shadow.renderOrder = -3;
  root.add(shadow);
}
