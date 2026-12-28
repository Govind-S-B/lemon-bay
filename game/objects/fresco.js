// Pigments for the courtyard. Unpainted props and villagers retain their usual lighting.
export const lime = 16,
  clay = 17,
  stain = 18,
  frond = 19,
  linen = 20,
  glow = 21,
  ember = 22,
  glaze = 23,
  doorway = 24;

export const wash = `
  // The light falls on the whitewash in one broad stroke. Its ragged
  // edge and a handful of sharp leaves are fixed in the building's space.
  float shadowLeaf(vec2 uv,vec2 start,vec2 axis){
    vec2 q=uv-start;
    vec2 k=vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x)))/dot(axis,axis);
    k.y+=.13*k.x*k.x;
    return 1.-smoothstep(.68,1.26,dot(k*vec2(1.,2.36),k*vec2(1.,2.36)));
  }
  float foliage(vec2 uv){
    float a=shadowLeaf(uv,vec2(.095,.318),vec2(.166,.076));
    a=max(a,shadowLeaf(uv,vec2(.173,.153),vec2(.123,-.021)));
    a=max(a,shadowLeaf(uv,vec2(-.172,.145),vec2(-.033,-.138)));
    a=max(a,shadowLeaf(uv,vec2(-.148,.421),vec2(-.251,.068)));
    a=max(a,shadowLeaf(uv,vec2(.406,.279),vec2(.168,.044)));
    a=max(a,shadowLeaf(uv,vec2(.395,.062),vec2(.137,-.1)));
    a=max(a,shadowLeaf(uv,vec2(.316,-.106),vec2(.052,-.139)));
    return a;
  }
  vec3 fresco(vec3 paper,vec3 normal,float material,float occluded,float shade){
    bool inPlace=mould.w>.5;
    bool copper=abs(material-23.)<.5;
    bool green=abs(material-19.)<.5;
    bool cloth=abs(material-20.)<.5;
    vec3 p=inPlace?mould.xyz*6.574+vec3(0.,1.464,0.):P;
    vec2 st=vec2(p.x-p.z*.78,p.y-p.x*.63-p.z*.168);
    vec2 brush=vec2(st.x+.13*st.y,st.y-.31*st.x);
    vec4 dry=texture2D(grain,brush*vec2(.121,.192))-.5;
    vec4 dab=texture2D(grain,brush*vec2(.337,.369))-.5;
    float tint=dot(dry,vec4(.036,.047,.106,.164))+dot(dab,vec4(.02,.037,.066,.075));
    if(material>23.5){
      float fire=1.-smoothstep(.39,1.77,p.y);
      return mix(vec3(.39,.067,.082),paper,fire)*(.989+.029*sin(time*1.961)+.24*tint);
    }
    if(material>20.5 && material<22.5){
      float f=.958+.042*sin(2.7*time);
      if(material>21.5){
        f+=.08*sin(11.*time+st.x*2.)+.049*sin(17.*time-st.x*4.);
        vec2 q=vec2(dot(p.xz-vec2(-.615,.875),vec2(.959,-.279)),p.y-.687);
        q.y+=.031*sin(17.*q.x+4.*time);
        float plume=.12*exp(-dot(q,q)*9.);
        float v=smoothstep(.066,.62,q.y+abs(q.x)*.48-plume);
        return mix(vec3(1.13,.717,.108),vec3(.319,.059,.086),v)
          *vec3(1.,1.-.526*sin(v*3.14),1.)*f*(1.+.4*tint);
      }
      return paper*f*(1.+tint*.31)+vec3(.068,.018,0.);
    }
    vec3 n=normal;
    float up=n.y*.5+.5;
    float sunward=smoothstep(-.28,1.,dot(n,vec3(.737,.712,.12)));
    float directRay=1.-smoothstep(.21,.75,shade);
    float pool=1.;
    if(inPlace){
      vec2 q=st-vec2(.451,1.485);
      q.x+=.036*sin(time*.86+q.y);
      float edge=q.y+.54*q.x-.19*q.x*q.x+tint*1.5-.44;
      pool=1.-smoothstep(-.14,.08,edge);
      pool*=1.-.84*foliage(q*vec2(1.31,1.14)-vec2(.114,-.36));
      pool*=1.-.73*foliage(-q.yx*.97+vec2(-.32,-1.86));
      vec2 deck=p.xz+vec2(-.281,.69);
      if(mould.w<1.5)deck=mat2(.776,.631,-.631,.776)*(p.xz+vec2(.494,.691));
      else if(mould.w<3.5)deck=mat2(.576,-.817,.817,.576)*(p.xz+vec2(.491,.87));
      else if(mould.w<4.5)deck=mat2(.834,.552,-.552,.834)*(p.xz+vec2(.372,.625));
      float sweep=smoothstep(-.058,.061,deck.x*.592+deck.y+tint*.96);
      sweep*=1.-.833*foliage(deck+vec2(.256,.121));
      float onDeck=smoothstep(.497,.92,n.y)*smoothstep(1.82,2.562,p.y);
      pool=mix(pool,.144+.856*sweep,onDeck);
    }
    float day=sunward*(.195+.805*pool)*(.654+.346*directRay);
    float shelter=1.-clamp(occluded*.895,0.,.74);
    vec3 cold=vec3(.365,.416,.558)+vec3(.213,.245,.269)*up;
    vec3 warm=vec3(1.27,1.158,.913)+vec3(.048,.028,.021)*up;
    if(green){
      cold*=vec3(.797,1.046,.874);
      day=clamp(.332+day*.92,0.,1.);
    }
    paper*=1.+tint*(cloth?.43:.76);
    vec3 sky=mix(cold,warm,day);
    vec3 pigment=paper*sky*shelter;
    if(copper){
      // Tin reflects the cool sky on the steep planes and warms at the lip.
      float plane=dot(n,vec3(.871,.49,-.224));
      float high=smoothstep(-.29,.97,plane);
      float breakLight=smoothstep(.44,.86,pool);
      float sheen=pow(clamp(dot(n,vec3(.657,.75,.088)),0.,1.),11.);
      pigment=paper*mix(vec3(.483,.574,.718),vec3(1.132,1.171,1.025),high);
      pigment*=.847+.153*breakLight;
      pigment+=(vec3(.092,.083,.047)*sheen+vec3(.017,.021,.041)*up)*(.616+.384*breakLight);
      pigment*=shelter;
    }
    float turn=pow(max(0.,1.-abs(dot(n,eye))),3.);
    pigment+=vec3(.047,.054,.087)*turn*up*shelter;
    pigment+=vec3(.053,.022,.01)*(1.-up)*shelter;
    pigment+=vec3(.034,.031,.019)*day*up;
    if(inPlace){
      // The atlas follows game/town.js order: mill, stand, farm, hall, bakery.
      // One lighted room to each building. Spill sits on the masonry
      // at the reveal, even when the actual window is at a grazing angle.
      vec3 lamp=mould.w<1.5?vec3(-.57,1.24,.27):
                mould.w<2.5?vec3(0.,1.01,.35):
                mould.w<3.5?vec3(-.6,1.16,.27):
                mould.w<4.5?vec3(0.,1.26,.55):
                            vec3(-.619,.82,.875);
      vec3 offset=p-lamp;
      float light=exp(-3.28*dot(offset,offset));
      pigment+=light*vec3(.45,.19,.043)*(.38+paper.r)*(.852+.07*sin(3.5*time));
      if(mould.w>4.5){
        vec3 room=p-vec3(.541,1.99,.25);
        pigment+=vec3(.29,.134,.042)*exp(-4.49*dot(room,room));
      }
      pigment*=.732+.268*smoothstep(-.05,.42,p.y);
    }
    return pigment;
  }
`;
