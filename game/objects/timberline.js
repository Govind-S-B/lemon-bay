// The canopy holds the greens and the stand has the one yellow roof.
// Pair two reds from the kiln with two blue-greys from the shore.
// Colour the hall's reveals with the same oxide as the farm roof.
export const roofColors = {
  terracotta: 0xb64d38,
  oxide: 0xa94935,
  zinc: 0x8198a6,
  slate: 0x687e88,
};
export const ash = 0x3d414c,
  iron = 0x292632,
  zinc = 0xacb5b6,
  pine = 0xd69a5f,
  spruce = 0xe5ba80,
  bark = 0x89523a,
  shell = 0xf1e4cc,
  dusk = 0x392633,
  sun = 0xffc372;

export const WOODGRAIN = 25,
  FOLDED = 26,
  LIT = 27,
  WHITEWASH = 28,
  FLUME = 29;

// Fold an edge back towards the roof normal, as light does on a
// burnished seam. Keep the exposed ends and soffit crisp. At village
// scale this prevents narrow vertical faces flashing as the camera pans.
export function roofSeam(part, raised = true) {
  const { shape } = part.userData;
  const { normal } = shape.attributes;
  const tint = normal.clone();
  for (let i = 0; i < normal.count; i++) {
    const z = normal.getZ(i);
    const edge = Math.abs(z) > 0.62 && normal.getY(i) >= 0 && normal.getX(i) === 0;
    // Occlusion belongs inside the fold. Keep its outer edge in the light.
    const stain = raised ? (edge ? 0.783 : 0.909) : edge ? 0.802 : 1;
    tint.setXYZ(i, stain, stain, stain);
    if (edge) normal.setXYZ(i, 0, 1, z * 0.68);
  }
  shape.setAttribute('color', tint);
}

export const finishes = `
  // Follow the millrace round its wooden elbow, over the lip, then
  // downstream. Waves run at the pitch of the twelve passing paddles.
  vec3 millrace(vec3 paint,vec3 p,float cover,float shade){
    float upper=(1.-smoothstep(-1.725,-1.64,p.x))*smoothstep(.8,.917,p.y);
    float s=mix(p.x-.8*p.y+2.59,p.z-.82,upper);
    float r=mix(p.z-.985,-p.x-1.773,upper);
    vec2 stream=vec2(s-.84*time,r+.012*cos(7.*s-3.*time+14.*r));
    vec4 streak=texture2D(grain,stream*vec2(.091,1.16))-.5;
    vec4 wash=texture2D(grain,vec2(s-.59*time,r)*vec2(.192,.34))-.5;
    float edge=abs(r)+.072*wash.b+.028*streak.b;
    float bend=smoothstep(.181,.389,p.y)*(1.-smoothstep(.84,.985,p.y));
    float wake=1.-smoothstep(.059,.4,length(vec2(p.x+1.093,edge*.78))+.084*wash.a);
    float surface=1.-smoothstep(.19,.42,p.y);
    float ripples=smoothstep(.72,1.,cos(14.*(p.x+.624)-7.956*time-9.*edge+1.84*wash.a));
    float pale=smoothstep(.061,.318,streak.a+.4*streak.b+.52*wash.b);
    float foam=.54*bend*smoothstep(.118,.181,edge)+.39*pale*(.77+.89*bend);
    foam+=surface*(wake*(.51+wash.b)+(.31+.27*streak.a)*ripples*(1.-smoothstep(.69,1.,abs(p.x+.65))));
    vec3 river=paint*(.889+.224*wash.a+.111*streak.b+.14*bend);
    river=mix(river,vec3(.798,.95,.904),clamp(foam,0.,.832));
    return river*(1.-.47*cover-.15*shade);
  }
  // Use the part's own grain frame so a cut board can turn the corner of
  // the roof without the grain changing when the entire shop moves.
  vec3 timberline(vec3 paint, vec3 n, float type, float cover, float shade){
    vec2 uv=vec2(F.x,F.y+.849*F.z);
    vec3 p=mould.w>.5?mould.xyz*6.574+vec3(0.,1.464,0.):P;
    if(type>28.5)return millrace(paint,p,cover,shade);
    vec2 plane=p.xz+vec2(.41,.67)*p.y;
    float day=1.-smoothstep(.10,.83,shade);
    float up=smoothstep(-.64,1.,n.y);
    float key=smoothstep(-.32,.95,dot(n,vec3(.682,.712,-.164)));
    float sunlit=clamp(key*(.58+.42*day)*exposure,0.,1.);
    vec3 shadeLight=vec3(.485,.494,.562)+vec3(.214,.246,.264)*up;
    vec3 illumination=mix(shadeLight,vec3(1.189,1.122,1.015),sunlit);
    vec3 sheen=vec3(0.);
    if(type<25.5 || abs(type-27.)<.5){
      vec4 pulp=texture2D(grain,uv*vec2(.043,.36))-.5;
      vec2 ring=uv+vec2(.0,.022*pulp.a+.031*pulp.b+.007*sin(uv.x*4.+uv.y*21.));
      vec4 grainLine=texture2D(grain,ring*vec2(.101,1.116))-.5;
      float stain=dot(pulp,vec4(.023,.036,.094,.126))+dot(grainLine,vec4(.029,.048,.116,.061));
      paint*=1.+stain;
      if(type>26.5){
        // A little of the room's light reaches its own reveals.
        float falloff=1.-smoothstep(-.08,2.,p.y);
        return paint*(1.-.29*cover)*(.946+.018*cos(time*1.93))
            +vec3(.084,.048,.018)*falloff;
      }
    }else if(type<26.5){
      vec4 zincWash=texture2D(grain,uv*vec2(.039,.221))-.5;
      paint*=1.+dot(zincWash,vec4(.027,.048,.058,.076));
      float glint=smoothstep(-.37,1.,dot(n,vec3(.58,.743,.115)));
      sheen=vec3(.057,.065,.081)*glint*(.26+.74*day);
    }else{
      vec4 lime=texture2D(grain,plane*.184)-.5;
      paint*=1.+dot(lime,vec4(.026,.048,.083,.073));
    }
    // These models get much of their silhouette from the turnover of
    // light on pitched surfaces. Tint the far slopes with a little sky
    // and leave a warmer break of direct light on the sunward shoulder.
    if(mould.w>.5 && type<27.){
      float charred=1.-smoothstep(.25,.54,paint.r);
      float height=smoothstep(.16,3.38,p.y);
      float shoulder=smoothstep(-1.4,1.8,p.y*.36-p.z*.67+p.x*.4-.51);
      vec4 broad=texture2D(grain,plane*.052)-.5;
      float bloom=.153*broad.a+.052*broad.b+.039*broad.g;
      float gloss=charred*(.53+.47*height);
      illumination*=.872+.155*height+.098*shoulder+bloom;
      sheen+=gloss*(vec3(.009,.023,.045)+vec3(.027,.042,.059)*up)*(.241+.895*shoulder);
      sheen+=vec3(.037,.026,.012)*key*key*height*day;
      sheen+=vec3(.026,.015,.009)*(1.-height)*key;
    }
    float rim=1.-max(.0,dot(eye,n));
    sheen+=vec3(.037,.045,.067)*rim*rim*rim*up;
    vec3 bounce=vec3(.051,.022,.01)*(1.-up);
    vec3 pigment=(paint*illumination+bounce+sheen)*(1.-.873*cover);
    return pigment*(.79+.21*smoothstep(-.065,.385,p.y));
  }
`;
