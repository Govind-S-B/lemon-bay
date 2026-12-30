import * as T from 'three';
import { visibleMeshes } from '../scenery/core.js';
import { groundDecal } from './objects/kit.js';
import { finishes } from './objects/timberline.js';
import { wash } from './objects/fresco.js';
import { skylight, shelter, skyVertex } from './skylight.js';

// Both projections store one byte of height. The largest byte is the nearest
// caster, so MAX blending gives the same result as a depth test without a
// depth attachment. Orthographic clipping still rejects out-of-range heights.
const projection = `
  #include <skinning_pars_vertex>
  uniform vec2 direction;
  uniform vec3 field;
  varying float height;
  void main(){
    vec3 transformed=position;
    #include <skinbase_vertex>
    #include <skinning_vertex>
    vec3 p=(modelMatrix*vec4(transformed,1.)).xyz;
    height=(p.y+.3)/9.;
    vec2 shadow=(p.xz-field.xy-direction*p.y)*field.z;
    gl_Position=vec4(shadow.x,-shadow.y,1.-2.*height,1.);
  }`;
function caster(field) {
  return new T.ShaderMaterial({
    uniforms: { field, direction: { value: new T.Vector2() } },
    vertexShader: projection,
    fragmentShader: 'varying float height;void main(){gl_FragColor=vec4(height,0.,0.,1.);}',
    side: T.DoubleSide,
    depthWrite: false,
    depthTest: false,
    blending: T.CustomBlending,
    blendEquation: T.MaxEquation,
  });
}

