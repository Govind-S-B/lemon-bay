import * as T from 'three';
import { pitch } from '../land.js';

// A fixed orthographic lens lets us project the banks just once. Look up
// from below the water plane and cut away everything submerged. One channel
// stores height so a pebble moves less in reflection than a distant canopy.
const extent = [24, -27, 48, 38];

export function reflection({ scene, renderer, pal, land }) {
  const [u, v, width, height] = extent;
  const s = Math.sin(pitch),
    c = Math.cos(pitch);
  const camera = new T.OrthographicCamera(
    -width / 2,
    width / 2,
    (s * height) / 2,
    (-s * height) / 2,
    0.1,
    240,
  );
  const centre = new T.Vector3((u + v) * Math.SQRT1_2, land.level, (v - u) * Math.SQRT1_2);
  const side = 100 * c * Math.SQRT1_2;
  camera.position.set(side, -100 * s, side).add(centre);
  camera.lookAt(centre);
  const atlas = new T.WebGLRenderTarget(10 * width, 10 * height, {
    depthBuffer: false,
    format: T.RedFormat,
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: true,
  });
  const ink = pal.paint(
    `
    uniform float pool;
    void main(){
      float height=P.y-pool;
      if(height<.003) discard;
      gl_FragColor=vec4(.34+.093*height,0.,0.,1.);
    }
  `,
    { pool: { value: land.level } },
    '',
    {
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendEquation: T.MaxEquation,
    },
  );
  ink.transient = true;
  const target = renderer.getRenderTarget();
  const previous = scene.overrideMaterial,
    background = scene.background;
  const origin = target?.origin;
  try {
    scene.overrideMaterial = ink;
    scene.background = new T.Color(0);
    renderer.setRenderTarget(atlas);
    renderer.render(scene, camera);
  } finally {
    renderer.setRenderTarget(target);
    if (origin) renderer.nextBand(origin);
    scene.overrideMaterial = previous;
    scene.background = background;
    ink.dispose();
  }
  return { bankImage: { value: atlas.texture }, mirrorBox: { value: new T.Vector4(...extent) } };
}

