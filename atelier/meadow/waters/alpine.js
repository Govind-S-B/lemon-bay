// Powdered stone carried down from the hills gives the water its colour.
// Wind moves the pigment in short, broad strokes. Keep it chalky up close.
export const surface = `
// Discontinuous pockets of glacial gravel on the shallower shelves.
float gravel(vec2 x, float px){
  vec2 key=mat2(61.,131.,-173.,82.)*floor(x);
  vec4 seed=texelFetch(grain,ivec2(mod(key,512.)),0);
  seed=fract(seed*vec4(1.,3.73,7.7,13.71));
  vec2 d=fract(x)-.5-.356*(seed.xy-.5);
  vec2 r=d*vec2(1.,1.28+.32*seed.y);
  r.x+=r.y*(seed.z-.5);
  float radius=.072+.209*seed.w;
  float bevel=max(length(r),dot(r,vec2(1.19,2.*seed.z-1.)));
  float width=max(.048,px*.76);
  float facet=smoothstep(-radius,.49*radius,dot(d,vec2(-.34,-1.)));
  float body=1.-smoothstep(radius-width,radius+width,bevel);
  float base=1.-smoothstep(.68*radius,radius*1.74,length(r-vec2(.025,.062)));
  return (body*(.43*seed.z+.67*facet)-.411*base)*smoothstep(.08,.34,seed.x);
}

void main(){
  vec2 q=vec2(P.x-P.z,P.x+P.z)*.70710678;
  float px=fwidth(q.y);
  vec2 st=gl_FragCoord.xy/vec2(page.x,textureSize(bedDepth,0).y)*crop.z+crop.xy;
  float depth=max(0.,sounding(st));
  float reach=smoothstep(.04,.97,depth);

  // Short crossing swells part the reflected canopy.
  vec2 p=q;
  p.y+=.106*sin(.91*q.x+.39*time)+.051*sin(2.13*q.x-.42*time+.63*q.y);
  vec4 broad=noise4(p*vec2(.009,.026)+vec2(.0019,-.0027)*time);
  vec4 fine=noise4((p+.31*broad.bg)*vec2(.031,.101)+vec2(-.003,.007)*time);
  vec4 felt=noise4((p+.17*fine.ba)*vec2(.059,.121)+vec2(.008,-.009)*time);
  float lift=.67*broad.b+.85*fine.b+.46*felt.b+.32*fine.g+.31*felt.g;
  float edge=.44*felt.g+.35*fine.g+.21*broad.g;
  vec2 bend=reach*vec2(.76*lift+.58*edge+.39*broad.g,.96*lift+.52*edge);

  // The shallows step from warm shale through jade into a blue basin.
  vec4 rock=noise4(P.xz*.0087);
  vec4 scree=noise4(P.xz*.035+rock.gb*.013+.002*fine.gb);
  float sill=.614*rock.a+.487*rock.b+.21*scree.a+.161*scree.b;
  float bar=1.-smoothstep(1.,4.54,abs(q.x-.46*q.y-32.+1.85*rock.b+1.05*scree.a));
  float basin=max(.0,depth*(1.02-.67*sill-.23*bar)-.064*sill*U.x);
  vec3 shale=mix(vec3(.438,.558,.419),vec3(.598,.668,.518),smoothstep(-.31,.32,sill));
  vec3 shelf=mix(vec3(.198,.471,.427),vec3(.358,.647,.531),smoothstep(-.49,.29,sill+.311*bar));
  vec3 ink=mix(vec3(.153,.432,.539),vec3(.262,.618,.658),smoothstep(-.66,.35,sill+.26*rock.b+.071*rock.g));
  vec3 water=mix(shale,shelf,smoothstep(.053,.92,basin+.075*scree.g));
  water=mix(water,ink,smoothstep(.57,2.1,basin));
  float stone=.43*scree.a+.42*scree.b+.25*scree.g;
  if(depth<1.71) {
    vec2 bed=P.xz+.134*rock.bg+.071*scree.bg+.038*fine.gb*reach;
    float beach=1.-smoothstep(.5,1.71,depth);
    vec2 tilt=mat2(.578,.816,-.816,.578)*bed;
    float grit=gravel(2.88*tilt,2.88*px)+.83*gravel(4.83*bed,4.83*px);
    grit*=smoothstep(-.21,.241,stone+.11*scree.g)*(1.-smoothstep(.05,.127,px));
    water+=vec3(.194,.193,.155)*(stone+1.31*grit)*beach;
  }
  water=shoalOfFish(water,q,depth,px,fine.gb);

  // Turbid water diffuses the light across a bank of ripples. Small,
  // interrupted brush marks soften into one colour at village scale.
  float wind=smoothstep(-.41,.22,broad.a+.27*broad.b);
  float face=smoothstep(-.09,.6,lift+.27*edge)-.405;
  float tooth=.37*scree.g+.32*felt.g+.36*scree.b+.43*fine.b;
  float crest=6.39*p.y+1.78*broad.a+2.21*broad.b+1.99*fine.b-.91*time;
  float curl=sin(crest+.46*sin(crest)+1.45*fine.g);
  float comb=smoothstep(.39,.993,curl)*smoothstep(-.04,.24,.16*broad.g+.71*felt.b+.48*lift);
  float ripple=(.025+.049*wind)*face+.032*tooth+.044*comb;
  water+=vec3(.91,1.,.84)*(reach*ripple+.034*broad.a);
  float day=transmittedLight(.46*vec2(bend.x-bend.y,-bend.x-bend.y));
  float slope=clamp(.5+.51*bend.x+.31*edge,.012,.988);
  float mirror=mix(mix(C.x,C.y,slope),mix(C.y,C.z,slope),slope);
  vec3 wood=mix(vec3(.081,.226,.212),vec3(.167,.386,.349),.5+.44*broad.a+.31*rock.b);
  water=mix(water,wood,.65*mirror*(1.-.47*face*reach));
  water*=mix(vec3(.681,.776,.809),vec3(1.),day);
  water*=1.-.55*contactShadow(st,px);

  float thread=stroke(depth-.105+.056*fine.b+.025*scree.g,.054,px);
  water+=vec3(.19,.171,.127)*thread*smoothstep(-.295,.219,broad.b+.236*fine.g);
  float rings=rise(q-vec2(20.8,-27.5),time+1.,12.7,px)
             +rise(q-vec2(31.2,-24.1),time+6.3,15.1,px)
             +rise(q-vec2(33.3,-20.2),time+9.1,13.8,px);
  water+=vec3(.186,.236,.218)*rings*reach;
  gl_FragColor=vec4(water,.994-.824*exp(-2.39*depth));
}`;
