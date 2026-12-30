// Short strokes of two neighbouring pigments cover an opaque blue lake.
// Only the first few inches of water reveal the gravel beneath it. Light
// stays broad and diffuse, including in the open part of the basin.
export const surface = `
void main(){
  vec2 q=vec2(P.x-P.z,P.x+P.z)*.70710678;
  float px=fwidth(q.y);
  vec2 st=gl_FragCoord.xy/vec2(page.x,textureSize(bedDepth,0).y)*crop.z+crop.xy;
  float depth=max(0.,sounding(st));
  vec4 silt=noise4(.0077*P.xz);
  vec2 c=q+vec2(.26*silt.b,.22*silt.a+.071*sin(1.27*q.x-.44*time));
  vec4 gust=noise4(c*vec2(.008,.017)+vec2(-.0021,.0016)*time);
  vec4 ripple=noise4(c*vec2(.024,.083)+vec2(-.0029,.013)*time);
  vec4 fibre=noise4(c*vec2(.102,.156)+vec2(.001,.0014)*time);
  float current=smoothstep(-.36,.37, .84*gust.a+.42*silt.a+.27*silt.b);
  float level=U.x*(.886+.426*silt.b+.472*silt.a);
  float cove=smoothstep(.09,3.23,level);
  float deep=smoothstep(1.3,6.2,level+1.4*gust.a+.65*silt.b);
  vec3 pool=mix(vec3(.248,.534,.607),vec3(.209,.459,.567),current);
  vec3 reach=mix(vec3(.148,.391,.501),vec3(.181,.436,.565),current);
  vec3 shallows=mix(vec3(.38,.603,.564),vec3(.419,.606,.634),.52+silt.a);
  vec3 water=mix(mix(shallows,pool,cove),reach,deep);
  // Flecks are short, soft strokes running with the breeze. Pigment on
  // each side of a ripple stays close to the local colour of the lake.
  float shoulder=smoothstep(.157,.347,ripple.b+.42*ripple.g+.27*gust.g);
  float lower=smoothstep(.19,.4,-ripple.b+.39*gust.g);
  float rough=.039*fibre.r+.023*fibre.g+.023*ripple.r+.018*gust.g;
  float scuff=(.064*shoulder-.037*lower)*(.82+.73*gust.b);
  water+=vec3(.862,.937,.875)*(rough+scuff+.051*gust.b+.026*silt.g);
  water=shoalOfFish(water,q,depth,px,ripple.gb);
  float crown=transmittedLight(vec2(.071,-.071)*ripple.b);
  float cover=dot(C,vec3(.23,.54,.23));
  water*=mix(vec3(.66,.753,.794),vec3(1.),crown);
  water=mix(water,vec3(.126,.331,.317),.32*cover);
  water*=1.-.51*contactShadow(st,px);
  float contact=1.-smoothstep(.017,.212,depth+.052*fibre.b);
  water*=1.-.129*contact;
  float circles=rise(q-vec2(15.4,-33.),time+.92,14.7,px)
               +rise(q-vec2(27.26,-24.67),time+4.58,12.45,px)
               +rise(q-vec2(29.47,-19.21),time+8.3,18.6,px);
  water+=vec3(.092,.117,.107)*circles*crown*cove;
  gl_FragColor=vec4(water,.998-.759*exp(-4.31*depth));
}`;