const receive = `
  uniform vec2 sun;
  uniform vec3 field;
  uniform sampler2D skyMap,shadeMap,grain;
  uniform float time;
  varying vec3 P;
  vec2 mapPoint(vec2 p){return .5+(p-field.xy)*field.z*vec2(.5,-.5);}
  float heightAt(sampler2D tex,vec2 p){
    return textureLod(tex,mapPoint(p),0.).r*9.-.3;
  }
  float penumbra(vec3 point, vec3 n) {
    vec3 p=point+.036*n;
    vec2 at=p.xz-p.y*sun;
    // Estimate both sides of an edge. Looking up the centre alone
    // switches kernels at the outline and leaves a hard double border.
    vec2 o=vec2(.138,.081);
    vec2 t=vec2(-o.y,o.x);
    float nearest=max(max(heightAt(shadeMap,at+o),heightAt(shadeMap,at-o)),
                      max(heightAt(shadeMap,at+t),heightAt(shadeMap,at-t)));
    float gap=max(0.,.431*heightAt(shadeMap,at)+.569*nearest-p.y);
    float size=.071+.164*smoothstep(.03,1.81,gap);
    float shade=0.;
    vec2 ray=vec2(.74,.67);
    vec2 slope=-n.xz/max(.5,n.y+dot(n.xz,sun));
    for(int i=0;i<12;i++) {
      vec2 d=ray*size*sqrt((float(i)+.23)/12.);
      float h=heightAt(shadeMap,at+d);
      shade+=smoothstep(.046,.154+size*.85,h-p.y-dot(d,slope));
      ray=mat2(-.7374,.6755,-.6755,-.7374)*ray;
    }
    return shade/12.;
  }
  float occlusion(vec3 point,vec3 n) {
    vec3 p=point+n*.046;
    float sum=0.;
    vec2 d=vec2(.961,.275);
    for(int i=0;i<8;i++){
      float r=.075+.058*float(i);
      float h=heightAt(skyMap,p.xz+d*r);
      sum+=smoothstep(.025,.063+r*1.5,h-p.y);
      d=mat2(-.7374,.6755,-.6755,-.7374)*d;
    }
    return sum*.125;
  }
`;
const modelVertex =
  skyVertex +
  `
  #include <skinning_pars_vertex>
  attribute float pigment;
  attribute vec3 fiber;
  varying vec3 N,P,F;
  varying vec4 C;
  void main() {
    vec3 objectNormal=normal,transformed=position;
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    mat3 m=mat3(modelMatrix);
    N=normalize(m*(objectNormal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
    bindSky(position,normal);
    #ifdef USE_SKINNING
      F=vec3(ink,actorAmbient());
    #else
      F=fiber/4096.;
    #endif
    C=swatch(int(pigment));
    C.rgb/=200.;
    vec4 p=modelMatrix*vec4(transformed,1.);
    P=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;

const enamel =
  receive +
  shelter +
  `
  varying vec3 N,F;
  varying vec4 C;
  uniform float exposure;
  uniform bool portrait;
  // Local glance in face units, lid closure, and the lift of a happy blink.
  uniform vec4 expression;
  #ifdef VEIL
    uniform float opacity;
  #endif
  const vec3 eye=vec3(.4676,.7501,.4676);

  ${wash}
  ${finishes}
  // A pair of vertical ink marks, drawn directly on the curved cheek
  // surface. Keep them legible when an entire face is only a few pixels.
  float eyeInk(vec2 point, vec4 pose) {
    vec2 q=point-vec2(pose.x,pose.y-14.);
    q.x=abs(q.x)-50.;
    vec2 pixel=fwidth(point);
    float shut=pose.z;
    float width=mix(11.85+.024*clamp(q.y,-30.,30.),17.4,shut);
    float height=mix(33.,3.8,shut);
    q.y-=pose.w*(6.-.031*min(q.x*q.x,620.));
    // Signed distance to a round-ended stroke. Grow a subpixel stroke
    // a little at a distance and soften it over just one screen pixel.
    vec2 radius=vec2(width,height)+clamp(pixel*.25-1.8,vec2(0.),vec2(7.));
    float corner=min(radius.x,radius.y)*.921;
    vec2 d=abs(q)-radius+corner;
    float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-corner;
    float feather=clamp(.51*max(pixel.x,pixel.y),.85,31.);
    return 1.-smoothstep(-feather,feather,sd);
  }
  void main(){
    vec3 n=normalize(N);
    float type=C.a;
    bool leaf=type>6.5&&type<7.5;
    bool skin=type>7.5&&type<8.5;
    bool hair=type>8.5&&type<9.5;
    bool cloth=type>9.5&&type<10.5;
    bool leather=type>10.5&&type<11.5;
    bool head=type>11.5&&type<12.5;
    bool glove=type>12.5&&type<13.5;
    bool canvas=type>13.5&&type<14.5;
    bool stone=type>14.5&&type<15.5;
    bool actor=mould.w>8.5;
    if(leaf)n=normalize(vec3(n.x*.62,.49+.51*abs(n.y),n.z*.62));
    vec3 l=normalize(vec3(sun.x,1.,sun.y));
    float wrap=clamp(.269+.803*dot(n,l),0.,1.);
    float fill=clamp(dot(n,vec3(.919,.391,-.113))*.717+.294,0.,1.);
    float sky=n.y*.5+.5;
    // The character finish replaces the common lighting below, except on
    // metal. Skip both live shadow kernels for the other character materials.
    bool castLight=!actor||(type>1.5&&type<3.5);
    float shade=castLight?penumbra(P,n):0.;
    float enclosure=actor?F.z:ambient();
    float ao=castLight?occlusion(P,n):0.;
    vec4 fleck=texture2D(grain,(F.yz+vec2(.32,.62)*F.x)*.22)-.5;
    vec3 base=C.rgb;
    float metal=step(1.5,type)*(1.-step(3.5,type));
    float gold=step(2.5,type)*(1.-step(3.5,type));
    float glass=step(3.5,type)*(1.-step(4.5,type));
    float dapple=dot(fleck,vec4(.013,.024,.039,.037));
    if(type>.5 && type<1.5){
      // Long irregular strokes. The slow warp curls the grain round a
      // dark heartwood line every few courses without drawing stripes.
      vec2 uv=vec2(F.x,F.y+.878*F.z);
      vec4 wood=texture2D(grain,uv*vec2(.064,.316))-.5;
      vec2 st=uv;
      st.y+=wood.a*.207+wood.b*.033+.022*sin(3.*st.x+st.y*7.);
      vec4 band=texture2D(grain,st*vec2(.059,.749))-.5;
      float veins=st.y*45.+band.a*1.9+band.b*.579;
      float wet=.5+.5*cos(veins);
      float knots=smoothstep(.18,.393,wood.b*.48+wood.a*.613+.05*band.a);
      dapple+=dot(wood,vec4(.023,.061,.183,.214))+dot(band,vec4(.027,.04,.106,.127));
      dapple+=.11*(wet-.51)-.193*pow(wet,6.)-.192*knots;
    }else if(canvas){
      vec2 u=vec2(F.x,F.z+F.y);
      vec4 mottling=texture2D(grain,u*vec2(.076,.33))-.5;
      dapple+=.098*mottling.a+.062*mottling.b+.027*mottling.g+.014*sin(46.*F.x);
      base+=.035*vec3(.692,.215,-.631)*mottling.a;
    }else if(stone){
      vec2 cut=F.xz+F.y*vec2(.49,.81);
      vec4 chip=texture2D(grain,cut*.161)-.5;
      vec4 film=texture2D(grain,cut*.339)-.5;
      dapple+=.182*chip.a+.096*chip.b+.069*chip.g+.056*film.b+.027*film.r;
      base+=vec3(.035,.019,-.024)*chip.a;
    }else if(skin||head)dapple=0.;
    base*=1.+dapple*(1.-.66*metal-.84*glass);

    float lit=1.-shade;
    float rim=1.-clamp(dot(eye,n),0.,1.);
    vec3 indirect=vec3(.338,.333,.433)+vec3(.199,.222,.232)*sky+vec3(.394,.348,.241)*fill;
    vec3 direct=vec3(.444,.432,.386)*wrap*(.114+.886*lit)*exposure;
    vec3 bounce=vec3(.122,.081,.044)*max(0.,-n.y);
    float cover=clamp(enclosure*(actor?.51:.54)+ao*(actor?.093:.179),0.,.774);
    vec3 color=base*(indirect+direct+bounce)*(1.-cover);
    color+=vec3(.021,.011,.005)*(1.-sky);
    color*=.821+.179*smoothstep(0.,actor?.146:.438,P.y);
    color+=vec3(.018,.016,.013)*max(0.,n.y);
    color+=vec3(.042,.056,.097)*pow(rim,3.)*(.26+.74*sky)*(1.-cover);
    float h=max(0.,dot(n,normalize(eye+l)));
    float hot=max(0.,dot(n,normalize(vec3(.86,.78,.6))));
    color+=(.024+.197*metal+.219*glass)*pow(h,17.)*(.17+.83*lit);
    color+=(.016+.213*metal+.284*glass)*pow(hot,55.)*(1.-cover);
    color+=metal*vec3(.114,.101,.104)*smoothstep(.446,.8,n.y)*(1.-cover);
    if(gold>.5){
      vec3 k=vec3(.812,.719,.568);
      vec3 limit=vec3(.205,.32,.43);
      color*=vec3(1.,.946,.88);
      color+=vec3(.078,.034,.0)*(1.-n.y*.42);
      color=min(color,k)+limit*(1.-exp(-max(vec3(0.),color-k)/limit));
    }
    if(glass>.5)color+=vec3(.17,.13,.15)*rim+vec3(.11,.092,.08)*max(n.y,0.);
    if(type>4.5 && type<6.5){
      float flash=type>5.5?pow(.5+.5*cos(time*5.+sin(time*11.)),6.):.56+.18*sin(time*7.)+.1*sin(time*15.);
      color=mix(base*.67,base,flash*.59+.41)+vec3(.14,.14,.07)*flash;
    }
    if(!actor && type<1.5)color+=base*vec3(.142,.132,.117)*max(n.x,0.);
    if(leaf)color+=vec3(.064,.096,.008)*sky;
    if(actor){
      // Broad warm key from the right, cool skylight and a back kick
      // separate the crown and silhouette even at camp scale.
      vec3 view=portrait?normalize(cameraPosition-P):eye;
      vec3 key=normalize(vec3(.84,.878,.032));
      float facingLight=dot(key,n);
      float sunlit=smoothstep(-.44,.97,facingLight);
      float skyLight=smoothstep(-.81,.87,n.y);
      // Bind-pose creases under the collar should remain dark. The arm
      // spends most of its time far from the body that occluded it.
      vec3 anchor=mould.xyz*1.864+vec3(0.,.603,0.);
      float arm=glove?1.:skin?(1.-smoothstep(.51,.736,anchor.y)):0.;
      float face=skin?smoothstep(.741,.901,anchor.y)*smoothstep(-.01,.085,anchor.z):0.;
      float shoulder=cloth?smoothstep(.64,.739,anchor.y)*(1.-smoothstep(.76,.824,anchor.y))*smoothstep(.049,.097,abs(anchor.x)):0.;
      float cavity=max(.411,1.-(.791-.65*arm-.297*face-.423*shoulder)*enclosure);
      vec3 dark=vec3(.404,.345,.486);
      vec3 bounceLight=vec3(.182,.207,.245)*skyLight+max(0.,dot(n,vec3(.04,.04,1.)))*vec3(.181,.168,.14);
      vec3 flame=vec3(.508,.494,.396)*sunlit;
      float edge=pow(1.-max(.0,dot(n,view)),3.5);
      float glint=max(.0,dot(normalize(view+key),n));
      float kick=max(0.,dot(n,normalize(vec3(-.72,.85,-.25))));
      vec3 fabric=base*(dark+bounceLight+flame)*cavity;
      fabric+=vec3(.067,.083,.134)*edge*skyLight*cavity;
      fabric+=vec3(.176,.154,.12)*pow(kick,4.)*cavity;
      if(skin){
        fabric+=base*vec3(.139,.064,.047)*(1.-sunlit)*(.634+.366*cavity);
        fabric+=vec3(.087,.068,.042)*pow(glint,10.)*cavity;
        fabric+=base*vec3(.047,.041,.039);
      }else if(hair){
        fabric+=(base*vec3(.195,.121,.119)+vec3(.064,.061,.084))*pow(glint,13.)*cavity;
        fabric+=base*vec3(.087,.057,.034)*skyLight;
        fabric*=1.-.237*edge;
      }else if(head){
        // Let the hat and fringe darken the temples without dividing
        // the face into patches of light. Keep the centre soft and matte.
        float fringe=smoothstep(-42.,65.,F.y);
        float side=smoothstep(62.,129.,abs(F.x));
        float light=.786+.131*sunlit+.076*skyLight+.102*max(0.,dot(n,view));
        vec3 warmth=vec3(.163,.281,.319)*(fringe+.53*side);
        float jaw=smoothstep(60.,111.,-F.y);
        fabric=base*(light-warmth-.244*edge-vec3(.032,.114,.16)*jaw)*(1.-.484*enclosure);
        fabric+=vec3(.056,.052,.029)*(1.-fringe)*(1.-edge);
        float marks=eyeInk(F.xy,portrait?vec4(0.):expression)*smoothstep(.06,.42,facing.z);
        vec3 ink=mix(vec3(.254,.116,.074),vec3(.078,.036,.045),smoothstep(-54.,-5.,F.y));
        fabric=mix(fabric,ink,marks);
      }else if(glove){
        // A bent hand moves out of the shadow of the hip. Let the
        // knuckles and thumb catch a soft, warm edge as the palm opens.
        fabric+=base*vec3(.083,.066,.042)+vec3(.096,.078,.063)*pow(glint,6.);
      }else if(leather)fabric+=.071*pow(glint,9.)*cavity;
      else if(metal>.5)fabric=mix(color,fabric,.25);
      else fabric+=.042*pow(glint,9.)*cavity;
      // Darken the curved edges of the clothing just enough to separate
      // overlapping sleeves, pack straps and boots at village scale.
      if(cloth||leather||glove){
        float turn=1.-min(1.,abs(dot(n,view)));
        float seam=turn*turn*(.18+.104*turn);
        fabric*=vec3(1.)-seam*vec3(.81,1.,.9);
      }
      if(!portrait)fabric*=.753+.247*smoothstep(-.02,.252,P.y);
      color=fabric;
    }
    if(type>15.5&&type<24.5)color=fresco(C.rgb,n,type,cover,shade);
    if(type>24.5){
      // The horizon atlas already occludes vertical cladding under its own eaves.
      // Use the ground shadow map primarily on the exposed pitches.
      float roof=smoothstep(.075,.52,abs(n.y));
      float wall = (1.-roof)*smoothstep(.22,.67,abs(n.x));
      float shadow = mix(cover,clamp(.26*enclosure+.079*ao,0.,.47),wall);
      color=timberline(C.rgb,n,type,shadow,mix(.57,shade,.42+.58*roof));
    }
    if(portrait)color*=1.039+.047*max(n.z,0.);
    gl_FragColor=vec4(color,portrait?1.:actor?.898:.766+.081*metal);
    #ifdef VEIL
      gl_FragColor.a=opacity;
    #endif
  }`;

const groundShadow =
  receive +
  `
  float ground() {
    // Separate the sun shadow from the short contact under each foot.
    // A high roof casts a much wider, softer penumbra than a pair of boots.
    vec2 at=P.xz-sun*P.y;
    vec2 dir=vec2(.669,.743);
    float soft=0.,tight=0.,weight=0.,contact=0.;
    for(int i=0;i<20;i++){
      float r=sqrt((float(i)+.292)/20.);
      float h=heightAt(shadeMap,at+dir*r*.372);
      float hard=heightAt(shadeMap,at+dir*r*.131);
      float above=heightAt(skyMap,P.xz+dir*r*.416);
      float fog=1.4-r;
      float low=1.-smoothstep(.77,2.32,hard);
      soft+=fog*smoothstep(.044,.182,h)*smoothstep(.77,2.32,h);
      tight+=fog*smoothstep(.039,.144,hard)*low;
      contact+=fog*smoothstep(.026,.055+r*.719,above);
      weight+=fog;
      dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
    }
    float shadow=min(1.,(soft+tight)/weight);
    float strength=.283*shadow+.351*contact/weight+.053*soft/weight;
    return strength;
  }`;

export function workshopLight(palette) {
  const skyStudy = skylight();
  const field = { value: new T.Vector3(0, 0, 1 / 28) };
  const cast = caster(field);
  function map() {
    return new T.WebGLRenderTarget(1, 1, { format: T.RedFormat, depthBuffer: false });
  }
  const shade = map(),
    sky = map(),
    stillShade = map(),
    stillSky = map(),
    ground = map();
  const groundField = { value: new T.Vector3() },
    floorMap = { value: shade.texture };
  const { grain, time, exposure, sun } = palette;
  const uniforms = {
    ...skyStudy.uniforms,
    field,
    grain,
    time,
    exposure,
    sun,
    portrait: { value: false },
    expression: { value: new T.Vector4(0, 0, 0, 0) },
    skyMap: { value: sky.texture },
    shadeMap: { value: shade.texture },
  };
  const material = new T.ShaderMaterial({
    vertexShader: modelVertex,
    fragmentShader: enamel,
    uniforms,
    side: T.DoubleSide,
  });
  // When following a small character, fade a foreground roof as a single
  // surface. The depth prepass keeps the beams inside from showing through.
  const cover = new T.ShaderMaterial({
    vertexShader: modelVertex,
    fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
    uniforms,
    side: T.DoubleSide,
    colorWrite: false,
  });
  const veil = new T.ShaderMaterial({
    defines: { VEIL: 1 },
    vertexShader: modelVertex,
    fragmentShader: enamel,
    uniforms: { ...uniforms, opacity: { value: 1 } },
    side: T.DoubleSide,
    transparent: true,
    depthFunc: T.EqualDepth,
    depthWrite: false,
  });

  // The west meadow has short grass above the wheel tracks. Move only
  // the shadow's depth forward over the grass, keeping its footprint.
  const lawn = new T.Mesh(
    new T.PlaneGeometry(1, 1, 32, 1),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 P;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          P=p.xyz;
          gl_Position=projectionMatrix*viewMatrix*p;
          gl_Position.z+=projectionMatrix[2][2]*.18*(1.-smoothstep(-25.,-22.,p.x));
        }`,
      fragmentShader:
        groundShadow +
        `
        uniform vec3 groundField;
        uniform sampler2D floorMap;
        void main(){
          vec2 p=(P.xz-groundField.xy)*groundField.z;
          float strength=max(abs(p.x),abs(p.y))<.994?texture2D(floorMap,.5+p*vec2(.5,-.5)).r:ground();
          // Crossfade to the moving road shadows at the west map edge.
          gl_FragColor=vec4(.094,.054,.086,strength*smoothstep(-28.,-26.75,P.x));
        }`,
      uniforms: { ...uniforms, groundField, floorMap },
      ...groundDecal,
    }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = 0.014;
  lawn.renderOrder = -4;
  function quad(vertexShader, fragmentShader, uniforms) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      }),
    );
    mesh.frustumCulled = false;
    return mesh;
  }
  const source = { value: null };
  const restore = quad(
    'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    'uniform sampler2D source;void main(){gl_FragColor=texelFetch(source,ivec2(gl_FragCoord.xy),0);}',
    { source },
  );
  const bake = quad(
    `uniform vec3 groundField;varying vec3 P;
     attribute vec4 strip;
     void main(){
       vec2 corner=strip.xy+(.5+.5*position.xy)*strip.zw;
       vec2 q=corner/16.-1.;
       gl_Position=vec4(q,0.,1.);
       P=vec3(groundField.x+q.x/groundField.z,.014,groundField.y-q.y/groundField.z);
     }`,
    groundShadow + 'void main(){gl_FragColor=vec4(ground());}',
    { ...uniforms, groundField },
  );
  // Overlay strips on the existing R8 floor. At most 16 disjoint horizontal
  // runs in each of 32 rows. Each strip uses four bytes and two triangles.
  const rows = new Int32Array(32),
    previous = new Int32Array(32);
  const strip = new T.BufferAttribute(new Uint8Array((32 * 16 + 1) * 4), 4).setUsage(T.DynamicDrawUsage);
  bake.userData.instances = { strip };
  function mark(left, top, right, bottom) {
    // Dilate both projected bounds by the widest tap, linear filtering
    // and half a shadow texel. GL texture rows increase toward negative Z.
    const { x, y, z } = groundField.value,
      zoom = 16 * z;
    const a = Math.max(0, Math.floor(16 + (left - 0.51 - x) * zoom));
    const b = Math.min(32, Math.ceil(16 + (right + 0.51 - x) * zoom));
    if (b <= a) return;
    const mask = (-1 << a) & (-1 >>> (32 - b));
    const end = Math.min(32, Math.ceil(16 + (y - top + 0.51) * zoom));
    for (let j = Math.max(0, Math.floor(16 + (y - bottom - 0.51) * zoom)); j < end; j++) rows[j] |= mask;
  }
  function patch(full, moved, gap) {
    const vertices = strip.array;
    let n = 0;
    // Restore the uncovered ground after a gap, then overwrite active
    // strips with the same varying interpolation as the scheduled tick.
    if (full || gap) {
      vertices.set([0, 0, 32, 32]);
      n = 4;
    }
    if (!full) {
      for (let j = 0; j < 32; j++) {
        // Also erase any old silhouettes, including actors now hidden.
        let bits = rows[j] | previous[j];
        while (bits) {
          const end = 32 - Math.clz32(bits);
          const start = 32 - Math.clz32(~bits & (-1 >>> (32 - end)));
          vertices[n++] = start;
          vertices[n++] = j;
          vertices[n++] = end - start;
          vertices[n++] = 1;
          bits &= (1 << start) - 1;
        }
      }
    }
    // The coverage was measured on the preceding grid. Refresh once
    // more after the grid changes, then resume sparse updates.
    if (moved) previous.fill(-1);
    else previous.set(rows);
    rows.fill(0);
    bake.count = n / 4;
    strip.needsUpdate = true;
  }
  // Layer 1 includes only surfaces that can throw a shadow.
  const lightCamera = new T.OrthographicCamera(-31, 31, 31, -31, 0.1, 60);
  lightCamera.position.set(0, 30, 0);
  lightCamera.up.set(0, 0, -1);
  lightCamera.lookAt(0, 0, 0);
  const previousColor = new T.Color();
  const zero = new T.Vector2();
  let last = -1,
    span = 0,
    fixedCount = -1;
  const matrices = new WeakMap();
  const fixed = [],
    live = [];

  const sphere = new T.Sphere();
  // The animated list and projection grids already survive from tick to
  // tick. Retain the active rigid transforms too. Skinned meshes keep their
  // last upload until the next colour pass calls rig.update().
  const held = new WeakMap();
  const where = new T.Matrix4(), lensAtTick = new T.Matrix4();
  let skipped = false;
  function shadows(renderer, scene, dirty, lens, hidden) {
    skyStudy.bake(renderer);
    const tick = dirty || time.value - last >= 1 / 24;
    // A pan can expose the previous pose's shadow while the current pose
    // still lies outside the view. Only reuse the absence of that shadow
    // under the exact same camera as the skipped light tick.
    if (!tick && (!skipped || (hidden && lens.matrixWorld.equals(where) &&
        lens.projectionMatrix.equals(lensAtTick)))) return skipped;
    const gap = skipped;
    skipped = false;
    let moved = false, portrait = false;
    if (tick) {
      scene.userData.lightTick = last = time.value;
      // All uncovered texels are zero. Crop the maps together on a shared
      // texel grid so the high sun and vertical projections retain their
      // original phase and resolution, even when a building moves.
      // The static layers contain the buildings, lanes and grass. Compare their
      // transforms as well as the layout flag so a landing bounce still casts.
      portrait = uniforms.portrait.value || lawn.parent !== scene || !lawn.visible;
      fixed.length = live.length = 0;
      let left = 28,
        right = -28,
        top = 28,
        bottom = -28;
      const { x, y } = sun.value;
      const scaleX = Math.sqrt(1 + x * x),
        scaleY = Math.sqrt(1 + y * y);
      if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
      function visit(o) {
        if (!o.isMesh || !o.material.visible || !o.layers.isEnabled(1)) return;
        const stationary = !o.isSkinnedMesh && (!o.parent.userData.joint || o.parent.userData.decor);
        if (!portrait && stationary) {
          fixed.push(o);
          const old = matrices.get(o);
          if (!old) {
            matrices.set(o, o.matrixWorld.clone());
            dirty = true;
          } else if (!old.equals(o.matrixWorld)) {
            old.copy(o.matrixWorld);
            dirty = true;
          }
        } else live.push(o);
        const g = o.isSkinnedMesh ? o : o.geometry;
        if (!g.boundingSphere) g.computeBoundingSphere();
        sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
        const p = sphere.center,
          r = sphere.radius;
        const sx = p.x - x * p.y,
          sz = p.z - y * p.y;
        const rx = r * scaleX,
          rz = r * scaleY;
        if (!portrait && !stationary)
          mark(
            Math.min(p.x - r, sx - rx),
            Math.min(p.z - r, sz - rz),
            Math.max(p.x + r, sx + rx),
            Math.max(p.z + r, sz + rz),
          );
        left = Math.min(left, p.x - r, sx - rx);
        right = Math.max(right, p.x + r, sx + rx);
        top = Math.min(top, p.z - r, sz - rz);
        bottom = Math.max(bottom, p.z + r, sz + rz);
      }
      visibleMeshes(scene, visit);
      dirty ||= fixed.length !== fixedCount;
      fixedCount = fixed.length;
      // The static image is tied to the layout.
      // Recentring the maps for a walker preserves the world texel grid.
      if (dirty && !portrait)
        scene.userData.staticLight = fixed.length
          ? {
              skyMap: uniforms.skyMap,
              shadeMap: uniforms.shadeMap,
              stillSky: { value: stillSky.texture },
              stillShade: { value: stillShade.texture },
              field,
              sun,
            }
          : undefined;
      const f = field.value;
      if (
        dirty ||
        !span ||
        left < f.x - span / 2 + 0.55 ||
        right > f.x + span / 2 - 0.55 ||
        top < f.y - span / 2 + 0.55 ||
        bottom > f.y + span / 2 - 0.55
      ) {
        const limit = (v) => Math.max(-28, Math.min(28, v));
        const start = (v) => limit((Math.floor(((v - 0.625) * 16) / 7) * 7) / 16);
        const l = start(left),
          t = start(top);
        const size = Math.min(
          56,
          Math.max(7, Math.ceil((Math.max(right - l, bottom - t) + 0.625) / 3.5) * 3.5),
        );
        const cx = Math.min(l + size / 2, 28 - size / 2),
          cz = Math.min(t + size / 2, 28 - size / 2);
        if (span !== size || cx !== f.x || cz !== f.y) {
          span = size;
          f.set(cx, cz, 2 / size);
          dirty = true;
          shade.setSize((size * 192) / 7, (size * 192) / 7);
          sky.setSize((size * 128) / 7, (size * 128) / 7);
          lawn.scale.set(size, size, 1);
          lawn.position.set(cx, 0.014, cz);
          lawn.updateMatrixWorld();
        }
      }
      if (!portrait) {
        const old = groundField.value,
          { x, y, z } = old;
        groundField.value.copy(f);
        // Tighten the world-space grid around the camera's footprint. When
        // the camera goes past the padded edge between shadow ticks the
        // shader evaluates the same kernel directly in that strip.
        if (lens && lens.top < 5) {
          const m = lens.matrixWorld.elements;
          const reach = 0.76 * (lens.right + lens.top / m[5]);
          if (2 * reach < span) {
            const d = (m[13] - 0.014) / m[9];
            groundField.value.set(m[12] - m[8] * d, m[14] - m[10] * d, 1 / reach);
          }
        }
        moved = old.x !== x || old.y !== y || old.z !== z;
      }

      if (hidden && !dirty && !portrait) {
        where.copy(lens.matrixWorld);
        lensAtTick.copy(lens.projectionMatrix);
        for (const o of live) {
          if (o.isSkinnedMesh) o.skeleton.update();
          else {
            if (!held.has(o)) held.set(o, new Float32Array(16));
            o.matrixWorld.toArray(held.get(o));
          }
        }
        patch(moved, moved, true);
        return (skipped = true);
      }
    }
    cast.deferred = tick ? null : held;
    const oldTarget = renderer.getRenderTarget(),
      oldOverride = scene.overrideMaterial;
    const alpha = renderer.getClearAlpha(),
      clear = renderer.autoClear;
    renderer.getClearColor(previousColor);
    renderer.setClearColor(0, 1);

    // MAX does not depend on draw order. Hand off the two ready lists
    // directly, avoiding a second and third update of all the same bones.
    function draw(target, background, direction) {
      cast.uniforms.direction.value = direction;
      if (fixed.length) {
        if (dirty) {
          background.setSize(target.width, target.height);
          renderer.autoClear = true;
          renderer.setRenderTarget(background);
          renderer.render(scene, lightCamera, fixed);
        }
        renderer.autoClear = false;
        renderer.setRenderTarget(target);
        source.value = background.texture;
        renderer.render(restore, lightCamera);
      } else {
        renderer.autoClear = true;
        renderer.setRenderTarget(target);
      }
      renderer.render(scene, lightCamera, live);
    }
    scene.overrideMaterial = cast;
    draw(shade, stillShade, sun.value);
    draw(sky, stillSky, zero);
    scene.overrideMaterial = oldOverride;
    cast.deferred = null;
    if (!portrait) {
      if (tick) patch(dirty || moved, moved, gap);
      ground.setSize(shade.width, shade.height);
      floorMap.value = ground.texture;
      renderer.autoClear = false;
      renderer.setRenderTarget(ground);
      renderer.render(bake, lightCamera);
    }
    renderer.setRenderTarget(oldTarget);
    renderer.setClearColor(previousColor, alpha);
    renderer.autoClear = clear;
  }
  return { material, cover, veil, lawn, shadows, remember: skyStudy.remember };
}