export const surface = `
uniform sampler2D bankImage;
uniform vec4 mirrorBox;

float mirroredBank(vec2 q, vec2 motion, float px, float reach) {
  vec2 st=(q-mirrorBox.xy)/mirrorBox.zw+.5;
  float still=textureLod(bankImage,st,2.71).r;
  float lift=smoothstep(.12,.79,still);
  vec2 swell=motion*vec2(1.05,.78)*(.22+reach*.6+lift*.81)/mirrorBox.zw;
  vec2 wash=vec2(.194,.082)*(1.+lift)/mirrorBox.zw;
  float lod=max(1.08+.54*lift,log2(10.*px));
  float ink=textureLod(bankImage,st+swell,lod).r;
  ink+=.63*textureLod(bankImage,st+swell*1.35-wash,lod+.51).r;
  ink+=.63*textureLod(bankImage,st+swell*.69+wash,lod+.51).r;
  return .64*ink/2.26+.36*still;
}

// Patches of sand and broken stone in a few pockets of the shallows.
// Superimpose larger changes of hue and smaller changes of value.
vec3 shoal(vec2 p, float depth, float px, vec2 drift){
  float visible=.48*(1.-smoothstep(.39,1.38,depth))*(1.-smoothstep(.042,.141,px));
  vec2 point=p+.114*drift*depth;
  vec4 base=noise4(point*.067);
  vec4 rock=noise4(point*.157+base.bg*.039);
  float m=.66*base.g+.45*rock.b+.47*rock.a;
  float light=smoothstep(.05,.24,m);
  float cleft=1.-smoothstep(-.26,-.06,m);
  float grit=.58*base.r+.48*rock.g+.3*rock.r;
  float tint=smoothstep(-.053,.245,base.b+.64*base.a);
  vec3 sand=mix(vec3(.037,.085,.105),vec3(.204,.123,.052),tint);
  return visible*(sand*(light-.32)+.091*grit-vec3(.088,.094,.078)*cleft);
}

// Low curved wavelets open and fade in separate patches. Each has a
// wider shadow under the crest and a shorter, displaced echo.
float wavelet(vec2 p, float px, vec2 bend){
  vec2 size=vec2(3.15,1.21);
  p.x+=size.x*fract(.61803*floor(p.y/size.y));
  vec2 id=floor(p/size);
  vec2 local=p-(id+.5)*size;
  vec2 key=mat2(103.,53.,83.,-167.)*id;
  vec4 seed=texelFetch(grain,ivec2(mod(key,512.)),0);
  seed=fract(seed*vec4(4.14,7.271,3.21,8.96));
  float phase=fract(seed.r+seed.b)*6.28+time*(.44+.58*seed.g);
  float pulse=smoothstep(.484,.98,sin(phase));
  if(pulse<=0.)return 0.;
  local-=vec2(1.13,.49)*(seed.gb-.5);
  local.y+=.059*cos(phase)+.083*bend.x+.037*bend.y;
  float x=local.x/(.31+.625*seed.a);
  float t=max(0.,1.-x*x);
  float y=local.y+.14*(seed.g-.52)*x+(.023+.082*seed.r)*x*x;
  float crest=stroke(y,.026+.074*t,px)-.36*stroke(y+.088,.099,px);
  float echo=stroke(y-.135,.06,px)*max(0.,1.-4.*(x-seed.b+.4)*(x-seed.b+.4));
  return pulse*t*(crest+echo*.68);
}

void main(){
  vec2 q=vec2(P.x-P.z,P.x+P.z)*.70710678;
  float px=fwidth(q.y);
  vec2 st=gl_FragCoord.xy/vec2(page.x,textureSize(bedDepth,0).y)*crop.z+crop.xy;
  float depth=max(0.,sounding(st));
  vec4 shelf=noise4(P.xz*.0097);
  float reach=smoothstep(.027,1.16,depth);
  vec2 p=q;
  p.y+=.081*sin(p.x*.83-.33*time)+.161*sin(.43*p.x+.16*p.y+.23*time)+.32*shelf.b;
  p.x+=.12*sin(.81*p.y+.21*time);
  vec4 wind=noise4(p*vec2(.021,.078)+time*vec2(-.0026,.0071));
  vec4 curl=noise4((p+.31*wind.ba)*vec2(.036,.162)+time*vec2(.0031,-.0089));
  vec4 fine=noise4((p+.112*curl.bg)*vec2(.087,.26)+time*vec2(-.0035,.0102));
  float windward=wind.a+.42*wind.b+.24*curl.b;
  vec2 ruffle=vec2(.69*wind.b+.34*curl.a+.18*fine.a,.83*curl.b+.374*wind.a+.304*fine.b);
  ruffle+=vec2(.181*wind.g,.16*curl.g);
  float folded=windward*.31+.43*curl.b+.38*fine.b;
  float day=transmittedLight(.33*reach*ruffle);
  float distanceToShore=mix(depth, .61*U.x, .57);
  float pigment=distanceToShore*(1.+.32*shelf.a+.266*shelf.b)+.089*shelf.g;
  vec3 sand=vec3(.576,.607,.453);
  vec3 moss=vec3(.362,.562,.546);
  vec3 glade=vec3(.142,.36,.493);
  vec3 sky=vec3(.221,.446,.599);
  vec3 ink=mix(glade,sky,smoothstep(12.,31.,q.x+.28*(q.y+19.)));
  vec3 water=mix(sand,moss,smoothstep(.023,.667,pigment));
  water=mix(water,ink,smoothstep(.319,3.08,pigment));
  vec2 breeze=p*vec2(.012,.021)+time*vec2(-.0009,.0004);
  vec4 stretch=noise4(breeze+.046*wind.a);
  float bay=smoothstep(-.337,.281,stretch.a+.33*stretch.b+.19*shelf.g);
  water+=vec3(.156,.154,.146)*(shelf.a+.54*shelf.b);
  water+=vec3(.062,.089,.083)*(bay-.43)*reach;
  water+=shoal(q,depth,px,ruffle);
  water=shoalOfFish(water,q,depth,px,fine.gb);
  water*=mix(vec3(.636,.669,.766),vec3(1.),day);

  // Let the banks tint the stiller patches, blurred by the same choppy
  // bands that lift the brighter edges out in open water.
  float shore=mirroredBank(q,ruffle,px,reach);
  float lightFace=smoothstep(.029,.389,folded+.35*curl.g);
  float nearby=smoothstep(.022,.663,shore);
  vec3 leaf=mix(vec3(.075,.224,.281),vec3(.138,.327,.343),smoothstep(.38,.763,shore));
  water=mix(water,leaf,nearby*(.52-.25*lightFace));
  vec4 grit=noise4((p+.064*fine.ab)*vec2(.039,.231)+time*vec2(.0008,-.0024));
  float fleck=.5*grit.r+.47*grit.g+.27*fine.g;
  water+=vec3(.071,.088,.081)*(folded+.44*curl.g+.83*fleck);
  float veil=smoothstep(-.04,.41,wind.a+.54*shelf.a-.36*wind.b);
  float wave=folded+.114*fine.a+.16*curl.g;
  float fret=smoothstep(.175,.348,wave)+.12*smoothstep(.035,.21,folded-.47*fine.b);
  fret*=.89+.76*fleck;
  water+=vec3(.108,.127,.108)*fret*reach*(.19+.81*veil);
  float ripple=wavelet(p,px,ruffle);
  water+=vec3(.146,.187,.181)*ripple*reach*(.74+.26*veil);
  water*=1.-.54*contactShadow(st,px);
  float boundary=depth-.098-.066*fine.b-.055*wind.b;
  float thread=stroke(boundary,.036,px)-.57*stroke(boundary+.06,.047,px);
  water+=vec3(.176,.191,.143)*thread*smoothstep(-.16,.163,wind.b);
  float rings=rise(q-vec2(20.8,-27.5),time+1.,12.7,px)
             +rise(q-vec2(31.2,-24.1),time+6.3,15.1,px)
             +rise(q-vec2(27.3,-31.2),time+9.1,13.8,px);
  water+=vec3(.237,.251,.248)*rings*reach;
  gl_FragColor=vec4(water,.994-.824*exp(-2.39*depth));
}`;
