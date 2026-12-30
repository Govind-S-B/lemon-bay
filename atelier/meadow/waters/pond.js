// The early lagoon study is loaded only when comparing the first pass.
export const surface = `
// Short, tapered sky glints with varying lengths and uncorrelated lifetimes.
float glint(vec2 p,float px){
  vec2 cell=vec2(2.63,.57);
  vec2 id=floor(p/cell);
  vec2 q=p-(id+.5)*cell;
  vec2 key=mat2(73.,147.,-19.,88.)*id;
  vec4 seed=texelFetch(grain,ivec2(mod(key,512.)),0);
  float phase=6.28*seed.x+time*(.94+.92*seed.w);
  float pulse=smoothstep(.44,1.,cos(phase));
  q-=vec2(.81,.32)*(seed.yz-.5)+vec2(.087,.023)*sin(phase);
  float u=q.x/(.16+.62*seed.w);
  float taper=max(0.,1.-u*u);
  float d=q.y+.022*u*(seed.z-.5)+.019*u*u;
  float ray=(.54*stroke(d,.018+.061*taper,px)+.30*stroke(d,.123,px))*taper;
  float echo=stroke(d+.102*sign(seed.z-.5),.041,px)*max(0.,1.-3.*(u+.29)*(u+.29));
  ray+=.49*echo*smoothstep(.54,.86,seed.y);
  return ray*pulse*(.4+.6*seed.z);
}

void main(){
  // The broad blue pool is sheltered on the left. Warm shallows catch
  // light around the meadow side. Keep these pigments anchored to the bed.
  vec2 q=vec2(P.x-P.z,P.x+P.z)*.70710678;
  float px=fwidth(q.y);
  vec2 st=gl_FragCoord.xy/vec2(page.x,textureSize(bedDepth,0).y)*crop.z+crop.xy;
  float depth=max(0.,sounding(st));
  vec4 bed=noise4(P.xz*.0087);
  float basin=U.x*(1.+.52*bed.a+.27*bed.b)+.37*bed.g;
  vec3 rim=vec3(.539,.828,.695);
  vec3 jade=vec3(.175,.685,.664);
  vec3 blue=mix(vec3(.083,.332,.49),vec3(.121,.446,.604),smoothstep(13.,39.,q.x));
  vec3 water=mix(rim,jade,smoothstep(-.42,1.83,basin));
  water=mix(water,blue,smoothstep(.8,6.6,basin));
  water+=vec3(.075,.064,.048)*(bed.a+.45*bed.b);

  vec2 p=q;
  p.y+=.081*sin(.73*q.x+.38*time)+.036*sin(2.13*q.x-.74*time+.81*q.y);
  vec4 broad=noise4(p*vec2(.009,.043)+vec2(.0014,-.0048)*time);
  vec4 fine=noise4(p*vec2(.024,.146)+vec2(-.003,.014)*time);
  float fold=.073*broad.b+.031*fine.b+.024*broad.g+.019*fine.g;
  water+=vec3(.71,.935,1.)*fold;

  // Warm underwater glazes follow the moving light rather than the shelf.
  vec2 shoal=P.xz*.029+.0047*broad.gb;
  vec4 sift=noise4(shoal+.0014*time);
  vec4 pool=noise4(shoal.yx*1.31-.0012*time+.009*sift.bg);
  float caustic=1.-smoothstep(.012,.115,abs(sift.b-.72*pool.b+.14*sift.g));
  float shoals=smoothstep(.09,.51,depth)*(1.-smoothstep(.51,2.63,depth));
  caustic*=smoothstep(-.29,.33,pool.a+.41*bed.a);
  water+=vec3(.116,.115,.069)*shoals*(.53*sift.b+.31*pool.b+.34*caustic);

  // Thin undulations cross both the shadow on the bed and the reflected
  // canopy. On the bright face of each wave the lake shows through.
  vec4 curl=noise4((p+.125*fine.ab)*vec2(.017,.096)+vec2(.19,.74)+vec2(-.001,.0098)*time);
  float reach=smoothstep(.03,1.12,depth);
  float drift=.69*curl.b+.35*fine.b+.18*broad.g;
  vec2 bend=vec2(.7071,-.7071)*drift+.14*curl.g+.18*broad.b;
  water=shoalOfFish(water,q,depth,px,fine.gb);
  float day=transmittedLight(reach*bend);
  float slope=clamp(.5+1.46*drift+.22*fine.a,.03,.97);
  float mirror=mix(mix(C.x,C.y,slope),mix(C.y,C.z,slope),slope);
  float flash=smoothstep(.074,.47,curl.b+.25*curl.g-.41*fine.b);
  float breaks=reach*(.52*flash+.29*smoothstep(.17,.49,fine.b+.43*broad.g));
  vec3 under=mix(water,vec3(.078,.269,.271),.65*mirror);
  under*=mix(vec3(.62,.765,.81),vec3(1.),day);
  water=mix(under,water,breaks);
  water+=vec3(.045,.08,.091)*breaks*(1.-day*(1.-mirror));

  // Cool contact shade around the exposed granite.
  water*=1.-.54*contactShadow(st,px);
  float thread=stroke(depth-.095+.068*fine.b,.036,px);
  water+=vec3(.137,.142,.117)*thread*smoothstep(-.25,.37,broad.b);

  // A loose lane of sunlight crosses the bowl. Leave quiet water between
  // the glints, especially in the shallower coves.
  float lane=(q.x+.47*(q.y+23.)-31.)*.143;
  float sun=exp(-lane*lane)*smoothstep(-.51,.25,broad.a+.7*bed.b);
  float sky=day*(1.-.75*mirror)*smoothstep(.24,2.6,U.x);
  float ripple=smoothstep(.25,.47,fine.b+.23*broad.g);
  float gleam=glint(p,px);
  water+=vec3(.92,.98,1.)*sky*(.061*sun+.073*ripple*(.14+sun)+gleam*(.07+.46*sun));
  float rings=rise(q-vec2(20.8,-27.5),time+1.,12.7,px)
             +rise(q-vec2(31.2,-24.1),time+6.3,15.1,px)
             +rise(q-vec2(37.3,-20.2),time+9.1,13.8,px);
  water+=vec3(.213,.263,.281)*rings*sky;
  gl_FragColor=vec4(water,.994-.824*exp(-2.39*depth));
}`;
