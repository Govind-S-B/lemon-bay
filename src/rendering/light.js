import * as T from '../../vendor/three.module.js';
import { offscreen, opaqueBlack, restorePass, worldSphere, visibleMeshes } from './meshes.js';
import { groundDecal } from './geometry.js';
import { finishes } from '../buildings/timberline.js';
import { skylight, shelter, skyVertex } from './skylight.js';

// MAX blending keeps the nearest R8 height in each projection. Clip
// out-of-range heights as usual, without allocating a depth buffer.
const projection = `
  #include <skinning_pars_vertex>
  uniform vec2 direction;
  uniform vec3 field;
  out float height;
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
    fragmentShader: 'in float height;void main(){frag=vec4(height,0.,0.,1.);}',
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
  uniform sampler2D skyMap,shadeMap;
  in vec3 P;
  vec2 mapPoint(vec2 p){return .5+(p-field.xy)*field.z*vec2(.5,-.5);}
  float heightAt(sampler2D tex,vec2 p){
    return textureLod(tex,mapPoint(p),0.).r*9.-.3;
  }
`;
const shadowsOnModels = `
  float penumbra(vec3 point, vec3 n) {
    vec3 p=point+.036*n;
    vec2 at=p.xz-p.y*sun;
    // Sample across the edge so kernel changes leave no hard outline.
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
  in vec3 fiber;
  out vec3 N,P,F;
  out vec4 C;
  vec3 normalAt(mat3 m,vec3 n){
    return normalize(m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
  }
  void main() {
    vec3 objectNormal=normal.xyz,transformed=position;
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    #ifdef PAINTED_ROWS
      #include <row_vertex>
      // A finite lower bound keeps the same matrix product rounding
      // on both Metal and software WebGL when indexing the uniform.
      vec4 p=models[gl_InstanceID]*vec4(transformed.xy,max(transformed.z,-3.402823e38),1.);
    #else
      N=normalAt(mat3(modelMatrix),objectNormal);
      vec4 p=modelMatrix*vec4(transformed,1.);
    #endif
    bindSky(position,normal.xyz);
    #ifdef USE_SKINNING
      F=vec3(ink,actorAmbient());
      C=swatch(dye);
    #else
      int label=int(round(normal.w*127.));
      int code=paintAtPoint();
      F=vec3(fiber.xy,label==0?fiber.z:float(code-32768))/4096.;
      C=swatch(label==0?code:label+(label<0?127:126));
    #endif
    C.rgb/=200.;
    P=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;

const enamel =
  receive +
  shadowsOnModels +
  shelter +
  `
  in vec3 N,F;
  in vec4 C;
  uniform sampler2D grain;
  uniform float time,exposure;
  uniform bool portrait;
  // Local glance in face units, lid closure, and the lift of a happy blink.
  uniform vec4 expression;
  uniform float roofAlpha;
  const vec3 eye=vec3(.4676,.7501,.4676);

  ${finishes}
  // Keep the cheek strokes legible on faces only a few pixels wide.
  float eyeInk(vec2 point, vec4 pose) {
    vec2 q=point-vec2(pose.x,pose.y-14.);
    q.x=abs(q.x)-50.;
    vec2 pixel=fwidth(point);
    float shut=pose.z;
    float width=mix(11.85+.024*clamp(q.y,-30.,30.),17.4,shut);
    float height=mix(33.,3.8,shut);
    q.y-=pose.w*(6.-.031*min(q.x*q.x,620.));
    // Widen subpixel strokes and feather the round caps by one pixel.
    vec2 radius=vec2(width,height)+clamp(pixel*.25-1.8,vec2(0.),vec2(7.));
    float corner=min(radius.x,radius.y)*.921;
    vec2 d=abs(q)-radius+corner;
    float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-corner;
    float feather=clamp(.51*max(pixel.x,pixel.y),.85,31.);
    return 1.-smoothstep(-feather,feather,sd);
  }
  #ifdef USE_SKINNING
    const bool actor=true;
  #else
    const bool actor=false;
  #endif
  void writeColor(vec3 color,float metal,vec3 n){
    if(portrait)color*=1.039+.047*max(n.z,0.);
    frag=vec4(color,roofAlpha>=0.?roofAlpha:portrait?1.:actor?.898:.766+.081*metal);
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
    if(leaf)n=normalize(vec3(n.x*.62,.49+.51*abs(n.y),n.z*.62));
    vec3 l=normalize(vec3(sun.x,1.,sun.y));
    float wrap=clamp(.269+.803*dot(n,l),0.,1.);
    float fill=clamp(dot(n,vec3(.919,.391,-.113))*.717+.294,0.,1.);
    float sky=n.y*.5+.5;
    // Only metal in the character finish needs live shadow taps.
    bool castLight=!actor||(type>1.5&&type<3.5);
    float shade=castLight?penumbra(P,n):0.;
    float enclosure=actor?F.z:ambient();
    float ao=castLight?occlusion(P,n):0.;
    float cover=clamp(enclosure*(actor?.51:.54)+ao*(actor?.093:.179),0.,.774);
    float metal=step(1.5,type)*(1.-step(3.5,type));
    if(!actor && type>24.5){
      // The horizon atlas already occludes cladding under each eave.
      float roof=smoothstep(.075,.52,abs(n.y));
      float wall = (1.-roof)*smoothstep(.22,.67,abs(n.x));
      float shadow = mix(cover,clamp(.26*enclosure+.079*ao,0.,.47),wall);
      vec3 color=timberline(C.rgb,n,type,shadow,mix(.57,shade,.42+.58*roof));
      writeColor(color,metal,n);
      return;
    }
    vec4 fleck=texture(grain,(F.yz+vec2(.32,.62)*F.x)*.22)-.5;
    vec3 base=C.rgb;
    float gold=step(2.5,type)*(1.-step(3.5,type));
    float dapple=dot(fleck,vec4(.013,.024,.039,.037));
    if(type>.5 && type<1.5){
      // Curl the grain around occasional dark heartwood lines.
      vec2 uv=vec2(F.x,F.y+.878*F.z);
      vec4 wood=texture(grain,uv*vec2(.064,.316))-.5;
      vec2 st=uv;
      st.y+=wood.a*.207+wood.b*.033+.022*sin(3.*st.x+st.y*7.);
      vec4 band=texture(grain,st*vec2(.059,.749))-.5;
      float veins=st.y*45.+band.a*1.9+band.b*.579;
      float wet=.5+.5*cos(veins);
      float knots=smoothstep(.18,.393,wood.b*.48+wood.a*.613+.05*band.a);
      dapple+=dot(wood,vec4(.023,.061,.183,.214))+dot(band,vec4(.027,.04,.106,.127));
      dapple+=.11*(wet-.51)-.193*pow(wet,6.)-.192*knots;
    }else if(canvas){
      vec2 u=vec2(F.x,F.z+F.y);
      vec4 mottling=texture(grain,u*vec2(.076,.33))-.5;
      dapple+=.098*mottling.a+.062*mottling.b+.027*mottling.g+.014*sin(46.*F.x);
      base+=.035*vec3(.692,.215,-.631)*mottling.a;
    }else if(stone){
      vec2 cut=F.xz+F.y*vec2(.49,.81);
      vec4 chip=texture(grain,cut*.161)-.5;
      vec4 film=texture(grain,cut*.339)-.5;
      dapple+=.182*chip.a+.096*chip.b+.069*chip.g+.056*film.b+.027*film.r;
      base+=vec3(.035,.019,-.024)*chip.a;
    }else if(skin||head)dapple=0.;
    base*=1.+dapple*(1.-.66*metal);

    float lit=1.-shade;
    float rim=1.-clamp(dot(eye,n),0.,1.);
    vec3 indirect=vec3(.338,.333,.433)+vec3(.199,.222,.232)*sky+vec3(.394,.348,.241)*fill;
    vec3 direct=vec3(.444,.432,.386)*wrap*(.114+.886*lit)*exposure;
    vec3 bounce=vec3(.122,.081,.044)*max(0.,-n.y);
    vec3 color=base*(indirect+direct+bounce)*(1.-cover);
    color+=vec3(.021,.011,.005)*(1.-sky);
    color*=.821+.179*smoothstep(0.,actor?.146:.438,P.y);
    color+=vec3(.018,.016,.013)*max(0.,n.y);
    color+=vec3(.042,.056,.097)*pow(rim,3.)*(.26+.74*sky)*(1.-cover);
    float h=max(0.,dot(n,normalize(eye+l)));
    float hot=max(0.,dot(n,normalize(vec3(.86,.78,.6))));
    color+=(.024+.197*metal)*pow(h,17.)*(.17+.83*lit);
    color+=(.016+.213*metal)*pow(hot,55.)*(1.-cover);
    color+=metal*vec3(.114,.101,.104)*smoothstep(.446,.8,n.y)*(1.-cover);
    if(gold>.5){
      vec3 k=vec3(.812,.719,.568);
      vec3 limit=vec3(.205,.32,.43);
      color*=vec3(1.,.946,.88);
      color+=vec3(.078,.034,.0)*(1.-n.y*.42);
      color=min(color,k)+limit*(1.-exp(-max(vec3(0.),color-k)/limit));
    }
    if(type>4.5 && type<5.5){
      float flash=.56+.18*sin(time*7.)+.1*sin(time*15.);
      color=mix(base*.67,base,flash*.59+.41)+vec3(.14,.14,.07)*flash;
    }
    if(!actor && type<1.5)color+=base*vec3(.142,.132,.117)*max(n.x,0.);
    if(leaf)color+=vec3(.064,.096,.008)*sky;
    if(actor){
      // A warm key, cool skylight and rim light define the silhouette.
      vec3 view=portrait?normalize(cameraPosition-P):eye;
      vec3 key=normalize(vec3(.84,.878,.032));
      float facingLight=dot(key,n);
      float sunlit=smoothstep(-.44,.97,facingLight);
      float skyLight=smoothstep(-.81,.87,n.y);
      // Collar creases persist, but swinging arms leave their bind shadows.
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
        // Darken the temples under the fringe and keep the cheeks matte.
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
        // Catch the knuckles as a hand emerges from the hip shadow.
        fabric+=base*vec3(.083,.066,.042)+vec3(.096,.078,.063)*pow(glint,6.);
      }else if(leather)fabric+=.071*pow(glint,9.)*cavity;
      else if(metal>.5)fabric=mix(color,fabric,.25);
      else fabric+=.042*pow(glint,9.)*cavity;
      // Separate overlapping sleeves and straps at village scale.
      if(cloth||leather||glove){
        float turn=1.-min(1.,abs(dot(n,view)));
        float seam=turn*turn*(.18+.104*turn);
        fabric*=vec3(1.)-seam*vec3(.81,1.,.9);
      }
      if(!portrait)fabric*=.753+.247*smoothstep(-.02,.252,P.y);
      color=fabric;
    }
    writeColor(color,metal,n);
  }`;

const groundShadow =
  receive +
  `
  float ground() {
    // Roof shadows have a wider penumbra than the contact under a boot.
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
      soft+=fog*smoothstep(.77,2.32,h);
      tight+=fog*smoothstep(.039,.144,hard)*low;
      contact+=fog*smoothstep(.026,.055+r*.719,above);
      weight+=fog;
      dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
    }
    float shadow=min(1.,(soft+tight)/weight);
    return .283*shadow+.351*contact/weight+.053*soft/weight;
  }`;

export function workshopLight(palette, renderer) {
  const skyStudy = skylight();
  const field = { value: new T.Vector3(0, 0, 1 / 28) };
  const cast = caster(field);
  function map() {
    return new T.WebGLRenderTarget(1, 1, { format: T.RedFormat, depthBuffer: false });
  }
  const shade = map(), sky = map(), stillShade = map(), stillSky = map(), ground = map();
  const groundField = { value: new T.Vector3() },
    floorMap = { value: shade.texture };
  const { grain, time, exposure, sun } = palette;
  const uniforms = {
    ...skyStudy.uniforms,
    field, grain, time, exposure, sun,
    portrait: { value: false },
    roofAlpha: { value: -1 },
    expression: { value: new T.Vector4(0, 0, 0, 0) },
    skyMap: { value: sky.texture },
    shadeMap: { value: shade.texture },
  };
  const model = { defines: { PAINT: 1 }, vertexShader: modelVertex, fragmentShader: enamel, uniforms, side: T.DoubleSide };
  const material = new T.ShaderMaterial(model);
  // When following a character, fade only the nearest roof surface.
  // A depth prepass prevents interior beams from showing through.
  const cover = new T.ShaderMaterial({
    ...model,
    fragmentShader: 'void main(){frag=vec4(1.);}',
    colorWrite: false,
  });
  const veil = new T.ShaderMaterial({
    ...model,
    uniforms: { ...uniforms, roofAlpha: { value: 1 } },
    transparent: true,
    depthFunc: T.EqualDepth,
    depthWrite: false,
  });

  // The west meadow has short grass above the wheel tracks. Move only
  // the shadow's depth forward over the grass, keeping its footprint.
  const lawn = new T.Mesh(
    new T.PlaneGeometry(1, 1, 32, 1),
    new T.ShaderMaterial({
      vertexShader: `out vec3 P;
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
          float strength=max(abs(p.x),abs(p.y))<.994?texture(floorMap,.5+p*vec2(.5,-.5)).r:ground();
          // Crossfade to the moving road shadows at the west map edge.
          frag=vec4(.094,.054,.086,strength*smoothstep(-28.,-26.75,P.x));
        }`,
      uniforms: { ...uniforms, groundField, floorMap },
      ...groundDecal,
    }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = 0.014;
  lawn.renderOrder = -4;
  const rectangle = new T.PlaneGeometry(2, 2);
  function quad(vertexShader, fragmentShader, uniforms) {
    const mesh = new T.Mesh(rectangle, new T.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false,
    }));
    mesh.frustumCulled = false;
    return mesh;
  }
  const source = { value: null };
  const restore = quad(
    `in vec4 tile;
     void main(){
       vec2 q=(tile.xy+(.5+.5*position.xy)*tile.zw)/16.-1.;
       gl_Position=vec4(q,0.,1.);
     }`,
    'uniform sampler2D source;void main(){frag=texelFetch(source,ivec2(gl_FragCoord.xy),0);}',
    { source },
  );
  const whole = new T.Vector4(0, 0, 128, 128);
  const limits = { value: whole };
  const bake = quad(
    `uniform vec3 groundField;out vec3 P;
     in vec4 strip;
     void main(){
       vec2 corner=strip.xy+(.5+.5*position.xy)*strip.zw;
       vec2 q=corner/16.-1.;
       gl_Position=vec4(q,0.,1.);
       P=vec3(groundField.x+q.x/groundField.z,.014,groundField.y-q.y/groundField.z);
     }`,
    groundShadow +
      `uniform vec4 limits;
     void main(){
       vec2 d=P.xz-limits.xy;
       vec2 p=abs(vec2(d.x-d.y,d.x+d.y));
       frag=vec4(any(greaterThan(p,limits.zw))?0.:ground());
     }`,
    { ...uniforms, groundField, limits },
  );
  // Update both R8 height maps and the ground shadow with horizontal strips.
  // Each of 32 rows holds up to 16 runs of four bytes and two triangles each.
  const rows = new Int32Array(32), previous = new Int32Array(32), written = new Int32Array(32);
  const spans = () =>
    new T.BufferAttribute(new Uint8Array((32 * 16 + 1) * 4), 4).setUsage(T.DynamicDrawUsage);
  const strip = spans(),
    tile = spans();
  bake.userData.instances = { strip };
  restore.userData.instances = { tile };
  function mark(grid, maskRows, left, top, right, bottom, pad) {
    // Texture rows increase toward negative Z. Allow for the texel size
    // and, on the ground, linear filtering and the widest kernel tap.
    const { x, y, z } = grid.value,
      zoom = 16 * z;
    const a = Math.max(0, Math.floor(16 + (left - pad - x) * zoom));
    const b = Math.min(32, Math.ceil(16 + (right + pad - x) * zoom));
    if (b <= a) return;
    const mask = (-1 << a) & (-1 >>> (32 - b));
    const end = Math.min(32, Math.ceil(16 + (y - top + pad) * zoom));
    for (let j = Math.max(0, Math.floor(16 + (y - bottom - pad) * zoom)); j < end; j++) maskRows[j] |= mask;
  }
  function pack(mesh, mask, full, gap = false) {
    const floor = mesh === bake;
    const attribute = floor ? strip : tile;
    const vertices = attribute.array;
    let n = 0, changed = false, clip = !full && !gap;
    function emit(x, y, w, h) {
      changed ||= vertices[n] !== x || vertices[n + 1] !== y || vertices[n + 2] !== w || vertices[n + 3] !== h;
      vertices[n++] = x;
      vertices[n++] = y;
      vertices[n++] = w;
      vertices[n++] = h;
    }
    // After a gap restore the whole ground first, then overwrite active
    // strips so their varying interpolation matches a scheduled tick.
    if (full || gap) emit(0, 0, 32, 32);
    if (!full) for (let j = 0; j < 32; j++) {
      const old = floor ? previous[j] : 0;
      let bits = mask[j];
      // A vacated silhouette must also clear outside the current view.
      if (old & ~bits) clip = false;
      bits |= old;
      while (bits) {
        const end = 32 - Math.clz32(bits);
        const start = 32 - Math.clz32(~bits & (-1 >>> (32 - end)));
        emit(start, j, end - start, 1);
        bits &= (1 << start) - 1;
      }
    }
    // Animation inside the same tiles needs no new vertex upload.
    if (changed || n / 4 !== mesh.count) attribute.needsUpdate = true;
    mesh.count = n / 4;
    return clip;
  }
  function patch(full, moved, gap) {
    const clip = pack(bake, rows, full, gap);
    // The coverage was measured on the preceding grid. Refresh once
    // more after the grid changes, then resume sparse updates.
    if (moved) previous.fill(-1);
    else previous.set(rows);
    rows.fill(0);
    return moved || clip;
  }
  // These passes use explicit projections and prefiltered geometry.
  const lightCamera = new T.Camera();
  const priorPass = {};
  const zero = new T.Vector2();
  let last = -1, span = 0, fixedCount = -1;
  const matrices = new WeakMap();
  const fixed = [], live = [];

  const sphere = new T.Sphere();
  // Offscreen cast shadows can become visible between 24 Hz light ticks.
  // Keep those transforms, including the bone palette, until the next tick.
  const late = [];
  let held;
  function hold(o) {
    o.unposed?.();
    held ??= new WeakMap();
    const rig = o.skeleton;
    rig?.update();
    const key = rig || o;
    let copy = held.get(key);
    if (!copy) held.set(key, (copy = new Float32Array(rig ? rig.boneMatrices.length : 16)));
    if (rig) copy.set(rig.boneMatrices);
    else o.matrixWorld.toArray(copy);
  }
  const where = new T.Matrix4(), lensAtTick = new T.Matrix4();
  let skipped = false;
  const due = (dirty) => dirty || time.value - last >= 1 / 24;
  const needsShadowCasters = (dirty) => skipped || due(dirty);

  // Snap both maps to a common world grid. Keep a margin for filtering.
  function fitMaps(left, top, right, bottom, dirty) {
    const f = field.value;
    if (!dirty && span &&
        left >= f.x - span / 2 + 0.55 && right <= f.x + span / 2 - 0.55 &&
        top >= f.y - span / 2 + 0.55 && bottom <= f.y + span / 2 - 0.55) return false;
    const start = v => Math.max(-28, Math.min(28, Math.floor((v - 0.625) * 16 / 7) * 7 / 16));
    const l = start(left), t = start(top);
    const size = Math.min(56, Math.max(7, Math.ceil((Math.max(right - l, bottom - t) + 0.625) / 3.5) * 3.5));
    const cx = Math.min(l + size / 2, 28 - size / 2), cz = Math.min(t + size / 2, 28 - size / 2);
    if (span === size && cx === f.x && cz === f.y) return dirty;
    span = size;
    f.set(cx, cz, 2 / size);
    const high = size * 192 / 7, low = size * 128 / 7;
    shade.setSize(high, high);
    sky.setSize(low, low);
    lawn.scale.set(size, size, 1);
    lawn.position.set(cx, 0.014, cz);
    lawn.updateMatrixWorld();
    return true;
  }
  // The fixed 45° camera projects onto the ground as a diamond. Include
  // a margin for both texture filtering and travel between light ticks.
  const view = new T.Vector4();
  function shadows(renderer, scene, dirty, lens, hidden) {
    skyStudy.bake(renderer);
    const tick = due(dirty);
    // After a hidden tick the entire light pass is pending. An ordinary
    // pan can reuse both height maps and add just the offscreen casters.
    const replay = !tick && !skipped;
    if (replay && !late.length && limits.value === whole) return;
    if (!tick && skipped && hidden && lens.matrixWorld.equals(where) &&
        lens.projectionMatrix.equals(lensAtTick)) return true;
    const m = lens?.matrixWorld.elements;
    if (m) {
      const d = (m[13] - 0.014) / m[9];
      const x = m[12] - m[8] * d, z = m[14] - m[10] * d;
      const w = Math.SQRT2 * lens.right, h = Math.SQRT2 * lens.top / m[5];
      if (replay) {
        const dx = x - view.x, dz = z - view.y;
        if (Math.abs(dx - dz) + w + 0.1 <= view.z && Math.abs(dx + dz) + h + 0.1 <= view.w) return;
      }
      const pad = 0.35 + lens.top * 0.12;
      view.set(x, z, w + pad, h + pad);
    } else view.set(0, 0, 128, 128);
    const { x, y } = sun.value;
    // In the two diagonal axes, the camera footprint is axis-aligned.
    const u = view.x - view.y, v = view.x + view.y;
    const w = view.z + 2, h = view.w + 2;
    const leftward = Math.max(0, x - y), rightward = Math.max(0, y - x);
    const rise = m ? (m[8] + m[10]) / m[9] + Math.max(0, -x - y) : 0;
    function outside(minX, minZ, maxX, maxZ, high, low) {
      return maxX - minZ < u - w - high * leftward - low * rightward ||
        minX - maxZ > u + w + high * rightward + low * leftward ||
        maxX + maxZ < v - h - low * rise ||
        minX + minZ > v + h + high * rise;
    }
    if (replay) {
      // A pan can expose just one street. Keep distant actors at the
      // light tick's bounds until a later jump actually needs them.
      // Sweep every receiver height that can see an R8 tap (-.3 to 8.7
      // plus bias and slope), even where neighbouring heights mix.
      let n = 0;
      live.length = 0;
      for (const o of late) {
        const box = o.castBox;
        if (box && outside(box.x, box.y, box.z, box.w, 10, 2)) late[n++] = o;
        else live.push(o);
      }
      late.length = n;
      if (!live.length && limits.value === whole) return;
    }
    const gap = skipped;
    skipped = false;
    let moved = false, portrait = false;
    if (tick) {
      scene.userData.lightTick = last = time.value;
      // Fixed buildings, lanes and grass can move during a landing bounce.
      portrait = uniforms.portrait.value || lawn.parent !== scene || !lawn.visible;
      fixed.length = live.length = late.length = 0;
      written.fill(0);
      let left = 28, right = -28, top = 28, bottom = -28;
      const scaleX = Math.sqrt(1 + x * x),
        scaleY = Math.sqrt(1 + y * y);
      if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
      function visit(o) {
        if (!o.isMesh || !o.material.visible || !o.layers.isEnabled(1)) return;
        const stationary = !o.isSkinnedMesh && (!o.parent.userData.joint || o.parent.userData.decor);
        if (!portrait && stationary) {
          fixed.push(o);
          const old = matrices.get(o);
          if (!old?.equals(o.matrixWorld)) {
            if (old) old.copy(o.matrixWorld);
            else matrices.set(o, o.matrixWorld.clone());
            dirty = true;
          }
        }
        const { center: p, radius: r } = worldSphere(o, sphere);
        const sx = p.x - x * p.y, sz = p.z - y * p.y;
        const rx = r * scaleX, rz = r * scaleY;
        const minX = Math.min(p.x - r, sx - rx), maxX = Math.max(p.x + r, sx + rx);
        const minZ = Math.min(p.z - r, sz - rz), maxZ = Math.max(p.z + r, sz + rz);
        if (portrait) live.push(o);
        else if (!stationary) {
          mark(groundField, rows, minX, minZ, maxX, maxZ, 0.51);
          // Sweep both projections to the highest possible receiver.
          // Keep edge casters because taps clamp to the border.
          const high = Math.max(0, p.y + r + 0.65);
          if (
            !hidden && Math.max(-minX, -minZ, maxX, maxZ) < 27 &&
            outside(minX, minZ, maxX, maxZ, high, 0)
          ) {
            if (o.isSkinnedMesh) (o.castBox ??= new T.Vector4()).set(minX, minZ, maxX, maxZ);
            if (!o.unposed) hold(o);
            late.push(o);
          } else {
            mark(field, written, minX, minZ, maxX, maxZ, 0.08);
            live.push(o);
          }
        }
        left = Math.min(left, minX);
        right = Math.max(right, maxX);
        top = Math.min(top, minZ);
        bottom = Math.max(bottom, maxZ);
      }
      visibleMeshes(scene, visit);
      dirty ||= fixed.length !== fixedCount;
      fixedCount = fixed.length;
      // A new layout invalidates the painted light. Recentring for a
      // walker alone preserves that image's texel phase.
      if (dirty && !portrait) {
        scene.userData.staticLight = fixed.length ? {
          skyMap: uniforms.skyMap, shadeMap: uniforms.shadeMap,
          stillSky: { value: stillSky.texture }, stillShade: { value: stillShade.texture },
          field, sun,
        } : undefined;
      }
      dirty = fitMaps(left, top, right, bottom, dirty);
      if (!portrait) {
        const grid = groundField.value;
        const { x, y, z } = grid;
        grid.copy(field.value);
        // At close zoom, cache the camera footprint. The shader evaluates
        // taps beyond its padded edge until the next light tick.
        if (lens && lens.top < 5) {
          const reach = 0.76 * (lens.right + lens.top / m[5]);
          if (2 * reach < span) grid.set(view.x, view.y, 1 / reach);
        }
        moved = grid.x !== x || grid.y !== y || grid.z !== z;
      }

      if (hidden && !dirty && !portrait) {
        where.copy(lens.matrixWorld);
        lensAtTick.copy(lens.projectionMatrix);
        for (const o of live) if (!o.unposed) hold(o);
        patch(moved, moved, true);
        return (skipped = true);
      }
      // A complete view no longer needs the previous pan's snapshots.
      if (!late.length) held = null;
    }
    // Only the previous live silhouettes have to be erased from the
    // height maps. New casters can draw over the untouched static image.
    if (dirty || gap) pack(restore, written, true);
    for (const o of live) if (o.unposed) {
      if (tick) o.unposed();
      else hold(o);
    }
    cast.deferred = tick ? null : held;
    const oldOverride = scene.overrideMaterial;
    offscreen(renderer, priorPass, opaqueBlack);

    // MAX is independent of draw order. Replay adds only missing casters
    // to the existing projections, with their original transforms.
    function draw(target, background, direction) {
      cast.uniforms.direction.value = direction;
      if (dirty && fixed.length) {
        background.setSize(target.width, target.height);
        renderer.autoClear = true;
        renderer.setRenderTarget(background);
        renderer.render(scene, lightCamera, fixed);
      }
      renderer.autoClear = !replay && !fixed.length;
      renderer.setRenderTarget(target);
      if (!replay && fixed.length && restore.count) {
        source.value = background.texture;
        renderer.render(restore, lightCamera);
      }
      renderer.render(scene, lightCamera, live);
    }
    scene.overrideMaterial = cast;
    if (!replay || live.length) {
      draw(shade, stillShade, sun.value);
      draw(sky, stillSky, zero);
    }
    scene.overrideMaterial = oldOverride;
    cast.deferred = null;
    if (!portrait) {
      // Deferred casters and switched grids can extend beyond the last mask.
      if (!dirty && !gap) pack(restore, written, replay);
      const clip = tick && patch(dirty || moved, moved, gap);
      ground.setSize(shade.width, shade.height);
      floorMap.value = ground.texture;
      limits.value = clip && lens && bake.count ? view : whole;
      renderer.autoClear = false;
      renderer.setRenderTarget(ground);
      renderer.render(bake, lightCamera);
    }
    restorePass(renderer, priorPass);
  }
  // Compile both caster variants before building the workshop geometry.
  renderer?.warmPaint(material);
  renderer?.warmPaint(cast);
  renderer?.warm?.(lawn, restore, bake);
  return { material, cover, veil, lawn, shadows, needsShadowCasters, due, hold, remember: skyStudy.remember };
}
